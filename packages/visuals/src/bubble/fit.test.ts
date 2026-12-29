import { distance3, type Point3 } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cameraPosition, type Place } from "../view.ts";
import { BUBBLE_FILL, BUBBLE_FLOOR, bubbleSpace, flightPlace, innerPoint, outerPlace, outerPoint, sameEye } from "./fit.ts";
import { bubbleAbove, bubbleAlong } from "./model.ts";

const RUNS = { seed: seedOf("bubble/fit"), numRuns: 300 } as const;
const number = (min: number, max: number) => fc.double({ min, max, noNaN: true });
const pointArb = fc.record({ x: number(-100, 100), y: number(-100, 100), z: number(-100, 100) });
const cornersArb = fc.array(pointArb, { minLength: 2, maxLength: 12 }).filter((points) => distance3(points[0]!, points[1]!) > 1);
const ballArb = fc.record({ center: pointArb, radius: number(0.1, 50) });
const placeArb: fc.Arbitrary<Place> = fc.record({ target: pointArb, polar: number(0.01, 3), azimuth: number(-3, 3), distance: number(0.01, 500) });
const near = (a: Point3, b: Point3, size = 1): void => expect(distance3(a, b)).toBeLessThan(1e-6 * Math.max(size, 1));

describe("sameEye", () => {
  it("keeps the camera and its angles at each distance to the target", () => {
    fc.assert(
      fc.property(placeArb, number(0.01, 500), (place, distance) => {
        const next = sameEye(place, distance);
        expect([next.distance, next.polar, next.azimuth]).toEqual([distance, place.polar, place.azimuth]);
        near(cameraPosition(next.target, next, next.distance), cameraPosition(place.target, place, place.distance), 1e3);
      }),
      RUNS,
    );
  });
});

describe("bubbleSpace", () => {
  it("puts each point of the content in the glass and not below the floor", () => {
    fc.assert(
      fc.property(cornersArb, ballArb, (corners, ball) => {
        const space = bubbleSpace({ corners, center: corners[0]! }, ball);
        const places = corners.map((corner) => outerPoint(space, corner));
        for (const place of places) {
          expect(distance3(place, ball.center)).toBeLessThanOrEqual(ball.radius * BUBBLE_FILL * (1 + 1e-9));
          expect(place.y).toBeGreaterThanOrEqual(ball.center.y - ball.radius * BUBBLE_FLOOR - 1e-7 * ball.radius);
        }
        // The lowest point is on the floor.
        expect(Math.min(...places.map(({ y }) => y))).toBeCloseTo(ball.center.y - ball.radius * BUBBLE_FLOOR, 6);
      }),
      RUNS,
    );
  });

  it("makes the content as large as the glass permits: a corner of its box is on the ball that it fills", () => {
    const { scale, floor, radius } = bubbleSpace({ corners: [{ x: 0, y: 2, z: 0 }, { x: 8, y: 2, z: 6 }], center: { x: 4, y: 2, z: 3 } }, { center: { x: 0, y: 0, z: 0 }, radius: 10 });
    // The content is flat, so its corners are on the floor: 5 units from the middle of the floor.
    expect(scale).toBeCloseTo((10 * Math.sqrt(BUBBLE_FILL ** 2 - BUBBLE_FLOOR ** 2)) / 5, 9);
    expect([floor, radius * scale]).toEqual([2, expect.closeTo(10, 9)]);
  });

  it("puts a content with a ball in the glass, and gives a content with no size a scale of its own", () => {
    const globe = bubbleSpace({ corners: [], center: { x: 1, y: 1, z: 1 }, surface: 5 }, { center: { x: 0, y: 0, z: 0 }, radius: 1 });
    const middle = outerPoint(globe, { x: 1, y: 1, z: 1 });
    expect(Math.hypot(middle.x, middle.y, middle.z) + 5 * globe.scale).toBeLessThanOrEqual(BUBBLE_FILL + 1e-9);
    expect(bubbleSpace({ corners: [], center: { x: 1, y: 1, z: 1 } }, { center: { x: 0, y: 0, z: 0 }, radius: 3 })).toMatchObject({ scale: 3, radius: 1, floor: 1 });
  });

  it("reads back each point, and has the camera at the same point in the two spaces", () => {
    fc.assert(
      fc.property(cornersArb, ballArb, placeArb, (corners, ball, place) => {
        const space = bubbleSpace({ corners, center: corners[0]! }, ball);
        near(innerPoint(space, outerPoint(space, place.target)), place.target, 1e3);
        const eye = cameraPosition(place.target, place, place.distance);
        const outer = outerPlace(space, place);
        near(outerPoint(space, eye), cameraPosition(outer.target, outer, outer.distance), 1e3);
      }),
      RUNS,
    );
  });
});

describe("flightPlace", () => {
  it("starts at one place and ends at the other place", () => {
    fc.assert(
      fc.property(placeArb, placeArb, (from, to) => {
        expect([flightPlace(from, to, 0), flightPlace(from, to, 1)]).toEqual([from, to]);
        const late = flightPlace(from, to, 1 - 1e-12);
        near(late.target, to.target, 1e4);
        expect(late.distance / to.distance).toBeCloseTo(1, 6);
      }),
      RUNS,
    );
  });

  it("keeps the bubble in the picture: its angle from the middle is not larger than at the start", () => {
    fc.assert(
      fc.property(placeArb, placeArb, number(0, 1), (from, to, part) => {
        fc.pre(to.distance < from.distance * 0.999);
        const now = flightPlace(from, to, part);
        const away = (place: Place): number => distance3(place.target, to.target) / place.distance;
        expect(away(now)).toBeLessThanOrEqual(away(from) * (1 + 1e-6) + 1e-9);
      }),
      RUNS,
    );
  });

  it("goes back on the same way", () => {
    fc.assert(
      fc.property(placeArb, placeArb, number(0, 1), (from, to, part) => {
        const [there, back] = [flightPlace(from, to, part), flightPlace(to, from, 1 - part)];
        near(there.target, back.target, 1e4);
        expect(there.distance / back.distance).toBeCloseTo(1, 6);
      }),
      RUNS,
    );
  });

  it("moves with the time when the distance stays", () => {
    const place = { target: { x: 0, y: 0, z: 0 }, polar: 1, azimuth: 0, distance: 10 };
    expect(flightPlace(place, { ...place, target: { x: 8, y: 0, z: 0 } }, 0.25).target.x).toBeCloseTo(2);
    expect(flightPlace({ ...place, distance: 0 }, { ...place, target: { x: 8, y: 0, z: 0 } }, 0.5)).toMatchObject({ target: { x: 4 }, distance: 5 });
  });
});

describe("the place of a bubble", () => {
  it("is above a node, with a space between them", () => {
    expect(bubbleAbove({ x: 1, y: 2, z: 3 }, 10)).toEqual({ x: 1, y: 13.5, z: 3 });
    expect(bubbleAbove({ x: 1, y: 2, z: 3 }, 10, 0)).toEqual({ x: 1, y: 12, z: 3 });
  });

  it("is at the middle of the length of an edge", () => {
    const at = (x: number, z = 0): Point3 => ({ x, y: 0, z });
    expect([bubbleAlong([at(0), at(2), at(2, 6)]), bubbleAlong([at(4)]), bubbleAlong([])]).toEqual([at(2, 2), at(4), undefined]);
  });
});

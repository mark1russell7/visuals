import { dot3, length3, type Point3 } from "@mark1russell7/layout-contract";
import { describe, expect, it } from "vitest";
import { anchorFrame, countOf, orbitExtent, sizeOf } from "./anchor.ts";
import { ORBIT_PICK_RADIUS, nearestMark, pixelAngleOf, type PickMark } from "./pick.ts";

/** This function examines a point, with a small tolerance for each axis. */
function expectPoint(point: Point3, x: number, y: number, z: number): void {
  expect(point.x).toBeCloseTo(x, 12);
  expect(point.y).toBeCloseTo(y, 12);
  expect(point.z).toBeCloseTo(z, 12);
}

/** This function gives the direction from one point to a different point, with the length 1. */
function toward(from: Point3, to: Point3): Point3 {
  const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length, z: (to.z - from.z) / length };
}

describe("anchorFrame", () => {
  it("gives up, east and north for an anchor on the equator", () => {
    const frame = anchorFrame({ x: 0, y: 0, z: 5 });
    expectPoint(frame.up, 0, 0, 1);
    expectPoint(frame.east, 1, 0, 0);
    expectPoint(frame.north, 0, 1, 0);
  });

  it("uses only the direction of the point", () => {
    const far = anchorFrame({ x: 3, y: 4, z: 12 });
    const near = anchorFrame({ x: 0.3, y: 0.4, z: 1.2 });
    expectPoint(far.up, near.up.x, near.up.y, near.up.z);
    expectPoint(far.east, near.east.x, near.east.y, near.east.z);
    expectPoint(far.north, near.north.x, near.north.y, near.north.z);
    expectPoint(far.up, 3 / 13, 4 / 13, 12 / 13);
  });

  it("gives three directions of length 1 at right angles", () => {
    for (const at of [
      { x: 1, y: 2, z: 3 },
      { x: -4, y: 0.5, z: 0 },
      { x: 0, y: -1, z: 0.001 },
    ]) {
      const { up, east, north } = anchorFrame(at);
      for (const direction of [up, east, north]) expect(length3(direction)).toBeCloseTo(1, 12);
      expect(dot3(up, east)).toBeCloseTo(0, 12);
      expect(dot3(up, north)).toBeCloseTo(0, 12);
      expect(dot3(east, north)).toBeCloseTo(0, 12);
      // The east has no part along the axis of the ball, so the north goes to the pole.
      expect(east.y).toBeCloseTo(0, 12);
      expect(north.y).toBeGreaterThanOrEqual(0);
    }
  });

  it("gives the axis x as the east of an anchor at a pole", () => {
    const north = anchorFrame({ x: 0, y: 2, z: 0 });
    expectPoint(north.up, 0, 1, 0);
    expectPoint(north.east, 1, 0, 0);
    expectPoint(north.north, 0, 0, -1);
    expectPoint(anchorFrame({ x: 0, y: -2, z: 0 }).east, 1, 0, 0);
  });

  it("throws a RangeError for a point with no direction", () => {
    expect(() => anchorFrame({ x: 0, y: 0, z: 0 })).toThrow(RangeError);
    expect(() => anchorFrame({ x: Number.NaN, y: 0, z: 1 })).toThrow(RangeError);
    expect(() => anchorFrame({ x: Infinity, y: 0, z: 1 })).toThrow(RangeError);
  });
});

describe("the checks of the options", () => {
  it("gives a size that is a number more than 0", () => {
    expect(sizeOf("radius", 2.5)).toBe(2.5);
    for (const bad of [0, -1, Number.NaN, Infinity]) expect(() => sizeOf("radius", bad)).toThrow(RangeError);
    expect(() => sizeOf("radius of the ball", 0)).toThrow("The radius of the ball is 0. It is a number more than 0.");
  });

  it("gives a count that is a whole number of the least count or more", () => {
    expect(countOf("count", 0)).toBe(0);
    expect(countOf("count", 12)).toBe(12);
    expect(countOf("count", 1, 1)).toBe(1);
    for (const bad of [-1, 1.5, Number.NaN, Infinity]) expect(() => countOf("count", bad)).toThrow(RangeError);
    expect(() => countOf("count", 0, 1)).toThrow("The count is 0. It is a whole number of 1 or more.");
  });
});

describe("orbitExtent", () => {
  it("is the box of the ball and of the marks, around the center of the ball", () => {
    const extent = orbitExtent(2, 3);
    expect(extent.center).toEqual({ x: 0, y: 0, z: 0 });
    expect(extent.corners).toHaveLength(8);
    for (const corner of extent.corners) expect([Math.abs(corner.x), Math.abs(corner.y), Math.abs(corner.z)]).toEqual([3, 3, 3]);
    expect(extent.surface).toBe(2);
    expect(extent.minDistance).toBeGreaterThan(2);
  });

  it("is not smaller than the ball", () => {
    for (const corner of orbitExtent(2, 0.5).corners) expect(Math.abs(corner.x)).toBe(2);
  });
});

describe("pixelAngleOf", () => {
  it("gives the angle of one CSS pixel at the middle of the picture", () => {
    expect(pixelAngleOf(90, 400)).toBeCloseTo(2 / 400, 12);
    expect(pixelAngleOf(32, 600)).toBeCloseTo((2 * Math.tan((16 * Math.PI) / 180)) / 600, 12);
  });

  it("has a value for a picture with no height", () => {
    expect(Number.isFinite(pixelAngleOf(32, 0))).toBe(true);
  });
});

describe("nearestMark", () => {
  const eye: Point3 = { x: 0, y: 0, z: 4 };
  const front: PickMark = { center: { x: 0, y: 0, z: 1.5 }, radius: 0.05 };
  const forward: Point3 = { x: 0, y: 0, z: -1 };

  it("finds a mark on the ray, with its distance from the start of the ray", () => {
    expect(nearestMark(eye, forward, [front], 0, 1)).toEqual({ index: 0, distance: 2.5 });
  });

  it("finds the nearest of two marks on the ray", () => {
    const near: PickMark = { center: { x: 0.01, y: 0, z: 2 }, radius: 0.05 };
    expect(nearestMark(eye, forward, [front, near], 0, 1)).toEqual({ index: 1, distance: 2 });
    expect(nearestMark(eye, forward, [near, front], 0, 1)).toEqual({ index: 0, distance: 2 });
  });

  it("finds no mark that is farther from the ray than its radius", () => {
    const side: PickMark = { center: { x: 0.2, y: 0, z: 1.5 }, radius: 0.05 };
    expect(nearestMark(eye, forward, [side], 0, 1)).toBeUndefined();
    expect(nearestMark(eye, toward(eye, side.center), [side], 0, 1)?.index).toBe(0);
  });

  it("gives a small mark a radius on the screen: a far mark is as easy to find as a near mark", () => {
    const margin = ORBIT_PICK_RADIUS * pixelAngleOf(32, 600);
    const small: PickMark = { center: { x: 0.02, y: 0, z: 1.5 }, radius: 0.001 };
    expect(nearestMark(eye, forward, [small], 0, 1)).toBeUndefined();
    expect(nearestMark(eye, forward, [small], margin, 1)).toEqual({ index: 0, distance: 2.5 });
  });

  it("finds no mark that the ball hides", () => {
    const behind: PickMark = { center: { x: 0, y: 0, z: -1.5 }, radius: 0.05 };
    expect(nearestMark(eye, forward, [behind], 0, 1)).toBeUndefined();
    expect(nearestMark({ x: 0, y: 0, z: -4 }, { x: 0, y: 0, z: 1 }, [behind], 0, 1)).toEqual({ index: 0, distance: 2.5 });
  });

  it("finds a mark behind the middle of the ball that the ball does not hide", () => {
    const beside: PickMark = { center: { x: 1.3, y: 0, z: -0.5 }, radius: 0.05 };
    expect(nearestMark(eye, toward(eye, beside.center), [beside], 0, 1)?.index).toBe(0);
  });

  it("finds no mark with the radius 0, and no mark behind the start of the ray", () => {
    const gone: PickMark = { center: front.center, radius: 0 };
    const back: PickMark = { center: { x: 0, y: 0, z: 6 }, radius: 0.05 };
    expect(nearestMark(eye, forward, [gone, back], 0.01, 1)).toBeUndefined();
  });

  it("gives undefined for no marks", () => {
    expect(nearestMark(eye, forward, [], 0.01, 1)).toBeUndefined();
  });
});

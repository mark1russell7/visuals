import type { Point3 } from "@mark1russell7/layout-contract";
import { Color, InstancedMesh, Matrix4, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import type { StageFrame } from "../stage/stage.ts";
import { anchorFrame, type OrbitAnchor, type OrbitTheme } from "./anchor.ts";
import { createCups, type CupContent } from "./cups.ts";
import { CUP_ROOM, DROP_GAP, DROP_HEIGHT, DROP_SPREAD, DROP_TIME, cupDrop, cupSeats, dropEnd, seatDirection } from "./seats.ts";

const theme: OrbitTheme = {
  sky: "#ffffff",
  ground: "#808080",
  satellite: "#112233",
  landed: "#445566",
  trail: ["#aa0000", "#00aa00"],
  cup: "#ffd700",
  hovered: "#ffff00",
  selected: "#ff00ff",
};

const noHighlight = (): Highlight => 0;
const anchor = (record: string, at: Point3, count: number): OrbitAnchor<string> => ({ record, at, count, value: `value of ${record}` });
const FRONT: Point3 = { x: 0, y: 0, z: 1 };
const BACK: Point3 = { x: 0, y: 0, z: -1 };
const TOP: Point3 = { x: 0, y: 3, z: 0 };
const EYE: Point3 = { x: 0, y: 0, z: 4 };

/** This function makes one picture of a stage for the step of a content. */
function frame(seconds: number, settle: boolean): StageFrame {
  return { camera: new PerspectiveCamera(), seconds, settle, height: 600, fieldOfView: 32 };
}

/** This function makes the ray from a point to a different point. */
function rayFrom(eye: Point3, goal: Point3): Raycaster {
  const direction = new Vector3(goal.x - eye.x, goal.y - eye.y, goal.z - eye.z).normalize();
  return new Raycaster(new Vector3(eye.x, eye.y, eye.z), direction);
}

/** This function gives the instanced mesh of the cups of a content. */
function cupsOf(content: CupContent<string>): InstancedMesh {
  const mesh = content.objects[0]?.children[0];
  if (!(mesh instanceof InstancedMesh)) throw new Error("The content has no instanced mesh.");
  return mesh;
}

/** This function gives the foot and the top of a cup of a content: the two ends of its axis. */
function cupAt(content: CupContent<string>, index: number): { readonly foot: Point3; readonly top: Point3; readonly high: number } {
  const matrix = new Matrix4();
  cupsOf(content).getMatrixAt(index, matrix);
  const foot = new Vector3(0, 0, 0).applyMatrix4(matrix);
  const top = new Vector3(0, 1, 0).applyMatrix4(matrix);
  return { foot: { x: foot.x, y: foot.y, z: foot.z }, top: { x: top.x, y: top.y, z: top.z }, high: foot.distanceTo(top) };
}

/** This function gives the color of a cup of a content, as a CSS hex color. */
function colorAt(content: CupContent<string>, index: number): string {
  const color = new Color();
  cupsOf(content).getColorAt(index, color);
  return `#${color.getHexString()}`;
}

/** This function examines a point, with a small tolerance for each axis. */
function expectPoint(point: Point3, goal: Point3, digits: number = 6): void {
  expect(point.x).toBeCloseTo(goal.x, digits);
  expect(point.y).toBeCloseTo(goal.y, digits);
  expect(point.z).toBeCloseTo(goal.z, digits);
}

/** This function gives the smallest distance between two seats of a list. */
function nearest(seats: readonly { readonly east: number; readonly north: number }[]): number {
  let least = Infinity;
  seats.forEach((seat, at) => {
    for (const other of seats.slice(at + 1)) least = Math.min(least, Math.hypot(seat.east - other.east, seat.north - other.north));
  });
  return least;
}

describe("cupSeats", () => {
  it("gives one seat for each cup", () => {
    for (let count = 0; count <= 40; count += 1) expect(cupSeats(count, 1)).toHaveLength(count);
    expect(cupSeats(-2, 1)).toEqual([]);
  });

  it("puts 1 cup on the anchor", () => {
    expect(cupSeats(1, 0.5)).toEqual([{ east: 0, north: 0 }]);
  });

  it("puts 2 to 6 cups in one ring around the anchor, with the room of a cup between two neighbors", () => {
    for (let count = 2; count <= 6; count += 1) {
      const seats = cupSeats(count, 1);
      const reach = Math.hypot(seats[0]?.east ?? 0, seats[0]?.north ?? 0);
      for (const seat of seats) expect(Math.hypot(seat.east, seat.north)).toBeCloseTo(reach, 12);
      expect(nearest(seats)).toBeCloseTo(CUP_ROOM, 12);
      // The middle of the ring is the anchor.
      expect(seats.reduce((sum, seat) => sum + seat.east, 0)).toBeCloseTo(0, 12);
      expect(seats.reduce((sum, seat) => sum + seat.north, 0)).toBeCloseTo(0, 12);
    }
  });

  it("puts 7 cups or more in rings around 1 cup on the anchor", () => {
    const seats = cupSeats(20, 1);
    expect(seats[0]).toEqual({ east: 0, north: 0 });
    for (let at = 1; at <= 6; at += 1) expect(Math.hypot(seats[at]?.east ?? 0, seats[at]?.north ?? 0)).toBeCloseTo(CUP_ROOM, 12);
    for (let at = 7; at <= 18; at += 1) expect(Math.hypot(seats[at]?.east ?? 0, seats[at]?.north ?? 0)).toBeCloseTo(2 * CUP_ROOM, 12);
    expect(Math.hypot(seats[19]?.east ?? 0, seats[19]?.north ?? 0)).toBeCloseTo(3 * CUP_ROOM, 12);
  });

  it("keeps the room of a cup between each two cups", () => {
    for (let count = 2; count <= 40; count += 1) expect(nearest(cupSeats(count, 1))).toBeGreaterThanOrEqual(CUP_ROOM - 1e-9);
  });

  it("scales with the size of a cup", () => {
    const small = cupSeats(9, 1);
    cupSeats(9, 2.5).forEach((seat, at) => {
      expect(seat.east).toBeCloseTo((small[at]?.east ?? 0) * 2.5, 12);
      expect(seat.north).toBeCloseTo((small[at]?.north ?? 0) * 2.5, 12);
    });
  });
});

describe("seatDirection", () => {
  const front = anchorFrame(FRONT);

  it("gives the direction of the anchor for the seat on the anchor", () => {
    expectPoint(seatDirection(front, { east: 0, north: 0 }, 2), { x: 0, y: 0, z: 1 }, 12);
  });

  it("gives a direction of the length 1, to the side of the seat", () => {
    for (const seat of cupSeats(20, 0.3)) {
      const direction = seatDirection(front, seat, 1);
      expect(Math.hypot(direction.x, direction.y, direction.z)).toBeCloseTo(1, 12);
      expect(Math.sign(Math.round(direction.x * 1e9))).toBe(Math.sign(Math.round(seat.east * 1e9)));
      expect(Math.sign(Math.round(direction.y * 1e9))).toBe(Math.sign(Math.round(seat.north * 1e9)));
    }
  });

  it("keeps a seat at its distance from the anchor, along a line that touches the ball", () => {
    const direction = seatDirection(front, { east: 0.3, north: 0 }, 2);
    expect(direction.x / direction.z).toBeCloseTo(0.3 / 2, 12);
  });
});

describe("cupDrop", () => {
  it("starts above the ball with no size, and ends on the ball with the full size", () => {
    const start = cupDrop(0, 0, 5);
    expect(start.lift).toBeCloseTo(1, 12);
    expect(start.scale).toBeCloseTo(0, 12);
    const end = cupDrop(DROP_TIME, 0, 5);
    expect(end.lift).toBeCloseTo(0, 12);
    expect(end.scale).toBeCloseTo(1, 12);
  });

  it("goes down for the full time of the drop, and has its full size after a short time", () => {
    let last = cupDrop(0, 0, 1);
    for (let since = 0.05; since <= DROP_TIME + 0.001; since += 0.05) {
      const now = cupDrop(since, 0, 1);
      expect(now.lift).toBeLessThan(last.lift);
      expect(now.scale).toBeGreaterThanOrEqual(last.scale);
      last = now;
    }
    expect(cupDrop(DROP_TIME / 2, 0, 1).scale).toBe(1);
    expect(cupDrop(DROP_TIME / 2, 0, 1).lift).toBeCloseTo(0.5, 12);
  });

  it("drops the cups one after the other", () => {
    expect(cupDrop(DROP_GAP, 1, 5).lift).toBeCloseTo(1, 12);
    expect(cupDrop(DROP_GAP * 3, 3, 5).scale).toBeCloseTo(0, 12);
    expect(cupDrop(DROP_GAP * 3 + DROP_TIME, 3, 5).lift).toBeCloseTo(0, 12);
    expect(cupDrop(0.5, 0, 5).lift).toBeLessThan(cupDrop(0.5, 1, 5).lift);
  });

  it("is at rest for a time with no end", () => {
    const rest = cupDrop(Infinity, 30, 40);
    expect(rest.lift).toBe(0);
    expect(rest.scale).toBe(1);
  });

  it("ends the last drop in a limited time, also for many cups", () => {
    expect(dropEnd(0)).toBe(0);
    expect(dropEnd(1)).toBe(DROP_TIME);
    expect(dropEnd(5)).toBeCloseTo(4 * DROP_GAP + DROP_TIME, 12);
    for (const count of [13, 14, 100, 5000]) {
      expect(dropEnd(count)).toBeLessThanOrEqual(DROP_SPREAD + DROP_TIME + 1e-9);
      expect(cupDrop(dropEnd(count), count - 1, count).lift).toBeCloseTo(0, 9);
    }
  });
});

describe("createCups", () => {
  const anchors = [anchor("front", FRONT, 3), anchor("empty", { x: 1, y: 0, z: 0 }, 0), anchor("top", TOP, 8)];

  it("makes one instanced mesh with a cup for each count of each anchor", () => {
    const content = createCups({ anchors, radius: 1 });
    expect(content.objects).toHaveLength(1);
    expect(content.objects[0]?.children).toHaveLength(1);
    expect(cupsOf(content).count).toBe(11);
    content.dispose();
  });

  it("has the records of the anchors that have a cup", () => {
    const content = createCups({ anchors, radius: 1 });
    expect(content.has("front")).toBe(true);
    expect(content.has("top")).toBe(true);
    expect(content.has("empty")).toBe(false);
    expect(content.has("other")).toBe(false);
  });

  it("gives the extent of the ball and of the cups, around the center of the ball", () => {
    const content = createCups({ anchors, radius: 2 });
    expect(content.extent.center).toEqual({ x: 0, y: 0, z: 0 });
    expect(content.extent.surface).toBe(2);
    for (const corner of content.extent.corners) expect(Math.abs(corner.z)).toBeCloseTo(2.16, 12);
  });

  it("puts a cup at rest on the surface of the ball, with its axis away from the center", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 1), anchor("top", TOP, 1)], radius: 2 });
    expectPoint(cupAt(content, 0).foot, { x: 0, y: 0, z: 2 });
    expectPoint(cupAt(content, 0).top, { x: 0, y: 0, z: 2.16 });
    expectPoint(cupAt(content, 1).foot, { x: 0, y: 2, z: 0 });
    expectPoint(cupAt(content, 1).top, { x: 0, y: 2.16, z: 0 });
    // The first picture shows the cups at rest: it has no drop.
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expect(content.step?.(frame(0.1, false))).toBe(false);
    expectPoint(cupAt(content, 0).foot, { x: 0, y: 0, z: 2 });
  });

  it("puts the cups of one anchor on their seats, each on the surface of the ball", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 8)], radius: 1, size: 0.1 });
    const seats = cupSeats(8, 0.1);
    for (let index = 0; index < 8; index += 1) {
      const cup = cupAt(content, index);
      const direction = seatDirection(anchorFrame(FRONT), seats[index] ?? { east: 0, north: 0 }, 1);
      expectPoint(cup.foot, direction);
      expect(cup.high).toBeCloseTo(0.1, 6);
      expectPoint(cup.top, { x: direction.x * 1.1, y: direction.y * 1.1, z: direction.z * 1.1 });
    }
  });

  it("picks the record of the anchor of a cup, with the value of the anchor and a distance", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 1), anchor("top", TOP, 8)], radius: 1 });
    content.step?.(frame(0, true));
    // The distance goes to the middle of the cup, which is 0.04 above the ball.
    const pick = content.pick(rayFrom(EYE, { x: 0, y: 0, z: 1.04 }));
    expect(pick?.record).toBe("front");
    expect(pick?.value).toBe("value of front");
    expect(pick?.distance).toBeCloseTo(2.96, 5);
    const side = content.pick(rayFrom(EYE, { x: 0.02, y: 0.01, z: 1.04 }));
    expect(side?.record).toBe("front");
    expect(content.pick(rayFrom(EYE, { x: 0, y: 1.04, z: 0 }))?.value).toBe("value of top");
  });

  it("picks no record for a ray that finds no cup", () => {
    const content = createCups({ anchors, radius: 1 });
    content.step?.(frame(0, true));
    expect(content.pick(rayFrom(EYE, { x: -0.6, y: -0.6, z: 0 }))).toBeUndefined();
    expect(content.pick(rayFrom(EYE, { x: 3, y: 0, z: 0 }))).toBeUndefined();
  });

  it("picks no cup that the ball hides", () => {
    const content = createCups({ anchors: [anchor("back", BACK, 1)], radius: 1 });
    content.step?.(frame(0, true));
    expect(content.pick(rayFrom(EYE, { x: 0, y: 0, z: -1.04 }))).toBeUndefined();
    const pick = content.pick(rayFrom({ x: 0, y: 0, z: -4 }, { x: 0, y: 0, z: -1.04 }));
    expect(pick?.record).toBe("back");
    expect(pick?.distance).toBeCloseTo(2.96, 5);
  });

  it("paints the cups with the theme and the highlight of their records", () => {
    const content = createCups({ anchors, radius: 1 });
    content.paint(theme, noHighlight);
    for (let index = 0; index < 11; index += 1) expect(colorAt(content, index)).toBe(theme.cup);
    content.paint(theme, (record) => (record === "front" ? 1 : record === "top" ? 2 : 0));
    for (let index = 0; index < 3; index += 1) expect(colorAt(content, index)).toBe(theme.hovered);
    for (let index = 3; index < 11; index += 1) expect(colorAt(content, index)).toBe(theme.selected);
    content.paint({ ...theme, cup: "#abcdef" }, noHighlight);
    expect(colorAt(content, 5)).toBe("#abcdef");
  });

  it("hides the cups with a short shrink, and gives no pick for hidden cups", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 1)], radius: 1 });
    content.step?.(frame(0, true));
    expect(content.pick(rayFrom(EYE, { x: 0, y: 0, z: 1.04 }))?.record).toBe("front");
    content.show(false);
    expect(content.pick(rayFrom(EYE, { x: 0, y: 0, z: 1.04 }))).toBeUndefined();
    expect(content.step?.(frame(0.05, false))).toBe(true);
    expect(cupAt(content, 0).high).toBeLessThan(0.08);
    expect(cupAt(content, 0).high).toBeGreaterThan(0);
    let steps = 0;
    while (content.step?.(frame(0.05, false)) === true && steps < 100) steps += 1;
    expect(steps).toBeLessThan(40);
    expect(cupsOf(content).visible).toBe(false);
    // Hidden cups make no new picture.
    expect(content.step?.(frame(0.05, false))).toBe(false);
  });

  it("drops the cups onto the ball when they show again, one after the other", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 1), anchor("top", TOP, 1)], radius: 1 });
    content.show(false);
    expect(content.step?.(frame(0, true))).toBe(false);
    content.show(true);
    expect(content.step?.(frame(0.1, false))).toBe(true);
    expect(cupsOf(content).visible).toBe(true);
    // The first cup is on its way down. The second cup starts now: it is at its full height, with no size.
    const first = cupAt(content, 0);
    expect(first.foot.z).toBeGreaterThan(1);
    expect(first.foot.z).toBeLessThan(1 + DROP_HEIGHT);
    expect(cupAt(content, 1).foot.y).toBeCloseTo(1 + DROP_HEIGHT, 6);
    expect(cupAt(content, 1).high).toBeCloseTo(0, 6);
    let steps = 1;
    let last = first.foot.z;
    while (content.step?.(frame(0.1, false)) === true && steps < 100) {
      steps += 1;
      expect(cupAt(content, 0).foot.z).toBeLessThanOrEqual(last);
      last = cupAt(content, 0).foot.z;
    }
    // The last drop ends 0.9 seconds after the start.
    expect(steps).toBeGreaterThanOrEqual(8);
    expect(steps).toBeLessThanOrEqual(10);
    expectPoint(cupAt(content, 0).foot, { x: 0, y: 0, z: 1 });
    expectPoint(cupAt(content, 1).foot, { x: 0, y: 1, z: 0 });
    expect(cupAt(content, 1).high).toBeCloseTo(0.08, 6);
    expect(content.pick(rayFrom(EYE, { x: 0, y: 0, z: 1.04 }))?.record).toBe("front");
  });

  it("puts the cups on the ball immediately for a step with no time", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 4)], radius: 1 });
    content.show(false);
    content.step?.(frame(0, true));
    content.show(true);
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expect(cupsOf(content).visible).toBe(true);
    for (let index = 0; index < 4; index += 1) {
      const { foot, high } = cupAt(content, index);
      expect(Math.hypot(foot.x, foot.y, foot.z)).toBeCloseTo(1, 6);
      expect(high).toBeCloseTo(0.08, 6);
    }
  });

  it("starts no drop for cups that show", () => {
    const content = createCups({ anchors, radius: 1 });
    content.step?.(frame(0, true));
    content.show(true);
    expect(content.step?.(frame(0.1, false))).toBe(false);
    expectPoint(cupAt(content, 0).foot, seatDirection(anchorFrame(FRONT), cupSeats(3, 0.08)[0] ?? { east: 0, north: 0 }, 1));
  });

  it("changes the cups to a new list of anchors, and keeps the theme and the highlight", () => {
    const content = createCups({ anchors: [anchor("front", FRONT, 1)], radius: 1 });
    content.paint(theme, (record) => (record === "front" ? 1 : 0));
    content.step?.(frame(0, true));
    content.setAnchors([anchor("front", FRONT, 2), anchor("top", TOP, 18)]);
    expect(content.objects[0]?.children).toHaveLength(1);
    expect(cupsOf(content).count).toBe(20);
    expect(content.has("top")).toBe(true);
    expect(colorAt(content, 0)).toBe(theme.hovered);
    expect(colorAt(content, 1)).toBe(theme.hovered);
    expect(colorAt(content, 2)).toBe(theme.cup);
    expect(colorAt(content, 19)).toBe(theme.cup);
    // The new cups stand on the ball: a change of the anchors starts no drop.
    expect(Math.hypot(cupAt(content, 19).foot.x, cupAt(content, 19).foot.y, cupAt(content, 19).foot.z)).toBeCloseTo(1, 6);
    expect(content.step?.(frame(0.1, false))).toBe(false);
    expect(content.pick(rayFrom(EYE, { x: 0, y: 1.04, z: 0 }))?.record).toBe("top");
    content.setAnchors([anchor("top", TOP, 1)]);
    expect(cupsOf(content).count).toBe(1);
    expect(content.has("front")).toBe(false);
    expect(content.pick(rayFrom(EYE, { x: 0, y: 0, z: 1.04 }))).toBeUndefined();
  });

  it("throws a RangeError for a bad list of anchors before it changes the cups", () => {
    const content = createCups({ anchors, radius: 1 });
    expect(() => content.setAnchors([anchor("new", FRONT, 2), anchor("bad", TOP, 1.5)])).toThrow(RangeError);
    expect(() => content.setAnchors([anchor("new", FRONT, 2), anchor("bad", { x: 0, y: 0, z: 0 }, 1)])).toThrow(RangeError);
    expect(cupsOf(content).count).toBe(11);
    expect(content.has("front")).toBe(true);
    expect(content.has("new")).toBe(false);
  });

  it("works with no anchor", () => {
    const content = createCups<string>({ anchors: [], radius: 1 });
    expect(cupsOf(content).count).toBe(0);
    expect(cupsOf(content).visible).toBe(false);
    expect(content.step?.(frame(0, true))).toBe(false);
    expect(content.pick(rayFrom(EYE, FRONT))).toBeUndefined();
    content.paint(theme, noHighlight);
    content.show(false);
    content.show(true);
    expect(content.step?.(frame(0.1, false))).toBe(false);
    content.dispose();
  });

  it("throws a RangeError for options that have no sense", () => {
    expect(() => createCups({ anchors, radius: 0 })).toThrow(RangeError);
    expect(() => createCups({ anchors, radius: 1, size: Number.NaN })).toThrow(RangeError);
    expect(() => createCups({ anchors: [anchor("bad", FRONT, -1)], radius: 1 })).toThrow(RangeError);
    expect(() => createCups({ anchors: [anchor("bad", { x: 0, y: 0, z: 0 }, 1)], radius: 1 })).toThrow(RangeError);
  });
});

import type { Point3 } from "@mark1russell7/layout-contract";
import { Color, InstancedMesh, Matrix4, PerspectiveCamera, Quaternion, Raycaster, Vector3 } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Highlight } from "../highlight.ts";
import type { StageFrame } from "../stage/stage.ts";
import type { OrbitTheme } from "./anchor.ts";
import { createComets, type CometContent } from "./comets.ts";
import { COMET_LANES, TAIL_BALLS, TAIL_STEP, cometPath, cometReach, tailBalls, tailScale } from "./path.ts";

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

/** This function makes one picture of a stage for the step of a content. */
function frame(seconds: number, settle: boolean): StageFrame {
  return { camera: new PerspectiveCamera(), seconds, settle, height: 600, fieldOfView: 32 };
}

/** This function gives the instanced mesh of the balls of a content. */
function ballsOf(content: CometContent): InstancedMesh {
  const mesh = content.objects[0]?.children[0];
  if (!(mesh instanceof InstancedMesh)) throw new Error("The content has no instanced mesh.");
  return mesh;
}

/** This function gives the center and the radius of a ball of a content. */
function ballAt(content: CometContent, index: number): { readonly center: Point3; readonly radius: number } {
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  ballsOf(content).getMatrixAt(index, matrix);
  matrix.decompose(position, new Quaternion(), scale);
  return { center: { x: position.x, y: position.y, z: position.z }, radius: scale.x };
}

/** This function gives the color of a ball of a content, as a CSS hex color. */
function colorAt(content: CometContent, index: number): string {
  const color = new Color();
  ballsOf(content).getColorAt(index, color);
  return `#${color.getHexString()}`;
}

/** This function examines a point, with a small tolerance for each axis. */
function expectPoint(point: Point3, goal: Point3, digits: number = 9): void {
  expect(point.x).toBeCloseTo(goal.x, digits);
  expect(point.y).toBeCloseTo(goal.y, digits);
  expect(point.z).toBeCloseTo(goal.z, digits);
}

/** This function gives the distance of a point from the center of the ball. */
function reachOf(point: Point3): number {
  return Math.hypot(point.x, point.y, point.z);
}

/** This function gives the direction of the axis of the circle of a comet. */
function axisOf(index: number): Vector3 {
  const start = cometPath(index, 0, 1);
  const next = cometPath(index, 0.5, 1);
  return new Vector3(start.x, start.y, start.z).cross(new Vector3(next.x, next.y, next.z)).normalize();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("cometPath", () => {
  it("is pure: the same comet and time give the same place", () => {
    expectPoint(cometPath(0, 0, 1), { x: 1.38, y: 0, z: 0 }, 12);
    expect(cometPath(3, 7.25, 2)).toEqual(cometPath(3, 7.25, 2));
  });

  it("keeps each comet at the constant distance of its lane from the center of the ball", () => {
    for (let index = 0; index < 14; index += 1) {
      const reach = 1.38 + 0.081 * (index % COMET_LANES);
      for (const seconds of [0, 0.3, 4.4, 61.7, -2]) expect(reachOf(cometPath(index, seconds, 1))).toBeCloseTo(reach, 12);
    }
  });

  it("keeps each comet out of the ball, and in the reach of the comets", () => {
    for (let index = 0; index < 14; index += 1) {
      const reach = reachOf(cometPath(index, 3.1, 2));
      expect(reach).toBeGreaterThan(2 * 1.3);
      expect(reach).toBeLessThanOrEqual(cometReach(2) + 1e-12);
    }
    expect(cometReach(2)).toBeCloseTo(2 * (1.38 + 0.081 * 5), 12);
  });

  it("scales with the radius of the ball", () => {
    const small = cometPath(4, 2.5, 1);
    expectPoint(cometPath(4, 2.5, 3), { x: small.x * 3, y: small.y * 3, z: small.z * 3 }, 12);
  });

  it("goes around its circle in the time of its lane", () => {
    for (let index = 0; index < COMET_LANES; index += 1) {
      const period = (2 * Math.PI) / (0.55 + 0.11 * index);
      expectPoint(cometPath(index, 1.7 + period, 1), cometPath(index, 1.7, 1), 9);
      // A comet is on the opposite side of the ball after half of the time.
      const start = cometPath(index, 1.7, 1);
      expectPoint(cometPath(index, 1.7 + period / 2, 1), { x: 0 - start.x, y: 0 - start.y, z: 0 - start.z }, 9);
    }
  });

  it("stays on one circle, and gives each next comet a different circle", () => {
    for (let index = 0; index < 8; index += 1) {
      const axis = axisOf(index);
      for (const seconds of [1, 2.2, 9.9]) {
        const point = cometPath(index, seconds, 1);
        expect(axis.dot(new Vector3(point.x, point.y, point.z))).toBeCloseTo(0, 9);
      }
      expect(Math.abs(axis.dot(axisOf(index + 1)))).toBeLessThan(0.999);
    }
  });

  it("puts the comets of one lane at different places", () => {
    const first = cometPath(0, 5, 1);
    const second = cometPath(COMET_LANES, 5, 1);
    expect(reachOf(second)).toBeCloseTo(reachOf(first), 12);
    expect(Math.hypot(first.x - second.x, first.y - second.y, first.z - second.z)).toBeGreaterThan(0.1);
  });
});

describe("the tail of a comet", () => {
  it("has 1 ball for no tail and the largest count for a full tail", () => {
    expect(tailBalls(0)).toBe(1);
    expect(tailBalls(1)).toBe(TAIL_BALLS);
    expect(tailBalls(0.5)).toBe(13);
  });

  it("puts a value out of the range at the nearest limit", () => {
    expect(tailBalls(-3)).toBe(1);
    expect(tailBalls(7)).toBe(TAIL_BALLS);
  });

  it("has more balls for a longer tail", () => {
    let last = 0;
    for (let tail = 0; tail <= 1.0001; tail += 0.1) {
      expect(tailBalls(tail)).toBeGreaterThanOrEqual(last);
      last = tailBalls(tail);
    }
  });

  it("makes each next ball smaller than the head", () => {
    expect(tailScale(0, TAIL_BALLS)).toBe(1);
    for (let ball = 1; ball < TAIL_BALLS; ball += 1) {
      expect(tailScale(ball, TAIL_BALLS)).toBeLessThan(tailScale(ball - 1, TAIL_BALLS));
      expect(tailScale(ball, TAIL_BALLS)).toBeGreaterThan(0);
    }
    expect(tailScale(0, 1)).toBe(1);
  });
});

describe("createComets", () => {
  const tails = [0, 1, 0.5];

  it("makes one instanced mesh with a head and the balls of the tail of each comet", () => {
    const content = createComets({ radius: 1, tails });
    expect(content.objects).toHaveLength(1);
    expect(content.objects[0]?.children).toHaveLength(1);
    expect(ballsOf(content).count).toBe(1 + TAIL_BALLS + 13);
    content.dispose();
  });

  it("has no record, and gives no pick", () => {
    const content = createComets({ radius: 1, tails });
    content.step?.(frame(0, true));
    const head = cometPath(0, 0, 1);
    const eye = new Vector3(head.x * 3, head.y * 3, head.z * 3);
    const ray = new Raycaster(eye, new Vector3(head.x, head.y, head.z).sub(eye).normalize());
    expect(content.pick(ray)).toBeUndefined();
    expect(content.has("0")).toBe(false);
    expect(content.has("comet")).toBe(false);
  });

  it("gives the extent of the ball and of the circles of the comets", () => {
    const content = createComets({ radius: 2, tails });
    expect(content.extent.center).toEqual({ x: 0, y: 0, z: 0 });
    expect(content.extent.surface).toBe(2);
    for (const corner of content.extent.corners) expect(Math.abs(corner.y)).toBeCloseTo(cometReach(2) + 0.07, 12);
  });

  it("puts each comet at a fixed point of its path, with its tail behind it, before the first step", () => {
    const content = createComets({ radius: 1, tails });
    expectPoint(ballAt(content, 0).center, cometPath(0, 0, 1), 6);
    expect(ballAt(content, 0).radius).toBeCloseTo(0.035, 6);
    for (let ball = 0; ball < TAIL_BALLS; ball += 1) {
      expectPoint(ballAt(content, 1 + ball).center, cometPath(1, 0 - ball * TAIL_STEP, 1), 6);
      expect(ballAt(content, 1 + ball).radius).toBeCloseTo(0.035 * tailScale(ball, TAIL_BALLS), 6);
    }
    expectPoint(ballAt(content, 1 + TAIL_BALLS).center, cometPath(2, 0, 1), 6);
    expectPoint(ballAt(content, 1 + TAIL_BALLS + 12).center, cometPath(2, -12 * TAIL_STEP, 1), 6);
  });

  it("uses the size of the options", () => {
    const content = createComets({ radius: 2, tails: [0], size: 0.25 });
    expect(ballAt(content, 0).radius).toBeCloseTo(0.25, 6);
    expect(ballAt(createComets({ radius: 2, tails: [0] }), 0).radius).toBeCloseTo(0.07, 6);
  });

  it("moves the comets with the time of the step, and continues", () => {
    const content = createComets({ radius: 1, tails });
    // A step with no time does not move the comets.
    expect(content.step?.(frame(1 / 60, true))).toBe(true);
    expectPoint(ballAt(content, 0).center, cometPath(0, 0, 1), 6);
    expect(content.step?.(frame(0.5, false))).toBe(true);
    expect(content.step?.(frame(0.25, false))).toBe(true);
    expectPoint(ballAt(content, 0).center, cometPath(0, 0.75, 1), 6);
    expectPoint(ballAt(content, 4).center, cometPath(1, 0.75 - 3 * TAIL_STEP, 1), 6);
  });

  it("draws one still picture for a person who asks for less motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const content = createComets({ radius: 1, tails });
    // The stage gives each step of this person with no time.
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    // A different host can give a step with time. The comets stay at their places.
    expect(content.step?.(frame(0.5, false))).toBe(false);
    expectPoint(ballAt(content, 0).center, cometPath(0, 0, 1), 6);
    expectPoint(ballAt(content, 1 + 5).center, cometPath(1, -5 * TAIL_STEP, 1), 6);
    expect(ballsOf(content).visible).toBe(true);
    content.show(false);
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expect(ballsOf(content).visible).toBe(false);
  });

  it("hides the comets with a short shrink, and stops the pictures", () => {
    const content = createComets({ radius: 1, tails });
    content.step?.(frame(0, true));
    content.show(false);
    expect(content.step?.(frame(0.05, false))).toBe(true);
    expect(ballAt(content, 0).radius).toBeLessThan(0.035);
    expect(ballAt(content, 0).radius).toBeGreaterThan(0);
    let steps = 0;
    while (content.step?.(frame(0.05, false)) === true && steps < 100) steps += 1;
    expect(steps).toBeLessThan(40);
    expect(ballsOf(content).visible).toBe(false);
    expect(content.step?.(frame(0.05, false))).toBe(false);
  });

  it("shows the comets again with a short grow", () => {
    const content = createComets({ radius: 1, tails });
    content.show(false);
    expect(content.step?.(frame(0, true))).toBe(false);
    content.show(true);
    expect(content.step?.(frame(0.05, false))).toBe(true);
    expect(ballsOf(content).visible).toBe(true);
    expect(ballAt(content, 0).radius).toBeLessThan(0.035);
    for (let at = 0; at < 60; at += 1) content.step?.(frame(0.05, false));
    expect(ballAt(content, 0).radius).toBeCloseTo(0.035, 6);
  });

  it("paints each comet with a color of the trail, in turn", () => {
    const content = createComets({ radius: 1, tails });
    content.paint(theme, noHighlight);
    expect(colorAt(content, 0)).toBe("#aa0000");
    for (let ball = 0; ball < TAIL_BALLS; ball += 1) expect(colorAt(content, 1 + ball)).toBe("#00aa00");
    expect(colorAt(content, 1 + TAIL_BALLS)).toBe("#aa0000");
    // A highlight does not change a comet: it has no record.
    content.paint(theme, () => 2);
    expect(colorAt(content, 0)).toBe("#aa0000");
  });

  it("paints the comets with the color of a satellite for a theme with no trail", () => {
    const content = createComets({ radius: 1, tails });
    content.paint({ ...theme, trail: [] }, noHighlight);
    expect(colorAt(content, 0)).toBe(theme.satellite);
    expect(colorAt(content, 30)).toBe(theme.satellite);
  });

  it("changes the comets to a new list of tails, and keeps their colors and their time", () => {
    const content = createComets({ radius: 1, tails });
    content.paint(theme, noHighlight);
    content.step?.(frame(0, true));
    content.step?.(frame(1.5, false));
    content.setTails([1, 1, 1, 0.5]);
    expect(content.objects[0]?.children).toHaveLength(1);
    expect(ballsOf(content).count).toBe(3 * TAIL_BALLS + 13);
    expect(colorAt(content, TAIL_BALLS)).toBe("#00aa00");
    expect(colorAt(content, 3 * TAIL_BALLS)).toBe("#00aa00");
    expectPoint(ballAt(content, 3 * TAIL_BALLS).center, cometPath(3, 1.5, 1), 6);
    content.setTails([0]);
    expect(content.objects[0]?.children).toHaveLength(1);
    expect(ballsOf(content).count).toBe(1);
    expect(colorAt(content, 0)).toBe("#aa0000");
    expectPoint(ballAt(content, 0).center, cometPath(0, 1.5, 1), 6);
  });

  it("works with no comet", () => {
    const content = createComets({ radius: 1, tails: [] });
    expect(ballsOf(content).count).toBe(0);
    expect(ballsOf(content).visible).toBe(false);
    expect(content.step?.(frame(0.1, false))).toBe(false);
    content.paint(theme, noHighlight);
    content.setTails([0.2]);
    expect(ballsOf(content).count).toBe(tailBalls(0.2));
    expect(content.step?.(frame(0.1, false))).toBe(true);
    content.dispose();
  });

  it("throws a RangeError for options that have no sense, and keeps its comets", () => {
    expect(() => createComets({ radius: 0, tails })).toThrow(RangeError);
    expect(() => createComets({ radius: Number.NaN, tails })).toThrow(RangeError);
    expect(() => createComets({ radius: 1, tails, size: 0 })).toThrow(RangeError);
    expect(() => createComets({ radius: 1, tails: [0.5, Number.NaN] })).toThrow(RangeError);
    const content = createComets({ radius: 1, tails });
    expect(() => content.setTails([1, Infinity])).toThrow("The tail of comet 1 is Infinity. It is a number from 0 to 1.");
    expect(ballsOf(content).count).toBe(1 + TAIL_BALLS + 13);
  });
});

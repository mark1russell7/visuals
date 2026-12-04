import type { Region } from "@mark1russell7/geo";
import type { Point3 } from "@mark1russell7/layout-contract";
import { Color, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Quaternion, Raycaster, Vector3 } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createGlobe } from "../globe/content.ts";
import { globePoint } from "../globe/space.ts";
import type { GlobeArea, GlobeTheme } from "../globe/types.ts";
import type { Highlight } from "../highlight.ts";
import { stackContents } from "../stage/stack.ts";
import type { StageFrame } from "../stage/stage.ts";
import { anchorFrame, type OrbitAnchor, type OrbitTheme } from "./anchor.ts";
import {
  FLASH_START,
  FLASH_TIME,
  LANDED_SCALE,
  LAND_END,
  LAND_TIME,
  PER_RING,
  flashAt,
  landedHeight,
  ringHeight,
  ringReach,
  ringSpeed,
  satellitePlace,
  satelliteReach,
  satelliteSeat,
  type SatelliteSizes,
} from "./ring.ts";
import { createSatellites, type SatelliteContent } from "./satellites.ts";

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

const sizes: SatelliteSizes = { radius: 1, size: 0.035, perRing: PER_RING };
const noHighlight = (): Highlight => 0;

const anchor = (record: string, at: Point3, count: number): OrbitAnchor<string> => ({ record, at, count, value: `value of ${record}` });
const FRONT: Point3 = { x: 0, y: 0, z: 1 };
const BACK: Point3 = { x: 0, y: 0, z: -1 };

/** This function makes one picture of a stage for the step of a content. */
function frame(seconds: number, settle: boolean): StageFrame {
  return { camera: new PerspectiveCamera(), seconds, settle, height: 600, fieldOfView: 32 };
}

/** This function makes the ray from a point to a different point. */
function rayFrom(eye: Point3, goal: Point3): Raycaster {
  const direction = new Vector3(goal.x - eye.x, goal.y - eye.y, goal.z - eye.z).normalize();
  return new Raycaster(new Vector3(eye.x, eye.y, eye.z), direction);
}

/** This function gives the instanced mesh of the cubes of a content. */
function cubesOf(content: SatelliteContent<string>): InstancedMesh {
  const [mesh] = content.objects;
  if (!(mesh instanceof InstancedMesh)) throw new Error("The first object of the content is not an instanced mesh.");
  return mesh;
}

/** This function gives the flash ring of a content. */
function flashOf(content: SatelliteContent<string>): Mesh {
  const flash = content.objects[1];
  if (!(flash instanceof Mesh)) throw new Error("The second object of the content is not a mesh.");
  return flash;
}

/** This function gives the center and the edge of a cube of a content. */
function cubeAt(content: SatelliteContent<string>, index: number): { readonly center: Point3; readonly edge: number } {
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  cubesOf(content).getMatrixAt(index, matrix);
  matrix.decompose(position, new Quaternion(), scale);
  return { center: { x: position.x, y: position.y, z: position.z }, edge: scale.x };
}

/** This function gives the color of a cube of a content, as a CSS hex color. */
function colorAt(content: SatelliteContent<string>, index: number): string {
  const color = new Color();
  cubesOf(content).getColorAt(index, color);
  return `#${color.getHexString()}`;
}

/** This function examines a point, with a small tolerance for each axis. */
function expectPoint(point: Point3, goal: Point3, digits: number = 9): void {
  expect(point.x).toBeCloseTo(goal.x, digits);
  expect(point.y).toBeCloseTo(goal.y, digits);
  expect(point.z).toBeCloseTo(goal.z, digits);
}

/** This function tells the page that the person asks for less motion, or does not. */
function setLessMotion(less: boolean): void {
  vi.stubGlobal("matchMedia", () => ({ matches: less }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the rings of the satellites", () => {
  it("puts 7 satellites on a ring, with equal angles between them", () => {
    const seats = Array.from({ length: PER_RING }, (_, index) => satelliteSeat(index));
    expect(seats.every((seat) => seat.ring === 0)).toBe(true);
    for (let index = 1; index < seats.length; index += 1) {
      expect((seats[index]?.phase ?? 0) - (seats[index - 1]?.phase ?? 0)).toBeCloseTo((2 * Math.PI) / PER_RING, 12);
    }
  });

  it("starts the next ring after 7 satellites, at a different angle", () => {
    expect(satelliteSeat(7).ring).toBe(1);
    expect(satelliteSeat(7).phase).toBeCloseTo(0.45, 12);
    expect(satelliteSeat(20).ring).toBe(2);
    expect(satelliteSeat(5, 3)).toEqual({ ring: 1, phase: (2 / 3) * 2 * Math.PI + 0.45 });
  });

  it("makes each next ring higher, wider and slower, and turns it the other way", () => {
    for (let ring = 0; ring < 4; ring += 1) {
      expect(ringHeight(ring + 1, 1)).toBeGreaterThan(ringHeight(ring, 1));
      expect(ringReach(ring + 1, sizes)).toBeGreaterThan(ringReach(ring, sizes));
      expect(Math.abs(ringSpeed(ring + 1))).toBeLessThan(Math.abs(ringSpeed(ring)));
      expect(Math.sign(ringSpeed(ring + 1))).toBe(0 - Math.sign(ringSpeed(ring)));
    }
    expect(Math.abs(ringSpeed(40))).toBeGreaterThan(0);
  });

  it("gives a ring with many large satellites room for each of them", () => {
    const large: SatelliteSizes = { radius: 1, size: 0.2, perRing: 12 };
    const reach = ringReach(0, large);
    // The distance between two neighbors on the ring is more than the diagonal of a cube face.
    expect(2 * reach * Math.sin(Math.PI / large.perRing)).toBeGreaterThan(large.size * Math.SQRT2);
  });

  it("scales with the radius of the ball", () => {
    expect(ringHeight(1, 3)).toBeCloseTo(ringHeight(1, 1) * 3, 12);
    expect(ringReach(2, { radius: 3, size: 0.105, perRing: 7 })).toBeCloseTo(ringReach(2, sizes) * 3, 12);
  });
});

describe("satellitePlace", () => {
  const front = anchorFrame(FRONT);

  it("gives the fixed place of a satellite on its ring at a frozen time", () => {
    const place = satellitePlace(front, satelliteSeat(0), 0, sizes);
    expectPoint(place.center, { x: ringReach(0, sizes), y: 0, z: 1 + ringHeight(0, 1) }, 12);
    expect(place.angle).toBe(0);
    expect(place.scale).toBe(1);
    expect(satellitePlace(front, satelliteSeat(0), 0, sizes)).toEqual(place);
  });

  it("keeps each satellite of a ring at the height and the radius of the ring", () => {
    for (const seconds of [0, 0.7, 12.3]) {
      for (let index = 0; index < 16; index += 1) {
        const seat = satelliteSeat(index);
        const { center } = satellitePlace(front, seat, seconds, sizes);
        expect(center.z).toBeCloseTo(1 + ringHeight(seat.ring, 1), 12);
        expect(Math.hypot(center.x, center.y)).toBeCloseTo(ringReach(seat.ring, sizes), 12);
      }
    }
  });

  it("turns a satellite around its anchor by the speed of its ring", () => {
    const seat = satelliteSeat(2);
    const place = satellitePlace(front, seat, 2, sizes);
    expect(place.angle).toBeCloseTo(seat.phase + 2 * ringSpeed(0), 12);
    expect(Math.atan2(place.center.y, place.center.x)).toBeCloseTo(Math.atan2(Math.sin(place.angle), Math.cos(place.angle)), 12);
    // The satellites of the next ring go the other way.
    const high = satelliteSeat(PER_RING);
    expect(satellitePlace(front, high, 2, sizes).angle).toBeLessThan(high.phase);
  });

  it("goes around the anchor of each direction", () => {
    const side = anchorFrame({ x: 2, y: 1, z: -2 });
    const { center } = satellitePlace(side, satelliteSeat(3), 4.2, sizes);
    const along = center.x * side.up.x + center.y * side.up.y + center.z * side.up.z;
    expect(along).toBeCloseTo(1 + ringHeight(0, 1), 12);
    expect(Math.sqrt(center.x ** 2 + center.y ** 2 + center.z ** 2 - along ** 2)).toBeCloseTo(ringReach(0, sizes), 9);
  });

  it("stays in the reach of its anchor", () => {
    for (const count of [1, 7, 8, 30]) {
      const reach = satelliteReach(count, sizes);
      for (let index = 0; index < count; index += 1) {
        const { center } = satellitePlace(front, satelliteSeat(index), 3.3, sizes);
        expect(Math.hypot(center.x, center.y, center.z)).toBeLessThan(reach);
        const landed = satellitePlace(front, satelliteSeat(index), 3.3, sizes, { since: LAND_END, order: index });
        expect(Math.hypot(landed.center.x, landed.center.y, landed.center.z)).toBeLessThan(reach);
      }
    }
  });
});

describe("the land of a satellite", () => {
  const front = anchorFrame(FRONT);
  const seat = satelliteSeat(1);

  it("starts at the place of the orbit", () => {
    const orbit = satellitePlace(front, seat, 5, sizes);
    expect(satellitePlace(front, seat, 5, sizes, { since: 0, order: 0 })).toEqual(orbit);
  });

  it("goes down to the anchor, and grows", () => {
    let last = satellitePlace(front, seat, 5, sizes, { since: 0, order: 0 });
    for (let since = 0.1; since <= LAND_TIME + 0.01; since += 0.1) {
      const now = satellitePlace(front, seat, 5 + since, sizes, { since, order: 0 });
      expect(now.center.z).toBeLessThan(last.center.z);
      expect(Math.hypot(now.center.x, now.center.y)).toBeLessThan(Math.hypot(last.center.x, last.center.y));
      expect(now.scale).toBeGreaterThan(last.scale);
      last = now;
    }
  });

  it("ends on the anchor, at the scale of a landed satellite", () => {
    const end = satellitePlace(front, seat, 5 + LAND_TIME, sizes, { since: LAND_TIME, order: 0 });
    expectPoint(end.center, { x: 0, y: 0, z: 1 + landedHeight(0, sizes) }, 12);
    expect(end.scale).toBe(LANDED_SCALE);
    // The bottom of the cube is a small distance above the surface of the ball.
    expect(end.center.z - (sizes.size * LANDED_SCALE) / 2).toBeGreaterThan(1);
    expect(end.center.z - (sizes.size * LANDED_SCALE) / 2).toBeLessThan(1.01);
  });

  it("stops its turn at the end of the land", () => {
    const end = satellitePlace(front, seat, 5 + LAND_TIME, sizes, { since: LAND_TIME, order: 0 });
    const later = satellitePlace(front, seat, 5 + LAND_TIME + 30, sizes, { since: LAND_TIME + 30, order: 0 });
    expect(later.angle).toBeCloseTo(end.angle, 9);
    expectPoint(later.center, end.center, 12);
  });

  it("makes a stack of the satellites that land on one anchor", () => {
    const first = satellitePlace(front, seat, 9, sizes, { since: LAND_END, order: 0 });
    const second = satellitePlace(front, satelliteSeat(0), 9, sizes, { since: LAND_END, order: 1 });
    expect(second.center.z - first.center.z).toBeCloseTo(sizes.size * LANDED_SCALE, 12);
  });

  it("shows a flash ring that grows and becomes clear, for a short time", () => {
    expect(flashAt(0)).toBeUndefined();
    expect(flashAt(FLASH_START)).toBeUndefined();
    expect(flashAt(LAND_END)).toBeUndefined();
    expect(flashAt(LAND_END + 5)).toBeUndefined();
    const early = flashAt(FLASH_START + FLASH_TIME * 0.25);
    const late = flashAt(FLASH_START + FLASH_TIME * 0.75);
    expect(early?.opacity).toBeCloseTo(0.75, 12);
    expect(late?.opacity).toBeCloseTo(0.25, 12);
    expect(late?.scale ?? 0).toBeGreaterThan(early?.scale ?? 0);
    expect(early?.scale ?? 0).toBeGreaterThan(1);
  });
});

describe("createSatellites", () => {
  const anchors = [anchor("front", FRONT, 3), anchor("empty", { x: 1, y: 0, z: 0 }, 0), anchor("top", { x: 0, y: 2, z: 0 }, 9)];
  const eye: Point3 = { x: 0, y: 0, z: 4 };

  it("makes one instanced mesh with a cube for each count of each anchor", () => {
    const content = createSatellites({ anchors, radius: 1 });
    expect(content.objects).toHaveLength(2);
    expect(cubesOf(content).count).toBe(12);
    expect(flashOf(content).visible).toBe(false);
    content.dispose();
  });

  it("has the records of the anchors that have a satellite", () => {
    const content = createSatellites({ anchors, radius: 1 });
    expect(content.has("front")).toBe(true);
    expect(content.has("top")).toBe(true);
    expect(content.has("empty")).toBe(false);
    expect(content.has("other")).toBe(false);
  });

  it("gives the extent of the ball and of the orbits, around the center of the ball", () => {
    const content = createSatellites({ anchors, radius: 2 });
    const reach = satelliteReach(9, { radius: 2, size: 0.07, perRing: PER_RING });
    expect(content.extent.center).toEqual({ x: 0, y: 0, z: 0 });
    expect(content.extent.surface).toBe(2);
    for (const corner of content.extent.corners) expect(Math.abs(corner.x)).toBeCloseTo(reach, 12);
    expect(reach).toBeGreaterThan(2);
  });

  it("puts each satellite at its fixed place on the ring before the first step", () => {
    const content = createSatellites({ anchors, radius: 1 });
    const frames = [anchorFrame(FRONT), anchorFrame({ x: 0, y: 2, z: 0 })];
    for (let index = 0; index < 3; index += 1) expectPoint(cubeAt(content, index).center, satellitePlace(frames[0] ?? anchorFrame(FRONT), satelliteSeat(index), 0, sizes).center, 6);
    for (let index = 0; index < 9; index += 1) expectPoint(cubeAt(content, 3 + index).center, satellitePlace(frames[1] ?? anchorFrame(FRONT), satelliteSeat(index), 0, sizes).center, 6);
    expect(cubeAt(content, 0).edge).toBeCloseTo(0.035, 6);
  });

  it("moves the satellites with the time of the step, and continues", () => {
    const content = createSatellites({ anchors, radius: 1 });
    expect(content.step?.(frame(1 / 60, true))).toBe(true);
    // The first picture is at the time 0: a step with no time does not move the satellites.
    expectPoint(cubeAt(content, 1).center, satellitePlace(anchorFrame(FRONT), satelliteSeat(1), 0, sizes).center, 6);
    expect(content.step?.(frame(0.5, false))).toBe(true);
    expect(content.step?.(frame(0.25, false))).toBe(true);
    expectPoint(cubeAt(content, 1).center, satellitePlace(anchorFrame(FRONT), satelliteSeat(1), 0.75, sizes).center, 6);
  });

  it("gives the default size from the radius, and uses the size and the ring of the options", () => {
    const content = createSatellites({ anchors: [anchor("front", FRONT, 5)], radius: 2, size: 0.1, perRing: 2 });
    const own: SatelliteSizes = { radius: 2, size: 0.1, perRing: 2 };
    expect(cubeAt(content, 0).edge).toBeCloseTo(0.1, 6);
    expectPoint(cubeAt(content, 4).center, satellitePlace(anchorFrame(FRONT), satelliteSeat(4, 2), 0, own).center, 6);
    expect(cubeAt(createSatellites({ anchors, radius: 2 }), 0).edge).toBeCloseTo(0.07, 6);
  });

  it("picks the record of the anchor of a satellite, with the value of the anchor and a distance", () => {
    const content = createSatellites({ anchors, radius: 1 });
    content.step?.(frame(0, true));
    const goal = satellitePlace(anchorFrame(FRONT), satelliteSeat(0), 0, sizes).center;
    const pick = content.pick(rayFrom(eye, goal));
    expect(pick?.record).toBe("front");
    expect(pick?.value).toBe("value of front");
    expect(pick?.distance).toBeCloseTo(Math.hypot(goal.x - eye.x, goal.y - eye.y, goal.z - eye.z), 9);
  });

  it("picks no record for a ray that finds no satellite", () => {
    const content = createSatellites({ anchors, radius: 1 });
    content.step?.(frame(0, true));
    expect(content.pick(rayFrom(eye, { x: -0.6, y: -0.6, z: 0 }))).toBeUndefined();
    expect(content.pick(rayFrom(eye, { x: 3, y: 0, z: 0 }))).toBeUndefined();
  });

  it("picks no satellite that the ball hides", () => {
    const content = createSatellites({ anchors: [anchor("back", BACK, 1)], radius: 1 });
    content.step?.(frame(0, true));
    const goal = satellitePlace(anchorFrame(BACK), satelliteSeat(0), 0, sizes).center;
    expect(content.pick(rayFrom(eye, goal))).toBeUndefined();
    expect(content.pick(rayFrom({ x: 0, y: 0, z: -4 }, goal))?.record).toBe("back");
  });

  it("paints the satellites with the theme and the highlight of their records", () => {
    const content = createSatellites({ anchors, radius: 1 });
    content.paint(theme, noHighlight);
    expect(colorAt(content, 0)).toBe(theme.satellite);
    expect(colorAt(content, 11)).toBe(theme.satellite);
    content.paint(theme, (record) => (record === "front" ? 1 : record === "top" ? 2 : 0));
    for (let index = 0; index < 3; index += 1) expect(colorAt(content, index)).toBe(theme.hovered);
    for (let index = 3; index < 12; index += 1) expect(colorAt(content, index)).toBe(theme.selected);
    content.paint({ ...theme, satellite: "#abcdef" }, noHighlight);
    expect(colorAt(content, 5)).toBe("#abcdef");
  });

  it("lands 1 satellite of a record for each call, the highest first", () => {
    const content = createSatellites({ anchors, radius: 1 });
    content.paint(theme, noHighlight);
    content.step?.(frame(0, true));
    expect(content.land("front")).toBe(true);
    expect(colorAt(content, 2)).toBe(theme.landed);
    expect(colorAt(content, 1)).toBe(theme.satellite);
    expect(content.land("front")).toBe(true);
    expect(content.land("front")).toBe(true);
    expect(content.land("front")).toBe(false);
    expect(content.land("empty")).toBe(false);
    expect(content.land("other")).toBe(false);
    // The satellite of the second ring of the anchor `top` lands first.
    expect(content.land("top")).toBe(true);
    expect(colorAt(content, 11)).toBe(theme.landed);
    expect(colorAt(content, 10)).toBe(theme.satellite);
  });

  it("brings a satellite down to its anchor with the time of the steps, and shows a flash ring", () => {
    const content = createSatellites({ anchors: [anchor("front", FRONT, 2)], radius: 1 });
    content.paint(theme, noHighlight);
    content.step?.(frame(0, true));
    content.land("front");
    const start = cubeAt(content, 1).center.z;
    content.step?.(frame(0.1, false));
    content.step?.(frame(0.1, false));
    expect(cubeAt(content, 1).center.z).toBeLessThan(start);
    expect(flashOf(content).visible).toBe(false);
    for (let at = 0; at < 9; at += 1) content.step?.(frame(0.1, false));
    // The land is at its end, and the flash ring shows above the anchor.
    expectPoint(cubeAt(content, 1).center, { x: 0, y: 0, z: 1 + landedHeight(0, sizes) }, 6);
    expect(cubeAt(content, 1).edge).toBeCloseTo(0.035 * LANDED_SCALE, 6);
    expect(flashOf(content).visible).toBe(true);
    expect(flashOf(content).position.z).toBeGreaterThan(1);
    for (let at = 0; at < 10; at += 1) content.step?.(frame(0.1, false));
    expect(flashOf(content).visible).toBe(false);
  });

  it("puts a land at its end immediately for a step with no time", () => {
    const content = createSatellites({ anchors: [anchor("front", FRONT, 1)], radius: 1 });
    content.step?.(frame(0, true));
    content.land("front");
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expectPoint(cubeAt(content, 0).center, { x: 0, y: 0, z: 1 + landedHeight(0, sizes) }, 6);
    expect(flashOf(content).visible).toBe(false);
  });

  it("stops the pictures when each satellite landed and the flash ended", () => {
    const content = createSatellites({ anchors: [anchor("front", FRONT, 1)], radius: 1 });
    content.step?.(frame(0, true));
    content.land("front");
    let steps = 0;
    while (content.step?.(frame(0.1, false)) === true && steps < 100) steps += 1;
    expect(steps).toBeGreaterThanOrEqual(Math.floor(LAND_END / 0.1) - 1);
    expect(steps).toBeLessThanOrEqual(Math.ceil(LAND_END / 0.1) + 1);
  });

  it("hides the satellites with a short shrink, and gives no pick for hidden satellites", () => {
    const content = createSatellites({ anchors, radius: 1 });
    content.step?.(frame(0, true));
    const goal = satellitePlace(anchorFrame(FRONT), satelliteSeat(0), 0, sizes).center;
    content.show(false);
    expect(content.pick(rayFrom(eye, goal))).toBeUndefined();
    expect(content.step?.(frame(0.05, false))).toBe(true);
    expect(cubeAt(content, 0).edge).toBeLessThan(0.035);
    expect(cubeAt(content, 0).edge).toBeGreaterThan(0);
    let steps = 0;
    while (content.step?.(frame(0.05, false)) === true && steps < 100) steps += 1;
    expect(steps).toBeLessThan(40);
    expect(cubesOf(content).visible).toBe(false);
    // Hidden satellites make no new picture.
    expect(content.step?.(frame(0.05, false))).toBe(false);
  });

  it("shows the satellites again with a short grow", () => {
    const content = createSatellites({ anchors, radius: 1 });
    content.show(false);
    expect(content.step?.(frame(0, true))).toBe(false);
    expect(cubesOf(content).visible).toBe(false);
    content.show(true);
    expect(content.step?.(frame(0.05, false))).toBe(true);
    expect(cubesOf(content).visible).toBe(true);
    expect(cubeAt(content, 0).edge).toBeLessThan(0.035);
    for (let at = 0; at < 60; at += 1) content.step?.(frame(0.05, false));
    expect(cubeAt(content, 0).edge).toBeCloseTo(0.035, 6);
    content.step?.(frame(0, true));
    const center = cubeAt(content, 0).center;
    expect(content.pick(rayFrom(eye, center))?.record).toBe("front");
  });

  it("draws one still picture for a person who asks for less motion", () => {
    setLessMotion(true);
    const content = createSatellites({ anchors, radius: 1 });
    // The stage gives each step of this person with no time.
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    // A different host can give a step with time. The satellites stay at their places.
    expect(content.step?.(frame(0.5, false))).toBe(false);
    for (let index = 0; index < 3; index += 1) expectPoint(cubeAt(content, index).center, satellitePlace(anchorFrame(FRONT), satelliteSeat(index), 0, sizes).center, 6);
    content.land("front");
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expectPoint(cubeAt(content, 2).center, { x: 0, y: 0, z: 1 + landedHeight(0, sizes) }, 6);
    expect(flashOf(content).visible).toBe(false);
    content.show(false);
    expect(content.step?.(frame(1 / 60, true))).toBe(false);
    expect(cubesOf(content).visible).toBe(false);
  });

  it("works with no anchor and with no satellite", () => {
    const none = createSatellites<string>({ anchors: [], radius: 1 });
    expect(cubesOf(none).count).toBe(0);
    expect(none.step?.(frame(0, true))).toBe(false);
    expect(none.pick(rayFrom(eye, FRONT))).toBeUndefined();
    expect(none.land("front")).toBe(false);
    none.paint(theme, noHighlight);
    none.dispose();
  });

  it("throws a RangeError for options that have no sense", () => {
    expect(() => createSatellites({ anchors, radius: 0 })).toThrow(RangeError);
    expect(() => createSatellites({ anchors, radius: 1, size: -1 })).toThrow(RangeError);
    expect(() => createSatellites({ anchors, radius: 1, perRing: 0 })).toThrow(RangeError);
    expect(() => createSatellites({ anchors: [anchor("bad", FRONT, 1.5)], radius: 1 })).toThrow(RangeError);
    expect(() => createSatellites({ anchors: [anchor("bad", FRONT, -1)], radius: 1 })).toThrow(RangeError);
    expect(() => createSatellites({ anchors: [anchor("bad", { x: 0, y: 0, z: 0 }, 1)], radius: 1 })).toThrow(RangeError);
  });
});

describe("the satellites in a stack with a globe", () => {
  const globeTheme: GlobeTheme & OrbitTheme = { ...theme, ball: "#0b1d2e", grid: "#29425a", shade: "#000000", styles: { land: { fill: "#336644" } }, other: { fill: "#808080" } };
  const region: Region = {
    type: "Polygon",
    coordinates: [
      [
        [-60, -40],
        [60, -40],
        [60, 40],
        [-60, 40],
        [-60, -40],
      ],
    ],
  };
  const land: GlobeArea<string> = { record: "land", kind: "land", region, value: "value of land" };

  it("gives the extent of the globe, and the nearest record of the two contents", () => {
    const middle = globePoint({ lat: 0, lon: 0 }, 1);
    const eye = globePoint({ lat: 0, lon: 0 }, 4);
    const globe = createGlobe<string>({ areas: [land], radius: 1 });
    const satellites = createSatellites({ anchors: [anchor("front", middle, 1)], radius: 1 });
    const stack = stackContents<string, GlobeTheme & OrbitTheme>([globe, satellites]);
    stack.paint(globeTheme, noHighlight);
    stack.step?.(frame(0, true));
    expect(stack.extent).toBe(globe.extent);
    expect(stack.has("front")).toBe(true);
    expect(stack.has("land")).toBe(true);
    const goal = satellitePlace(anchorFrame(middle), satelliteSeat(0), 0, sizes).center;
    // The satellite is above the area of the globe: its pick has a distance, and the pick of the globe has none.
    expect(globe.pick(rayFrom(eye, goal))?.record).toBe("land");
    expect(stack.pick(rayFrom(eye, goal))?.record).toBe("front");
    expect(stack.pick(rayFrom(eye, globePoint({ lat: 20, lon: -30 }, 1)))?.record).toBe("land");
    satellites.show(false);
    expect(stack.pick(rayFrom(eye, goal))?.record).toBe("land");
    stack.dispose();
  });
});

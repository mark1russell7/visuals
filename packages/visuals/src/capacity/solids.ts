import { addPoints3, cross3, distance3, dot3, length3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import { fitView, type StageExtent, type StageView } from "../extent.ts";
import type { PointMark } from "../marks/mark.ts";
import type { ViewAngles } from "../view.ts";
import { facePoint, faceUp, type BeltMark, type BlockMark, type CapacityMark, type CapacityState, type DialMark, type SlotsMark } from "./mark.ts";
import { beamPoint, beamPulses, beltPlaces, beltTrack, blockParts, dialAngle, dialPoint, slotCenter, slotRows, type BeltTrack } from "./model.ts";

/**
 * The role of a solid of a mark. The theme of a viewer gives each role its color.
 * - `used`, `held` and `free` are the parts of a block and the cells of a grid.
 * - `track` is the base of a dial and of a belt, and the plate behind a grid.
 * - `fill` is the value of a dial, `needle` points at it, and `limit` is the limit mark.
 * - `item` is an item of a belt, and `pulse` is a pulse of a beam.
 * - `beam` is the beam, and `arrow` tells the direction of a belt or of a beam.
 * - `hull` is the space of a mark, for its pick and its outline. A picture does not show it.
 */
export type SolidRole = CapacityState | "track" | "fill" | "needle" | "limit" | "item" | "beam" | "arrow" | "pulse" | "hull";

/** A box of the picture of a mark, with its own axes. A viewer draws each mark as a list of such boxes. */
export interface Solid {
  readonly role: SolidRole;
  readonly center: Point3;
  /** The three axes of the box: unit vectors at right angles. They make a right-handed system. */
  readonly axes: readonly [Point3, Point3, Point3];
  /** The size of the box along each axis. */
  readonly size: readonly [number, number, number];
}

/** The inputs of a picture that are not in the marks. */
export interface SolidOptions {
  /** The time of the picture in seconds, for the items of a belt and the pulses of a beam. The default is 0. */
  readonly time?: number | undefined;
  /** The gap between two parts of a block, in the unit of the space. The default is 0. */
  readonly gap?: number | undefined;
}

/**
 * The size of the section of each state, as a part of the full section.
 * A held part is thinner than a used part, so a person reads the state also with no color. A free part is clear.
 */
export const STATE_SECTION: Readonly<Record<CapacityState, number>> = { used: 1, held: 0.68, free: 1 };

/** The height of a cell of each state, as a part of the side of the cell. A used cell is tall, and a free cell is flat. */
export const STATE_HEIGHT: Readonly<Record<CapacityState, number>> = { used: 0.6, held: 0.3, free: 0.06 };

/** The side of a cell that a solid uses, as a part of the side of the cell. The rest is the space between two cells. */
const CELL_FILL = 0.84;
/** The thickness of the plate of a grid, as a part of the side of a cell. */
const PLATE = 0.04;
/** The count of the solids of a full dial. A part of a dial has fewer solids. */
const DIAL_STEPS = 36;
/** The inner and the outer edge of the ring of a dial, as parts of its radius. */
const DIAL_RING = { inner: 0.72, outer: 1 } as const;
/** The thickness of the ring of a dial, as a part of its radius. */
const DIAL_THICK = 0.06;
/** The thickness of a belt and the side of an item, as parts of the width of the belt. */
const BELT = { thick: 0.08, item: 0.62 } as const;
/** The side of a pulse and the length of an arrow, as parts of the width of a beam. */
const BEAM = { pulse: 2.2, arrow: 3 } as const;

/** This function gives a unit vector in the direction of a vector, or `undefined` for a vector with no length. */
function unit(vector: Point3): Point3 | undefined {
  const length = length3(vector);
  return length > 1e-9 ? scalePoint3(vector, 1 / length) : undefined;
}

/**
 * This function gives the axes of a solid along a direction: the direction, the side and the direction out.
 * The direction out is as near to `out` as possible. A direction parallel to `out` gets a different direction out.
 */
export function axesAlong(along: Point3, out: Point3): readonly [Point3, Point3, Point3] {
  const x = unit(along) ?? { x: 1, y: 0, z: 0 };
  for (const hint of [out, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }]) {
    const z = unit(subtractPoints3(hint, scalePoint3(x, dot3(hint, x))));
    if (z !== undefined) return [x, cross3(z, x), z];
  }
  return [x, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
}

/** This function gives the axes of the face of a mark: to the right, up and out. */
const faceAxes = (mark: BlockMark | SlotsMark | DialMark): readonly [Point3, Point3, Point3] => [mark.across, faceUp(mark), mark.frame.out];

/** This function gives the solids of a block. `gap` is the space between two parts, in the unit of the space. */
export function blockSolids(mark: BlockMark, gap: number): readonly Solid[] {
  const axes = faceAxes(mark);
  return blockParts(mark, gap).map(({ state, from, to }): Solid => {
    const section = STATE_SECTION[state];
    return { role: state, center: facePoint(mark, 0, 0, (from + to) / 2), axes, size: [mark.width * section, mark.depth * section, to - from] };
  });
}

function slotSolids(mark: SlotsMark): readonly Solid[] {
  const axes = faceAxes(mark);
  const side = mark.cell * CELL_FILL;
  const cells = mark.slots.map((state, index): Solid => {
    const height = mark.cell * STATE_HEIGHT[state];
    const wide = side * STATE_SECTION[state];
    return { role: state, center: addPoints3(slotCenter(mark, index), scalePoint3(mark.frame.out, height / 2)), axes, size: [wide, wide, height] };
  });
  const rows = slotRows(mark);
  if (rows === 0) return cells;
  const thick = mark.cell * PLATE;
  const plate: Solid = {
    role: "track",
    center: facePoint(mark, (mark.columns * mark.cell) / 2, (rows * mark.cell) / 2, 0 - thick / 2),
    axes,
    size: [mark.columns * mark.cell, rows * mark.cell, thick],
  };
  return [plate, ...cells];
}

/** This function gives the solids of an arc of a dial from one value to a second value. The last solid ends at the second value. */
function arcSolids(mark: DialMark, role: SolidRole, from: number, to: number, lift: number): readonly Solid[] {
  const count = Math.ceil((to - from) * DIAL_STEPS - 1e-9);
  if (count <= 0) return [];
  const middle = (DIAL_RING.inner + DIAL_RING.outer) / 2;
  const wide = (DIAL_RING.outer - DIAL_RING.inner) * mark.radius * (role === "track" ? 0.6 : 1);
  // Each solid has the length of the arc at the outer edge, so the ring has no open space there.
  const reach = DIAL_RING.outer / middle;
  return Array.from({ length: count }, (_, index): Solid => {
    const start = from + ((to - from) * index) / count;
    const end = from + ((to - from) * (index + 1)) / count;
    const a = dialPoint(mark, start, middle);
    const b = dialPoint(mark, end, middle);
    const center = addPoints3(scalePoint3(addPoints3(a, b), 0.5), scalePoint3(mark.frame.out, lift));
    return { role, center, axes: axesAlong(subtractPoints3(b, a), mark.frame.out), size: [distance3(a, b) * reach, wide, DIAL_THICK * mark.radius] };
  });
}

/** This function gives a solid from the center of a dial to its edge, at a value. */
function spoke(mark: DialMark, role: SolidRole, value: number, inner: number, outer: number, wide: number, lift: number): Solid {
  const a = dialPoint(mark, value, inner);
  const b = dialPoint(mark, value, outer);
  const angle = dialAngle(value);
  const along = addPoints3(scalePoint3(mark.across, Math.cos(angle)), scalePoint3(faceUp(mark), Math.sin(angle)));
  return {
    role,
    center: addPoints3(scalePoint3(addPoints3(a, b), 0.5), scalePoint3(mark.frame.out, lift)),
    axes: axesAlong(along, mark.frame.out),
    size: [(outer - inner) * mark.radius, wide * mark.radius, DIAL_THICK * mark.radius],
  };
}

function dialSolids(mark: DialMark): readonly Solid[] {
  const thick = DIAL_THICK * mark.radius;
  const value = Math.min(Math.max(mark.value, 0), 1);
  return [
    ...arcSolids(mark, "track", 0, 1, thick / 2),
    ...arcSolids(mark, "fill", 0, value, thick * 1.5),
    spoke(mark, "needle", value, 0, 0.66, 0.06, thick * 1.5),
    ...(mark.limit === undefined ? [] : [spoke(mark, "limit", mark.limit, 0.6, 1.14, 0.05, thick * 2.5)]),
  ];
}

/** This function gives the two solids of the head of an arrow. The solids are in the plane of the direction and the side. */
function arrowSolids(tip: Point3, along: Point3, side: Point3, length: number, wide: number): readonly Solid[] {
  const out = cross3(along, side);
  return [-1, 1].map((sign): Solid => {
    const back = addPoints3(scalePoint3(along, -Math.SQRT1_2), scalePoint3(side, sign * Math.SQRT1_2));
    return { role: "arrow", center: addPoints3(tip, scalePoint3(back, length / 2)), axes: axesAlong(back, out), size: [length, wide, wide] };
  });
}

/** This function gives one solid for each segment of a belt, with a height above the path. */
function segmentSolids(mark: BeltMark, role: SolidRole, height: number, center: number): readonly Solid[] {
  return mark.path.slice(1).flatMap((to, index): readonly Solid[] => {
    const from = mark.path[index];
    if (from === undefined) return [];
    const axes = axesAlong(subtractPoints3(to.at, from.at), from.out);
    const middle = addPoints3(scalePoint3(addPoints3(from.at, to.at), 0.5), scalePoint3(axes[2], center));
    // Each segment is longer by one width, so two segments with a corner touch each other.
    return [{ role, center: middle, axes, size: [distance3(from.at, to.at) + mark.width, mark.width, height] }];
  });
}

function beltSolids(mark: BeltMark): readonly Solid[] {
  const thick = mark.width * BELT.thick;
  const last = mark.path.at(-1);
  const before = mark.path.at(-2);
  const track = segmentSolids(mark, "track", thick, 0 - thick / 2);
  if (last === undefined || before === undefined) return track;
  const [along, side, out] = axesAlong(subtractPoints3(last.at, before.at), before.out);
  const tip = addPoints3(last.at, addPoints3(scalePoint3(along, mark.width / 2), scalePoint3(out, thick / 2)));
  return [...track, ...arrowSolids(tip, along, side, mark.width * 0.6, thick)];
}

/** The part of a beam from its start to the center of its arrow. */
const ARROW_PLACE = 0.98;

/**
 * This function gives the solids of a mark that do not change with the time or with the camera.
 * A block has none, because the gap of its parts changes with the camera.
 */
export function steadySolids(mark: CapacityMark): readonly Solid[] {
  switch (mark.type) {
    case "block":
      return [];
    case "slots":
      return slotSolids(mark);
    case "dial":
      return dialSolids(mark);
    case "belt":
      return beltSolids(mark);
    case "beam": {
      const axes = axesAlong(subtractPoints3(mark.to.at, mark.from.at), { x: 0, y: 1, z: 0 });
      const length = distance3(mark.from.at, mark.to.at);
      const tip = beamPoint(mark, ARROW_PLACE);
      const arrow = Math.min(mark.width * BEAM.arrow, length / 4);
      return [
        { role: "beam", center: beamPoint(mark, 0.5), axes, size: [length, mark.width, mark.width] },
        // Two arrows at a right angle: a camera at each side sees one of them.
        ...arrowSolids(tip, axes[0], axes[1], arrow, mark.width),
        ...arrowSolids(tip, axes[0], axes[2], arrow, mark.width),
      ];
    }
  }
}

/** This function gives the solids of a mark that move, at the time `time` in seconds. They are the items of a belt and the pulses of a beam. */
export function movingSolids(mark: CapacityMark, time: number, track?: BeltTrack): readonly Solid[] {
  if (mark.type === "belt") {
    const way = track ?? beltTrack(mark);
    const side = mark.width * BELT.item;
    // The items of one segment have the same axes.
    const axes = way.path.slice(1).map((to, index) => axesAlong(subtractPoints3(to.at, way.path[index]?.at ?? to.at), way.path[index]?.out ?? to.out));
    return beltPlaces(mark, time, way).flatMap(({ at, segment }): readonly Solid[] => {
      const own = axes[segment];
      return own === undefined ? [] : [{ role: "item", center: addPoints3(at, scalePoint3(own[2], side / 2)), axes: own, size: [side, side, side] }];
    });
  }
  if (mark.type === "beam") {
    const axes = axesAlong(subtractPoints3(mark.to.at, mark.from.at), { x: 0, y: 1, z: 0 });
    const side = mark.width * BEAM.pulse;
    return beamPulses(mark, time).map((place): Solid => ({ role: "pulse", center: beamPoint(mark, place), axes, size: [side, side, side] }));
  }
  return [];
}

/** This function gives each solid of a mark, for a viewer that draws one picture. `createCapacity` uses its three parts, so it makes less new data for each picture. */
export function capacitySolids(mark: CapacityMark, options: SolidOptions = {}): readonly Solid[] {
  if (mark.type === "block") return blockSolids(mark, options.gap ?? 0);
  return [...steadySolids(mark), ...movingSolids(mark, options.time ?? 0)];
}

/** This function gives the space of a mark as solids of the role `hull`. A belt has one for each segment, and each other mark has one. */
export function capacityHull(mark: CapacityMark): readonly Solid[] {
  switch (mark.type) {
    case "block":
      return [{ role: "hull", center: facePoint(mark, 0, 0, mark.height / 2), axes: faceAxes(mark), size: [mark.width, mark.depth, mark.height] }];
    case "slots": {
      const wide = mark.columns * mark.cell;
      const tall = slotRows(mark) * mark.cell;
      const height = mark.cell * STATE_HEIGHT.used;
      return [{ role: "hull", center: facePoint(mark, wide / 2, tall / 2, height / 2), axes: faceAxes(mark), size: [wide, tall, height] }];
    }
    case "dial": {
      const thick = mark.radius * DIAL_THICK * 3;
      return [{ role: "hull", center: facePoint(mark, 0, 0, thick / 2), axes: faceAxes(mark), size: [2 * mark.radius, 2 * mark.radius, thick] }];
    }
    case "belt": {
      const height = mark.width * BELT.item;
      return segmentSolids(mark, "hull", height, height / 2);
    }
    case "beam": {
      const side = mark.width * BEAM.pulse;
      const axes = axesAlong(subtractPoints3(mark.to.at, mark.from.at), { x: 0, y: 1, z: 0 });
      return [{ role: "hull", center: beamPoint(mark, 0.5), axes, size: [distance3(mark.from.at, mark.to.at), side, side] }];
    }
  }
}

/** This function gives the eight corners of a solid. */
export function solidCorners(solid: Solid): readonly Point3[] {
  const [x, y, z] = solid.axes;
  const [w, d, h] = solid.size;
  return [-0.5, 0.5].flatMap((a) =>
    [-0.5, 0.5].flatMap((b) => [-0.5, 0.5].map((c) => addPoints3(solid.center, addPoints3(scalePoint3(x, a * w), addPoints3(scalePoint3(y, b * d), scalePoint3(z, c * h)))))),
  );
}

/** This function gives the space that a list of marks fills, for a stage or for a view. An empty list has no corner, and its center is the origin. */
export function capacityExtent(marks: readonly CapacityMark[]): StageExtent {
  const corners = marks.flatMap((mark) => capacityHull(mark).flatMap(solidCorners));
  const middle = (axis: "x" | "y" | "z"): number => {
    let low = Infinity;
    let high = -Infinity;
    for (const corner of corners) {
      low = Math.min(low, corner[axis]);
      high = Math.max(high, corner[axis]);
    }
    return low <= high ? (low + high) / 2 : 0;
  };
  return { corners, center: { x: middle("x"), y: middle("y"), z: middle("z") } };
}

/**
 * This function makes a view of a stage that shows only some marks, for example the selected mark. Give it to `setView`,
 * or give it a name in the field `views` of the stage. The view of each mark of a content is `fitView`.
 */
export function capacityView(marks: readonly CapacityMark[], angles: ViewAngles, margin?: number): StageView {
  const extent = capacityExtent(marks);
  const view = fitView(angles, margin);
  return (frame) => view({ ...frame, extent });
}

/** This function gives the point of a mark for its sign or its label. The point is above the mark, or at the first point of a belt. */
export function capacityAnchor(mark: CapacityMark): Point3 {
  switch (mark.type) {
    case "block":
      return facePoint(mark, 0, 0, mark.height + Math.min(mark.width, mark.depth) * 0.3);
    case "slots":
      return facePoint(mark, mark.cell / 2, (slotRows(mark) + 0.5) * mark.cell);
    case "dial":
      return facePoint(mark, 0, mark.radius * 1.3);
    case "belt": {
      const first = mark.path[0];
      return first === undefined ? { x: 0, y: 0, z: 0 } : addPoints3(first.at, scalePoint3(first.out, mark.width * 1.2));
    }
    case "beam":
      return addPoints3(beamPoint(mark, 0.5), scalePoint3(axesAlong(subtractPoints3(mark.to.at, mark.from.at), { x: 0, y: 1, z: 0 })[2], mark.width * 3));
  }
}

/**
 * This function gives a point mark for the level of each mark, with the same record. Give the list to `createMarkers`.
 * The sign of a level has a shape, so the stage shows no level by color alone.
 */
export function capacitySigns(marks: readonly CapacityMark[]): readonly PointMark[] {
  return marks.map((mark): PointMark => {
    const out = mark.type === "belt" ? (mark.path[0]?.out ?? { x: 0, y: 1, z: 0 }) : mark.type === "beam" ? { x: 0, y: 1, z: 0 } : mark.frame.out;
    return { type: "point", record: mark.record, kind: mark.kind, level: mark.level, label: mark.label, frame: { at: capacityAnchor(mark), out } };
  });
}

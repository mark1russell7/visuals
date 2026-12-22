import { cross3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import type { Frame, MarkBase } from "../marks/mark.ts";
import type { BeltMark, BlockMark } from "./mark.ts";

/** A lane: a line of items that goes to a target, for example the jobs of one owner that go to a computer. */
export interface LaneInput {
  /** The name of the record of the lane. */
  readonly record: string;
  /** The place on the x axis to which the lane goes. A lane with no target ends in front of its start. */
  readonly to?: number | undefined;
}

/** The options of `lanePaths`. The z axis goes from the tails of the lanes to their ends. */
export interface LanesOptions {
  /** The z value of the tail of each lane. */
  readonly tail: number;
  /** The z value at which each lane starts to turn to its target. */
  readonly bend: number;
  /** The z value at which each lane is in front of its target. */
  readonly turned: number;
  /** The z value of the end of each lane. */
  readonly end: number;
  /** The height of the lanes. The default is 0. */
  readonly y?: number | undefined;
  /** The x value of the middle of the tails. The default is 0. */
  readonly center?: number | undefined;
  /** The largest distance between two tails. The default is 6. */
  readonly step?: number | undefined;
  /** The largest width of all the tails. Many lanes then have a smaller distance. The default is 72. */
  readonly width?: number | undefined;
  /** The smallest distance between two ends. The default is 0.9. */
  readonly leastStep?: number | undefined;
}

/** A lane with its place. */
export interface LanePath {
  readonly record: string;
  /** The path of a belt: the tail, the bend, the point in front of the target, and the end. */
  readonly path: readonly [Frame, Frame, Frame, Frame];
}

const UP: Point3 = { x: 0, y: 1, z: 0 };

/**
 * This function moves values apart, so that each value is `step` or more after the value before it. The sequence stays, and the sum of the squared moves is the smallest.
 * It puts neighbors that are too near into one group around their mean.
 */
export function spreadValues(wanted: readonly number[], step: number): readonly number[] {
  // With `step` taken off for each place, the rule is only that the values do not go down.
  const groups: { sum: number; count: number }[] = [];
  wanted.forEach((value, index) => {
    let group = { sum: value - index * step, count: 1 };
    for (let last = groups.at(-1); last !== undefined && last.sum / last.count > group.sum / group.count; last = groups.at(-1)) {
      group = { sum: last.sum + group.sum, count: last.count + group.count };
      groups.pop();
    }
    groups.push(group);
  });
  return groups.flatMap(({ sum, count }) => Array.from({ length: count }, () => sum / count)).map((value, index) => value + index * step);
}

/**
 * This function gives the path of each lane from its tail to its target. Give a path to the field `path` of a belt mark.
 *
 * - The lanes with no target are at the left, and the other lanes are in the sequence of their targets. So no lane crosses a different lane.
 * - All the lanes turn between the same two z values.
 * - Lanes with one target end side by side, at the distance `leastStep`.
 */
export function lanePaths(lanes: readonly LaneInput[], options: LanesOptions): readonly LanePath[] {
  const { tail, bend, turned, end, y = 0, center = 0, step = 6, width = 72, leastStep = 0.9 } = options;
  const sorted = lanes.toSorted((a, b) => {
    const [from, to] = [a.to ?? -Infinity, b.to ?? -Infinity];
    return from === to ? 0 : from - to;
  });
  const apart = Math.min(step, width / Math.max(lanes.length, 1));
  const tails = sorted.map((_, index) => center + (index - (sorted.length - 1) / 2) * apart);
  const ends = spreadValues(
    sorted.map((lane, index) => lane.to ?? tails[index] ?? center),
    Math.min(leastStep, apart),
  );
  return sorted.map(({ record }, index) => {
    const from = tails[index] ?? center;
    const to = ends[index] ?? from;
    const at = (x: number, z: number): Frame => ({ at: { x, y, z }, out: UP });
    return { record, path: [at(from, tail), at(from, bend), at(to, turned), at(to, end)] };
  });
}

/** The parts of a gate that its belt does not give. */
export type GateParts = MarkBase & {
  /** The size of the gate above the belt, in the unit of the space. */
  readonly height: number;
  /** The size of the gate along the belt. */
  readonly thickness: number;
  /** The size of the gate across the belt. The default is the width of the belt. */
  readonly width?: number | undefined;
  /** The part of the gate that is closed, from 0 to 1. The default is 1. The rest of the gate is clear. */
  readonly closed?: number | undefined;
};

/**
 * This function gives a gate at the end of a belt: a block across the last point, at a right angle to the last segment.
 * A gate tells that the items of a belt wait for a limit. A belt with fewer than 2 different points gets no gate.
 */
export function beltGate(belt: Pick<BeltMark, "path" | "width">, parts: GateParts): BlockMark | undefined {
  const last = belt.path.at(-1);
  const before = belt.path.findLast((frame) => last !== undefined && (frame.at.x !== last.at.x || frame.at.y !== last.at.y || frame.at.z !== last.at.z));
  if (last === undefined || before === undefined) return undefined;
  const side = cross3(subtractPoints3(last.at, before.at), last.out);
  const length = Math.hypot(side.x, side.y, side.z);
  if (length === 0) return undefined;
  const { height, thickness, width = belt.width, closed = 1, ...base } = parts;
  return {
    type: "block",
    ...base,
    frame: last,
    across: scalePoint3(side, 1 / length),
    width,
    depth: thickness,
    height,
    capacity: 1,
    used: Math.min(Math.max(closed, 0), 1),
    held: 0,
    unit: "",
  };
}

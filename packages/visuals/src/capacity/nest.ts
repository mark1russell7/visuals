import type { MarkBase } from "../marks/mark.ts";
import type { BlockMark } from "./mark.ts";

/** A rectangle on a floor. `x` and `z` are the corner with the smallest values, `w` goes along the x axis and `d` goes along the z axis. */
export interface FloorRect {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

/** A thing with other things in it, for example a computer with its virtual machines. */
export interface NestNode {
  /** The name of the record. Each node of a nest has its own name. */
  readonly record: string;
  /** The size of the node in the unit of its parent, for example its memory. A size that no source gives is `null`: the box then has the smallest share. */
  readonly size: number | null;
  /** The part of the height of the parent that the box has, from 0 to 1. The default is 1. */
  readonly part?: number | undefined;
  readonly children?: readonly NestNode[] | undefined;
}

/** The place of a node with no parent: its rectangle on the floor, its base and its height. */
export interface NestPlace extends FloorRect {
  /** The height of the base. The default is 0. */
  readonly y?: number | undefined;
  readonly h: number;
}

/** The options of a nest. Each distance is a part of a side, so a nest has the same picture at each size. */
export interface NestOptions {
  /** The margin between a box and the boxes in it, as a part of each side of the box, from 0 to 0.4. The default is 0.05. */
  readonly margin?: number | undefined;
  /** The gap between two boxes with one parent, as a part of the shorter side of the parent. The default is 0.04. */
  readonly gap?: number | undefined;
  /** The smallest part of the size of the parent that a box shows. The default is 1/24. */
  readonly leastSize?: number | undefined;
  /** The smallest part of the height of the parent that a box has. The default is 1/6. */
  readonly leastPart?: number | undefined;
  /**
   * A parent with a side below this length shows no proportion: the boxes in it have equal parts of its full room. So a box at each depth keeps a size.
   * It is in the unit of the space. The default is 0.05.
   */
  readonly fine?: number | undefined;
}

/** A box of a nest. `x`, `y` and `z` are the corner with the smallest values. */
export interface NestBox extends FloorRect {
  readonly record: string;
  /** The record of the box around this box. A box with no parent has `undefined`. */
  readonly parent: string | undefined;
  /** The count of the boxes around this box. */
  readonly depth: number;
  readonly y: number;
  readonly h: number;
  readonly children: readonly NestBox[];
}

/** The largest part of the long side of a rectangle that its gaps use. So many parts keep a size. */
const GAPS_MOST = 0.25;

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);

/**
 * This function cuts a rectangle into one part for each weight, along its longer side, with a gap between two parts. It is a slice layout of a tree map.
 * The length of a part is in proportion to its weight over `total`. Parts with a sum below `total` leave a free end.
 */
export function sliceRect(rect: FloorRect, weights: readonly number[], total: number = 0, gap: number = 0): readonly FloorRect[] {
  const alongX = rect.w >= rect.d;
  const long = alongX ? rect.w : rect.d;
  const gaps = Math.max(0, weights.length - 1);
  const step = gaps === 0 ? 0 : Math.min(Math.max(0, gap), (long * GAPS_MOST) / gaps);
  const room = long - step * gaps;
  const sum = Math.max(
    total,
    weights.reduce((all, weight) => all + Math.max(0, weight), 0),
  );
  let start = 0;
  return weights.map((weight) => {
    const length = sum > 0 ? (room * Math.max(0, weight)) / sum : 0;
    const part = alongX ? { x: rect.x + start, z: rect.z, w: length, d: rect.d } : { x: rect.x, z: rect.z + start, w: rect.w, d: length };
    start += length + step;
    return part;
  });
}

/**
 * This function gives the box of a node at a place, with the boxes of its children in it, to each depth.
 *
 * - The length of a box is its part of the size of its parent, and the height is `part` of the height of the parent. So the volume tells the size.
 * - Each box is in its parent with a margin, and two boxes with one parent have a gap between them.
 * - A small part has a smallest size, so no box goes out of the picture.
 */
export function nestBox(node: NestNode, place: NestPlace, options: NestOptions = {}): NestBox {
  const { gap = 0.04, leastSize = 1 / 24, leastPart = 1 / 6, fine = 0.05 } = options;
  const margin = clamp(options.margin ?? 0.05, 0, 0.4);
  const put = (one: NestNode, parent: string | undefined, depth: number, { x, z, w, d }: FloorRect, y: number, h: number): NestBox => {
    const kids = one.children ?? [];
    const inner: FloorRect = { x: x + w * margin, z: z + d * margin, w: w * (1 - 2 * margin), d: d * (1 - 2 * margin) };
    const tall = h * (1 - 2 * margin);
    const equal = Math.min(w, d, h) < fine;
    const known = kids.reduce((sum, kid) => sum + Math.max(0, kid.size ?? 0), 0);
    // With no size at all, each box has the smallest share, and the shares are equal.
    const total = Math.max(one.size ?? 0, known) || 1;
    const weights = kids.map((kid) => (equal ? 1 : Math.max((kid.size ?? 0) / total, leastSize)));
    const parts = sliceRect(inner, weights, equal ? 0 : 1, Math.min(w, d) * gap);
    const children = kids.flatMap((kid, index): NestBox[] => {
      const part = parts[index];
      if (part === undefined) return [];
      return [put(kid, one.record, depth + 1, part, y + h * margin, tall * (equal ? 1 : clamp(kid.part ?? 1, leastPart, 1)))];
    });
    return { record: one.record, parent, depth, x, y, z, w, h, d, children };
  };
  return put(node, undefined, 0, place, place.y ?? 0, place.h);
}

/** This function gives each box of a list of nests, each box before the boxes in it. */
export function flatNest(boxes: readonly NestBox[]): readonly NestBox[] {
  return boxes.flatMap((box) => [box, ...flatNest(box.children)]);
}

/** The parts of a block mark that a box of a nest does not give. */
export type NestMarkParts = Pick<MarkBase, "kind" | "level" | "label"> & Partial<Pick<BlockMark, "capacity" | "used" | "held" | "unit">>;

/**
 * This function gives the block mark of a box, for `createNest` of the entry `./capacity-stage` or for `drawCapacity`.
 * With no amounts, the block is clear glass, so the picture shows the boxes in it.
 */
export function nestMark(box: NestBox, { capacity = 1, used = 0, held = 0, unit = "", ...base }: NestMarkParts): BlockMark {
  return {
    type: "block",
    record: box.record,
    ...base,
    frame: { at: { x: box.x + box.w / 2, y: box.y, z: box.z + box.d / 2 }, out: { x: 0, y: 1, z: 0 } },
    across: { x: 1, y: 0, z: 0 },
    width: box.w,
    depth: box.d,
    height: box.h,
    capacity,
    used,
    held,
    unit,
  };
}

/** The parent of each record of a nest. A record with no parent has no entry, or it has `undefined`. */
export type NestParents = ReadonlyMap<string, string | undefined>;

/** This function gives the parent of each box of a list of nests, for `createNest`. */
export function nestParents(boxes: readonly NestBox[]): NestParents {
  return new Map(flatNest(boxes).map((box) => [box.record, box.parent]));
}

/**
 * This function puts records into the levels of their nest: the records with no parent first, then the records in them.
 * A parent that is not in the list is no parent. A loop of parents has no first record, so its records are at the first level.
 */
export function nestLevels(records: readonly string[], parents: NestParents): readonly (readonly string[])[] {
  const all = new Set(records);
  const levels: string[][] = [];
  for (const record of all) {
    const seen = new Set([record]);
    let depth = 0;
    for (let next = parents.get(record); next !== undefined && all.has(next); next = parents.get(next)) {
      if (seen.has(next)) {
        depth = 0;
        break;
      }
      seen.add(next);
      depth += 1;
    }
    (levels[depth] ??= []).push(record);
  }
  // A record below a loop has the depth 0 too, so no level before the last level is empty.
  return levels;
}

/**
 * This function chooses the deepest box below the pointer. `hits` has the nearest box of each level of a nest, from the outside.
 * The choice goes one box deeper while the next hit is in the chosen box. So a pointer on a box in glass gives that box, and not the glass.
 */
export function deepestNested<P extends { readonly record: string }>(hits: readonly (P | undefined)[], parents: NestParents): P | undefined {
  let chosen: P | undefined;
  for (const hit of hits) {
    if (hit === undefined || (chosen !== undefined && parents.get(hit.record) !== chosen.record)) break;
    chosen = hit;
  }
  return chosen;
}

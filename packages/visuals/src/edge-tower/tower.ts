/** The layout of a run of edges as a tower of windows. It is a set of pure functions: this module has no browser and no three.js. */
import type { GraphKey } from "../charts/graph-model.ts";

/** The largest count of the edges of one tower. */
export const TOWER_LIMIT = 200;

/** The place of the window of one edge. A tower has floors, and each floor is a full circle of windows. */
export interface TowerWindow {
  /** The id of the edge. */
  readonly id: GraphKey;
  /** The floor. The floor 0 is at the top, below the number of the tower. */
  readonly floor: number;
  /** The place of the window on its floor. The window 0 is at the front, and the next window is to its right. */
  readonly column: number;
  /** The two edges of the glass around the tower, in radians. At 0, the glass is at the front. `from` is less than `to`. */
  readonly from: number;
  readonly to: number;
  /** The two heights of the glass. */
  readonly bottom: number;
  readonly top: number;
  /** The place of the glass in the open tower. */
  readonly pane: TowerPane;
}

/** The place of a flat glass in an open tower. The middle of the tower is at `x` 0 and `z` 0, and the glass looks to the front. */
export interface TowerPane {
  readonly x: number;
  readonly z: number;
  readonly width: number;
}

/** A run of edges as a tower. */
export interface EdgeTower {
  readonly radius: number;
  readonly height: number;
  readonly floors: number;
  /** The width of the open tower along the run, and its depth across the run. */
  readonly width: number;
  readonly depth: number;
  /** One window for each edge, in the sequence of the ids. */
  readonly windows: readonly TowerWindow[];
}

/** The part of a cell that its glass fills. The other part is the frame of the tower. */
const GLASS = 0.82;

/** The height of a window divided by its width, in the best tower. */
const SHAPE = 1.15;

/** The largest width of an open glass divided by its height. */
const FLAT = 1.6;

const TURN = 2 * Math.PI;

/** This function compares two ids: the numbers are first, then the texts. The sequence does not depend on the language of the browser. */
export function compareKeys(a: GraphKey, b: GraphKey): number {
  if (typeof a !== typeof b) return typeof a === "number" ? -1 : 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  // A text with digits has the sequence of its numbers, so `edge 9` is before `edge 10`.
  const [left, right] = [String(a).match(/\d+|\D+/g) ?? [], String(b).match(/\d+|\D+/g) ?? []];
  for (let at = 0; at < Math.min(left.length, right.length); at += 1) {
    const [one, two] = [left[at]!, right[at]!];
    const numbers = /^\d/.test(one) && /^\d/.test(two) ? Number(one) - Number(two) : 0;
    if (numbers !== 0) return numbers;
    if (one !== two && !(/^\d/.test(one) && /^\d/.test(two))) return one < two ? -1 : 1;
  }
  return left.length - right.length || (a < b ? -1 : a > b ? 1 : 0);
}

/** This function gives the count of the floors of a tower. A small run has one edge on each floor, so a person sees each window from each side. */
function floorsOf(count: number, radius: number, height: number): number {
  const best = Math.round(Math.sqrt((height * count) / (SHAPE * TURN * radius)));
  return Math.min(count, Math.max(best, Math.min(count, 3)));
}

/**
 * This function gives the tower of a run of edges, from the ids of the edges.
 *
 * - Each edge has one window. Two windows do not overlap, and each window is in the tower. This is true for the closed tower and for the open tower.
 * - The windows have the sequence of the ids, so the sequence of the input does not change the tower.
 * - The floors have the same count of windows, or a count with a difference of one.
 *
 * The function throws a `RangeError` for no edge, for more than `TOWER_LIMIT` edges and for an id that comes two times.
 */
export function towerOf(ids: readonly GraphKey[]): EdgeTower {
  const count = ids.length;
  if (count < 1 || count > TOWER_LIMIT) throw new RangeError(`A tower has from 1 to ${String(TOWER_LIMIT)} edges, and the run has ${String(count)}.`);
  const sorted = [...ids].sort(compareKeys);
  const twice = sorted.find((id, at) => at > 0 && compareKeys(sorted[at - 1]!, id) === 0);
  if (twice !== undefined) throw new RangeError(`The run has the edge ${String(twice)} two times.`);

  const radius = 15 + Math.sqrt(count);
  const height = 56 + 6 * Math.sqrt(count);
  const floors = floorsOf(count, radius, height);
  const storey = height / floors;
  const low = Math.floor(count / floors);
  /** The count of the floors at the bottom with one more window. */
  const more = count - low * floors;
  const columns = low + (more > 0 ? 1 : 0);
  const tall = storey * GLASS;
  const width = Math.min(4 * radius, (columns * tall * FLAT) / GLASS);
  const depth = columns === 1 ? 0 : 2 * radius;

  const windows: TowerWindow[] = [];
  for (let floor = 0; floor < floors; floor += 1) {
    const places = low + (floor >= floors - more ? 1 : 0);
    const cell = TURN / places;
    // Two windows on one floor have their frame at the front, so a person sees both of them.
    const start = places === 2 ? 0 : -cell / 2;
    const middle = height - (floor + 0.5) * storey;
    for (let column = 0; column < places; column += 1) {
      const from = start + column * cell + ((1 - GLASS) / 2) * Math.min(cell, storey / radius);
      const to = start + (column + 1) * cell - ((1 - GLASS) / 2) * Math.min(cell, storey / radius);
      const slot = column - (places - 1) / 2;
      windows.push({
        id: sorted[windows.length]!,
        floor,
        column,
        from,
        to,
        bottom: middle - tall / 2,
        top: middle + tall / 2,
        pane: { x: (slot * width) / places, z: places === 1 ? 0 : (slot * depth) / (places - 1), width: Math.min((width / places) * GLASS, tall * FLAT) },
      });
    }
  }
  return { radius, height, floors, width, depth, windows };
}

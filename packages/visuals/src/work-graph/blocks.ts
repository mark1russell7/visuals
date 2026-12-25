/** The records of a work graph: each task as a block on a floor, with a height for the tasks that wait for it. This module has no layout and no three.js. */
import type { Point3 } from "@mark1russell7/layout-contract";
import type { GraphKey } from "../charts/graph-model.ts";

/** The sizes of a work graph, in the units of the scene. A box of the layout has the same units. */
export const WORK_SIZE: { readonly low: number; readonly high: number; readonly route: number; readonly arrow: number } = {
  /** The height of a block that no task waits for. */
  low: 8,
  /** The height of the block with the largest count of tasks that wait for it. */
  high: 150,
  /** The width of a route on the floor. */
  route: 3,
  /** The length and the width of the arrow at the end of a route. */
  arrow: 12,
};

/** A point of the floor. The x axis goes to the right, and the z axis goes to the front. */
export interface FloorPoint {
  readonly x: number;
  readonly z: number;
}

/** A task of a work graph with its place. */
export interface WorkBlock {
  /** The index of the row of the task in the data. */
  readonly index: number;
  readonly id: GraphKey;
  readonly label: string;
  /** The word of the state of the task, or an empty text. */
  readonly state: string;
  /** The box of the block on the floor: its back left corner, its width and its depth. */
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly h: number;
  /** The count of the links that come to the task: the tasks that it needs. */
  readonly needs: number;
  /** The indexes of the tasks that wait for this task, directly or through a different task. */
  readonly waiting: readonly number[];
}

/** A link of a work graph on the floor, from a task to a task that waits for it. */
export interface WorkRoute {
  /** The index of the row of the link in the data. */
  readonly index: number;
  readonly source: number;
  readonly target: number;
  readonly points: readonly FloorPoint[];
}

/** A work graph with its places. `blocks[i]` is the row `i` of the tasks. */
export interface WorkGraph {
  readonly width: number;
  readonly depth: number;
  readonly blocks: readonly WorkBlock[];
  readonly routes: readonly WorkRoute[];
}

const count = (amount: number, one: string, many: string): string => `${amount.toLocaleString("en-US")} ${amount === 1 ? one : many}`;

/** This function gives the facts of a task as text: its state, the tasks that wait for it and the tasks that it needs. */
export function blockText({ state, waiting, needs }: Pick<WorkBlock, "state" | "waiting" | "needs">): string {
  const waits = waiting.length === 0 ? "no task waits for it" : waiting.length === 1 ? "1 task waits for it" : `${waiting.length.toLocaleString("en-US")} tasks wait for it`;
  return `${state === "" ? "" : `${state}, `}${waits}, and it needs ${needs === 0 ? "no task" : count(needs, "task", "tasks")}`;
}

/** This function gives the blocks with the largest count of waiting tasks first. Two blocks with one count keep the sequence of the data. */
const byWaits = (blocks: readonly WorkBlock[]): readonly WorkBlock[] => [...blocks].sort((a, b) => b.waiting.length - a.waiting.length);

/** This function gives a work graph as text: its counts, and one line for each task. The task that the most tasks wait for is first. */
export function workText({ blocks, routes }: WorkGraph): string {
  return [`${count(blocks.length, "task", "tasks")} and ${count(routes.length, "link", "links")}.`, ...byWaits(blocks).map((block) => `${block.label}: ${blockText(block)}.`)].join("\n");
}

/** The table of a work graph: the names of its columns, and one row of texts for each task. */
export interface WorkTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** This function gives the table of a work graph: one row for each task, in the sequence of `workText`. */
export const workTable = ({ blocks }: WorkGraph): WorkTable => ({
  head: ["Task", "State", "Tasks that wait for it", "Tasks that it needs"],
  rows: byWaits(blocks).map(({ label, state, waiting, needs }) => [label, state, String(waiting.length), String(needs)]),
});

/** This function gives the corners of each block and the ends of the floor. A view that fits them shows the whole graph. */
export function workCorners({ width, depth, blocks }: WorkGraph): readonly Point3[] {
  if (blocks.length === 0) return [];
  const floor = [0, width].flatMap((x) => [0, depth].map((z): Point3 => ({ x, y: 0, z })));
  return [...floor, ...blocks.flatMap(({ x, z, w, d, h }) => [x, x + w].flatMap((at) => [z, z + d].map((to): Point3 => ({ x: at, y: h, z: to }))))];
}

/**
 * This function gives a route as shapes on the floor: one rectangle for each part of the route, and one triangle for its arrow.
 * The stage and the still draw the same shapes. Two points at one place give no shape.
 */
export function routeShapes(points: readonly FloorPoint[]): readonly (readonly FloorPoint[])[] {
  const parts = points.slice(1).flatMap((to, at) => {
    const from = points[at]!;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    return length === 0 ? [] : [{ from, to, length, ux: (to.x - from.x) / length, uz: (to.z - from.z) / length }];
  });
  const half = WORK_SIZE.route / 2;
  return parts.flatMap(({ from, to, length, ux, uz }, at): readonly (readonly FloorPoint[])[] => {
    const last = at === parts.length - 1;
    const arrow = last ? Math.min(WORK_SIZE.arrow, length) : 0;
    /** This function gives the point at a distance along the part, and at a distance to its side. */
    const point = (along: number, side: number): FloorPoint => ({ x: from.x + ux * along - uz * side, z: from.z + uz * along + ux * side });
    // Each rectangle goes past its corner by half of its width, so a corner has no gap.
    const [start, end] = [at === 0 ? 0 : -half, last ? length - arrow : length + half];
    const band = end > start ? [[point(start, -half), point(end, -half), point(end, half), point(start, half)]] : [];
    return last ? [...band, [point(length - arrow, -arrow / 2), to, point(length - arrow, arrow / 2)]] : band;
  });
}

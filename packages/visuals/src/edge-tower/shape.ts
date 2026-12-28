/** The places of the glass and of the lines of a tower between its two states: closed at 0 and open at 1. The stage and the still use the same places. */
import type { Point3 } from "@mark1russell7/layout-contract";
import type { PlacedPlace, PlacedRun, TowerScene } from "./runs.ts";
import type { TowerWindow } from "./tower.ts";

/** The thickness of the run on the floor, of one open edge, and of the roof and the foundation of a tower. */
export const TOWER_SIZE: { readonly run: number; readonly line: number; readonly roof: number; readonly base: number; readonly number: number } = {
  run: 5,
  line: 0.7,
  roof: 2,
  base: 2,
  /** The distance from the roof to the number. */
  number: 13,
};

/** The largest angle of one flat part of a glass, in radians. A wide glass has more parts, so it is round. */
const PART = Math.PI / 15;

const mix = (a: number, b: number, part: number): number => a + (b - a) * part;

/** This function gives the count of the flat parts of a glass. */
export const partsOf = ({ from, to }: TowerWindow): number => Math.max(1, Math.ceil((to - from) / PART));

/**
 * This function gives a point of the glass of a window. `along` goes from the left edge at 0 to the right edge at 1. `up` goes from the bottom at 0 to the top at 1.
 * `open` is the state of the tower, and `lift` moves the glass out of the tower.
 */
export function glassPoint(run: Pick<PlacedRun, "x" | "z" | "tower">, { from, to, bottom, top, pane }: TowerWindow, along: number, up: number, open: number, lift = 0): Point3 {
  const angle = mix(from, to, along);
  const reach = run.tower.radius + lift;
  return {
    x: run.x + mix(Math.sin(angle) * reach, pane.x + (along - 0.5) * pane.width, open),
    y: mix(bottom, top, up),
    z: run.z + mix(Math.cos(angle) * reach, pane.z + lift, open),
  };
}

/** This function gives the points of a path, each with its part of the length from 0 to 1. */
function measured(path: readonly Point3[]): readonly { readonly point: Point3; readonly part: number }[] {
  let length = 0;
  const reached = path.map((point, at) => {
    const last = path[at - 1];
    if (last !== undefined) length += Math.hypot(point.x - last.x, point.z - last.z);
    return length;
  });
  return path.map((point, at) => ({ point, part: length === 0 ? 0 : reached[at]! / length }));
}

/** This function gives the line of one open edge. The line goes from the block of the first place through its glass to the block of the second place. */
export function edgeLine(run: PlacedRun, places: readonly PlacedPlace[], window: TowerWindow, open: number): readonly Point3[] {
  const [from, to] = [places[run.from]!, places[run.to]!];
  const { tower } = run;
  const height = (window.bottom + window.top) / 2;
  const lane = tower.depth === 0 ? 0 : window.pane.z / tower.depth;
  /** This function moves a point of a path on the floor to the line of the edge. At the part 1, the line is at the glass. */
  const line = ({ point, part }: { readonly point: Point3; readonly part: number }, place: PlacedPlace, end: Point3 | undefined): Point3 => ({
    x: point.x,
    y: mix(TOWER_SIZE.run / 2, mix(place.height * (0.15 + (0.7 * height) / tower.height), height, part), open),
    z: point.z + mix(0, mix(lane * place.depth * 0.8, run.z + window.pane.z - (end?.z ?? run.z), part), open),
  });
  const before = measured(run.before).map((step) => line(step, from, run.before.at(-1)));
  const after = measured([...run.after].reverse()).map((step) => line(step, to, run.after[0]));
  return [...before, ...after.reverse()];
}

/** This function gives the line of a closed run on the floor. The tower hides the middle of it. */
export const runLine = (run: PlacedRun): readonly Point3[] => [...run.before, ...run.after].map(({ x, z }) => ({ x, y: TOWER_SIZE.run / 2, z }));

/** This function gives the point of the number of a run, above the roof of its tower. */
export const numberPoint = ({ x, z, tower }: PlacedRun): Point3 => ({ x, y: tower.height + TOWER_SIZE.number, z });

/** This function gives the corners of a run: the closed tower with its number, and the open tower. */
export function runCorners(run: PlacedRun): readonly Point3[] {
  const [wide, deep] = [Math.max(run.tower.width / 2, run.tower.radius), Math.max(run.tower.depth / 2, run.tower.radius)];
  return [0, numberPoint(run).y].flatMap((y) => [-wide, wide].flatMap((x) => [-deep, deep].map((z) => ({ x: run.x + x, y, z: run.z + z }))));
}

/** This function gives the corners of each block and of each run. A view that fits them shows the whole picture, also with each tower open. */
export const towerCorners = ({ places, runs }: TowerScene): readonly Point3[] => [
  ...places.flatMap(({ x, z, width, depth, height }) => [0, height].flatMap((y) => [-0.5, 0.5].flatMap((u) => [-0.5, 0.5].map((v) => ({ x: x + u * width, y, z: z + v * depth }))))),
  ...runs.flatMap(runCorners),
];

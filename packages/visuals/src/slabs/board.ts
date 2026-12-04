import { rectInRegion, regionHitsRect, type Point3 } from "@mark1russell7/layout-contract";
import { fitView, type StageView } from "../extent.ts";
import type { ViewAngles } from "../view.ts";

/**
 * A box of a nested layout: its id, its depth in the tree, its corner and its size on the ground.
 * The y of the layout is the z of the scene. The z axis points to the south, and the y axis points up.
 */
export interface SlabBox {
  readonly id: string;
  readonly depth: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * A board of slabs: the boxes of a nested layout, and the items of the stack on each box.
 * The key of `stacks` is the id of a box. A key that is not a box of the board gives no stack.
 */
export interface SlabBoard<B extends SlabBox = SlabBox, I = unknown> {
  readonly bounds: { readonly width: number; readonly height: number };
  readonly boxes: readonly B[];
  readonly stacks: Readonly<Record<string, readonly I[]>>;
}

/** The place and the size of the footprint of a stack: the offset from the east edge and the north edge of its box. */
export interface StackPlace {
  readonly dx: number;
  readonly dz: number;
  readonly w: number;
  readonly d: number;
}

/** The sizes of a board in the units of its layout. */
export interface SlabMetrics {
  /** The height of one slab. */
  readonly level: number;
  /** The height of one item of a stack. */
  readonly step: number;
  /** The space between two cubes of a stack in a live view. */
  readonly gap: number;
  /** The place of each stack on its box. */
  readonly stack: StackPlace;
}

/**
 * The sizes for a layout that holds the children of a box 24 units in from its top-left corner.
 * The stack then stands in the free band at the north edge.
 */
export const SLAB_METRICS: SlabMetrics = { level: 10, step: 20, gap: 3, stack: { dx: 8, dz: 3, w: 36, d: 18 } };

/** The footprint of a stack on the ground: x and z of its corner, its width `w` and its depth `d`. */
export interface Footprint {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

/** This function gives the footprint of the stack of `box`, at the east end of the band at its north edge. */
export function stackFootprint(box: SlabBox, metrics: SlabMetrics = SLAB_METRICS): Footprint {
  const { dx, dz, w, d } = metrics.stack;
  return { x: box.x + box.w - dx - w, z: box.y + dz, w, d };
}

/**
 * This function gives the height where each stack starts: the top of the deepest slab. So the tops of all stacks compare.
 * A board with no box gives 0.
 */
export function stackBase(board: SlabBoard, metrics: SlabMetrics = SLAB_METRICS): number {
  let levels = 0;
  for (const box of board.boxes) levels = Math.max(levels, box.depth + 1);
  return levels * metrics.level;
}

/** A stack on a box of a board, with its footprint and its heights. */
export interface PlacedStack<B extends SlabBox = SlabBox, I = unknown> {
  readonly box: B;
  readonly items: readonly I[];
  readonly footprint: Footprint;
  /** The top of the slab of the box: the bottom of the plinth. */
  readonly from: number;
  /** The base of all stacks: the top of the plinth. */
  readonly base: number;
  /** The top of the stack. */
  readonly top: number;
}

/**
 * This function gives each stack of `board` that has a box, in the order of the keys of `stacks`.
 * A stack whose box is not the deepest stands on a plinth from `from` to `base`.
 */
export function placedStacks<B extends SlabBox, I>(board: SlabBoard<B, I>, metrics: SlabMetrics = SLAB_METRICS): PlacedStack<B, I>[] {
  const byId = new Map(board.boxes.map((box) => [box.id, box]));
  const base = stackBase(board, metrics);
  const out: PlacedStack<B, I>[] = [];
  for (const [spot, items] of Object.entries(board.stacks)) {
    const box = byId.get(spot);
    if (box === undefined) continue;
    const from = (box.depth + 1) * metrics.level;
    out.push({ box, items, footprint: stackFootprint(box, metrics), from, base, top: base + items.length * metrics.step });
  }
  return out;
}

/** A stack that cuts into a child box: the spot of the stack, its count of items and the id of the child box. */
export interface StackOverlap {
  readonly spot: string;
  readonly count: number;
  /** The id of the child box, or `missing` for a stack whose spot is not a box of the board. */
  readonly child: string;
}

/**
 * This function is the probe of the class "a mark on a box cuts into a child box". It gives each stack whose footprint
 * overlaps a deeper box inside its own box. An empty list passes. The work grows with the stacks times the boxes.
 */
export function stackOverlaps(board: SlabBoard, metrics: SlabMetrics = SLAB_METRICS): StackOverlap[] {
  const byId = new Map(board.boxes.map((box) => [box.id, box]));
  const out: StackOverlap[] = [];
  for (const [spot, items] of Object.entries(board.stacks)) {
    const box = byId.get(spot);
    if (box === undefined) {
      out.push({ spot, count: items.length, child: "missing" });
      continue;
    }
    const f = stackFootprint(box, metrics);
    const band = { kind: "rect", x: f.x, y: f.z, w: f.w, h: f.d } as const;
    for (const other of board.boxes) {
      if (other === box || other.depth <= box.depth) continue;
      if (holds(box, other) && regionHitsRect(band, other)) out.push({ spot, count: items.length, child: other.id });
    }
  }
  return out;
}

/**
 * This function gives the spots of the stacks in the order of a walk with the keys. The tallest stack is first. A tie
 * goes by the label of the box. The default label is the id. A spot that is not a box of the board is not in the order.
 */
export function stackOrder<B extends SlabBox>(board: SlabBoard<B>, labelOf: (box: B) => string = (box) => box.id): string[] {
  const labels = new Map(board.boxes.map((box) => [box.id, labelOf(box)]));
  return Object.entries(board.stacks)
    .filter(([spot]) => labels.has(spot))
    .sort(([a, x], [b, y]) => y.length - x.length || compare(labels.get(a) ?? "", labels.get(b) ?? "") || compare(a, b))
    .map(([spot]) => spot);
}

/**
 * This function gives the items of the box `box`. These are the items of its own stack and of each stack on a box that
 * it holds, in the order of `stackOrder`. The root box gives each item of the board.
 */
export function itemsUnder<B extends SlabBox, I>(board: SlabBoard<B, I>, box: B, labelOf: (box: B) => string = (b) => b.id): I[] {
  const byId = new Map(board.boxes.map((b) => [b.id, b]));
  return stackOrder(board, labelOf).flatMap((spot) => {
    const other = byId.get(spot);
    return other !== undefined && other.depth >= box.depth && holds(box, other) ? (board.stacks[spot] ?? []) : [];
  });
}

/** This function tells if the box `outer` holds the box `inner` on the ground. A box holds itself. */
function holds(outer: SlabBox, inner: SlabBox): boolean {
  return rectInRegion({ kind: "rect", x: outer.x, y: outer.y, w: outer.w, h: outer.h }, inner);
}

/** This function compares two texts by their code units, so the order is the same in each locale. */
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** This function adds the 8 corners of a solid of the scene to `out`. */
function addSolid(out: Point3[], x: number, z: number, w: number, d: number, y0: number, y1: number): void {
  for (const px of [x, x + w]) for (const py of [y0, y1]) for (const pz of [z, z + d]) out.push({ x: px, y: py, z: pz });
}

/**
 * This function gives the corners of each solid that a view draws: each slab, and each stack with its plinth.
 * A view that fits these corners has no empty space above the board.
 */
export function drawnCorners(board: SlabBoard, metrics: SlabMetrics = SLAB_METRICS): Point3[] {
  const out: Point3[] = [];
  for (const box of board.boxes) addSolid(out, box.x, box.y, box.w, box.h, box.depth * metrics.level, (box.depth + 1) * metrics.level);
  for (const s of placedStacks(board, metrics)) addSolid(out, s.footprint.x, s.footprint.z, s.footprint.w, s.footprint.d, s.from, s.top);
  return out;
}

const DEG = Math.PI / 180;

/**
 * The cameras of a board. The live views and the stills use the same angles.
 * - `wide` is for a wide screen: 22 degrees around the up axis and 55 degrees from it.
 * - `tall` is for a tall screen: the long side of a wide board goes down the screen.
 * - `flat` looks down from above.
 */
export const SLAB_ANGLES: { readonly wide: ViewAngles; readonly tall: ViewAngles; readonly flat: ViewAngles } = {
  wide: { polar: 55 * DEG, azimuth: 22 * DEG },
  tall: { polar: 28 * DEG, azimuth: 90 * DEG },
  flat: { polar: 0.001, azimuth: 0 },
};

/** The margin of the views of a board: a small margin, because the corners are the corners of the drawn solids. */
export const SLAB_MARGIN = 1.02;

/**
 * This function gives the two views of a board for a stage: `tilt` and `flat`. On a tall screen, `tilt` turns the board
 * upright, so its long side goes down the screen.
 */
export function slabViews(tall: boolean, margin: number = SLAB_MARGIN): { readonly tilt: StageView; readonly flat: StageView } {
  return { tilt: fitView(tall ? SLAB_ANGLES.tall : SLAB_ANGLES.wide, margin), flat: fitView(SLAB_ANGLES.flat, margin) };
}

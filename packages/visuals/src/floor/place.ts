import type { Point, Point3, Rect } from "@mark1russell7/layout-contract";
import { leaderLine, placeLeader, type LeaderSide } from "../labels/leader.ts";

// The places of the panels on the floor of a stage. The floor is a plane with one height: its two axes are the axes x and z of the stage.
// A rectangle of the floor has `x` and `w` along the axis x, and `y` and `h` along the axis z. Thus the front of the stage is the bottom of a rectangle.

/** The default distance between a panel and its mark, and between two panels, in the unit of the stage. */
export const FLOOR_GAP = 0.6;

/** The sides of a mark that a panel can be on, in the sequence of the tries. The side `above` is behind the mark, so it is not in the list. */
export const FLOOR_SIDES: readonly LeaderSide[] = ["below", "right", "left"];

/** The options of `placeFloorPanel`. Each length is in the unit of the stage. */
export interface FloorPlaceOptions {
  /** The rectangles of the open panels. The new panel covers none of them. */
  readonly panels?: readonly Rect[] | undefined;
  /** The rectangles of the other marks. The new panel covers none of them if it has a different place in its reach. */
  readonly avoid?: readonly Rect[] | undefined;
  /** The distance between the panel and each other rectangle. The default is `FLOOR_GAP`. */
  readonly gap?: number | undefined;
  /** The longest leader line. The default is the length of the longer side of the panel. */
  readonly reach?: number | undefined;
  /** The sides of the mark that the panel can be on. The default is `FLOOR_SIDES`. */
  readonly sides?: readonly LeaderSide[] | undefined;
}

/** The place of a panel on the floor: its side of the mark, its rectangle, and the leader line from its mark. */
export interface FloorPlace {
  readonly side: LeaderSide;
  readonly box: Rect;
  readonly line: readonly [Point, Point];
}

/** The number of steps along the shorter side of a panel. A smaller step finds more places and takes more time. */
const STEPS = 4;

/** The error of a binary number that two rectangles with a common edge can have, as a part of the gap. */
const NEAR = 1e-9;

/** This function gives the rectangle of the floor that is below points of the stage, or `undefined` for no points. */
export function floorRect(corners: readonly Point3[]): Rect | undefined {
  let left = Infinity;
  let right = -Infinity;
  let back = Infinity;
  let front = -Infinity;
  for (const corner of corners) {
    left = Math.min(left, corner.x);
    right = Math.max(right, corner.x);
    back = Math.min(back, corner.z);
    front = Math.max(front, corner.z);
  }
  const rect = { x: left, y: back, w: right - left, h: front - back };
  return Number.isFinite(rect.w) && Number.isFinite(rect.h) ? rect : undefined;
}

/** This function tells if the distance between two rectangles is less than a gap, along each of the two axes. */
function near(a: Rect, b: Rect, gap: number): boolean {
  const least = gap - Math.max(gap, 1) * NEAR;
  return a.x < b.x + b.w + least && b.x < a.x + a.w + least && a.y < b.y + b.h + least && b.y < a.y + a.h + least;
}

/**
 * This function tells if a panel can have a rectangle of the floor: it keeps the gap to its mark and to each open panel.
 * An open panel keeps its place with this test when its text becomes longer.
 */
export function isFloorFree(box: Rect, mark: Rect, panels: readonly Rect[], gap: number = FLOOR_GAP): boolean {
  return !near(box, mark, gap) && panels.every((panel) => !near(box, panel, gap));
}

/**
 * This function tells which side of its mark a panel is on. A panel at a corner of its mark is on two sides.
 * It then keeps the side `last`. With no `last`, the side that comes first in `FLOOR_SIDES` is the result.
 */
export function floorSide(mark: Rect, box: Rect, last?: LeaderSide): LeaderSide {
  const least = -Math.max(Math.abs(mark.x) + mark.w, Math.abs(mark.y) + mark.h, 1) * NEAR;
  const space: Readonly<Record<LeaderSide, number>> = {
    below: box.y - mark.y - mark.h,
    right: box.x - mark.x - mark.w,
    left: mark.x - box.x - box.w,
    above: mark.y - box.y - box.h,
  };
  const sides: readonly LeaderSide[] = [...(last === undefined ? [] : [last]), ...FLOOR_SIDES, "above"];
  return sides.find((side) => space[side] >= least) ?? last ?? "below";
}

/** This function gives the rectangle that is on a side of a mark and farther out than each open panel. */
function beyond(side: LeaderSide, mark: Rect, size: { readonly width: number; readonly height: number }, panels: readonly Rect[], gap: number): Rect {
  const all = [mark, ...panels];
  const middle = { x: mark.x + mark.w / 2 - size.width / 2, y: mark.y + mark.h / 2 - size.height / 2, w: size.width, h: size.height };
  if (side === "right") return { ...middle, x: Math.max(...all.map((one) => one.x + one.w)) + gap };
  if (side === "left") return { ...middle, x: Math.min(...all.map((one) => one.x)) - gap - size.width };
  if (side === "above") return { ...middle, y: Math.min(...all.map((one) => one.y)) - gap - size.height };
  return { ...middle, y: Math.max(...all.map((one) => one.y + one.h)) + gap };
}

/**
 * This function gives a panel its place on the floor, next to its mark. The same input always gives the same place.
 *
 * - The panel does not cover its mark or an open panel at any time.
 * - The nearest place that also covers no other mark comes first. With no such place, the panel can cover a different mark.
 * - A panel with no place in its reach goes in front of its mark and of each open panel. Thus a panel always has a place.
 *   When `sides` does not have the side `below`, that panel goes to the first side of `sides`, farther out than each open panel.
 * - The panel is in front of its mark or next to it, and not behind it.
 */
export function placeFloorPanel(mark: Rect, size: { readonly width: number; readonly height: number }, options: FloorPlaceOptions = {}): FloorPlace {
  const { panels = [], avoid = [] } = options;
  const gap = Math.max(0, options.gap ?? FLOOR_GAP);
  const reach = Math.max(gap, options.reach ?? Math.max(size.width, size.height));
  const sides = options.sides ?? FLOOR_SIDES;
  const places = { gap, reach, step: Math.min(size.width, size.height) / STEPS, sides, tries: Infinity };
  // A rectangle that holds the mark, for example the computer of a lease, is the ground of the mark. The panel cannot keep off it and stay near.
  const others = avoid.filter((other) => !near(other, mark, 0));
  const free = (box: Rect): boolean => isFloorFree(box, mark, panels, gap);
  const place =
    placeLeader(mark, size, ({ box }) => free(box) && others.every((other) => !near(box, other, 0)), places) ??
    placeLeader(mark, size, ({ box }) => free(box), places);
  if (place !== undefined) return place;
  const side = sides.includes("below") ? "below" : (sides[0] ?? "below");
  const box = beyond(side, mark, size, panels, gap);
  return { side, box, line: leaderLine(mark, box) };
}

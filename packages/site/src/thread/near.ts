import { sampleCurve, segmentBoxDistance } from "@mark1russell7/highways";
import { pathBounds, topBoxes, type LayoutBox, type PictureRoute, type Rect } from "@mark1russell7/layout-contract";

/** The distance at which a line is near a box, in units of the picture. It is twice the margin of the routers. */
export const NEAR_LINE = 10;

/** The largest distance between a curve and the points that `nearLines` reads. */
const CURVE_STEP = 1;

/** This function gives the rectangle of each card: each placed box with no box around it. */
function cardsOf(boxes: readonly LayoutBox[]): Map<string, Rect> {
  return new Map(boxes.flatMap(({ id, parent, x, y, w, h }) => (parent === undefined && x !== undefined && y !== undefined ? [[id, { x, y, w: w ?? 0, h: h ?? 0 }] as const] : [])));
}

/** This function tells if a line goes near one of some rectangles. */
function isNear(route: PictureRoute, rects: readonly Rect[]): boolean {
  const bounds = pathBounds(route.path);
  if (bounds === undefined) return false;
  const close = rects.filter((rect) => rect.x - NEAR_LINE <= bounds.x + bounds.w && bounds.x <= rect.x + rect.w + NEAR_LINE && rect.y - NEAR_LINE <= bounds.y + bounds.h && bounds.y <= rect.y + rect.h + NEAR_LINE);
  if (close.length === 0) return false;
  const points = sampleCurve(route.path, CURVE_STEP);
  return close.some((rect) => points.some((point, at) => segmentBoxDistance(points[Math.max(0, at - 1)] ?? point, point, rect) <= NEAR_LINE));
}

/**
 * This function gives the ids of the lines that need a new route after some cards moved, or after some cards came. `before` and `after` have the boxes of the router.
 *
 * - A line with an end in a card that moved needs one.
 * - A line that goes near the old place or near the new place of such a card needs one.
 * - With `bundle`, the lines to one target share their ways. When one of them needs a new route, each of them gets one, so the trunk stays whole.
 *
 * Each other line keeps its route, although a shorter way through a free place can exist.
 */
export function nearLines(routes: readonly PictureRoute[], before: readonly LayoutBox[], after: readonly LayoutBox[], bundle: boolean): Set<string> {
  const was = cardsOf(before);
  const moved = new Set<string>();
  const rects: Rect[] = [];
  for (const [id, rect] of cardsOf(after)) {
    const old = was.get(id);
    if (old !== undefined && old.x === rect.x && old.y === rect.y && old.w === rect.w && old.h === rect.h) continue;
    moved.add(id);
    rects.push(rect);
    if (old !== undefined) rects.push(old);
  }
  const out = new Set<string>();
  if (moved.size === 0) return out;
  const tops = topBoxes(after);
  const cardOf = (id: string): string => tops.get(id) ?? id;
  const trunks = new Set<string>();
  for (const route of routes) {
    if (!moved.has(cardOf(route.source)) && !moved.has(cardOf(route.target)) && !isNear(route, rects)) continue;
    out.add(route.id);
    trunks.add(cardOf(route.target));
  }
  if (bundle) for (const route of routes) if (trunks.has(cardOf(route.target))) out.add(route.id);
  return out;
}

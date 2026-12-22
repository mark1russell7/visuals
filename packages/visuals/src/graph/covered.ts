import { overlapOf, type Rect } from "@mark1russell7/layout-contract";

/** The parts of a view that the controls of a page cover, and the space that a text keeps from them. */
export interface CoveredSpace {
  /** The rectangles that the page covers. */
  readonly covered: readonly Rect[];
  /** The view. A text that moves stays in it. */
  readonly view: Rect;
  /** The box of the text. A text that a control covers fully moves only to a place in its box. */
  readonly box?: Rect | undefined;
  /** The distance that stays between the text and each covered part, and between the text and each edge of the view. */
  readonly pad: number;
}

/** The distance that is no distance: a place that touches a covered part has the error of a sum of numbers. */
const NONE = 1e-6;

/** This function tells if a rectangle is nearer than `pad` to a covered part. */
export function touchesCovered(rect: Rect, covered: readonly Rect[], pad: number): boolean {
  return covered.some((part) => rect.x < part.x + part.w + pad - NONE && rect.x + rect.w > part.x - pad + NONE && rect.y < part.y + part.h + pad - NONE && rect.y + rect.h > part.y - pad + NONE);
}

/** This function gives the start of a span in an area on one axis. A span that is longer than the area keeps its start. */
function startIn(start: number, length: number, from: number, to: number): number {
  return length > to - from ? start : Math.min(Math.max(start, from), to - length);
}

/** This function tells if a rectangle holds all of a different rectangle. */
function holds(outer: Rect, rect: Rect): boolean {
  return rect.x >= outer.x - NONE && rect.y >= outer.y - NONE && rect.x + rect.w <= outer.x + outer.w + NONE && rect.y + rect.h <= outer.y + outer.h + NONE;
}

/**
 * This function gives the place of a text that keeps a height, when the page covers parts of the view. A text with no place gives `undefined`.
 * A place between two controls is as good as a place in the middle of the view.
 *
 * - A text out of the view keeps its place.
 * - A text that an edge of the view cuts moves into the view.
 * - A text that no covered part touches stays.
 * - A text that a covered part cuts moves the smallest distance to a clear place. It stays on a part of its first place.
 * - A text below a covered part moves only to a clear place in its box.
 */
export function placeBetween(rect: Rect, { covered, view, box, pad }: CoveredSpace): Rect | undefined {
  const seen = overlapOf(rect, view);
  const outside = !(seen.x > 0 && seen.y > 0);
  if (outside && box === undefined) return rect;
  const left = view.x + pad;
  const top = view.y + pad;
  const right = view.x + view.w - pad;
  const bottom = view.y + view.h - pad;
  const first: Rect = { ...rect, x: startIn(rect.x, rect.w, left, right), y: startIn(rect.y, rect.h, top, bottom) };
  if (!outside && !touchesCovered(first, covered, pad)) return first;
  /** This value is true for a text that a person sees a part of. It can leave its box, but not all of its first place. */
  const cut = !outside && !covered.some((part) => holds(part, first));
  // A text that is longer than the view has its first place as the limit on that axis.
  const x0 = Math.min(left, first.x);
  const y0 = Math.min(top, first.y);
  const limits: Rect = { x: x0, y: y0, w: Math.max(right, first.x + first.w) - x0, h: Math.max(bottom, first.y + first.h) - y0 };
  const may = (at: Rect): boolean => {
    if (!holds(limits, at)) return false;
    if (cut) {
      const overlap = overlapOf(at, first);
      if (overlap.x > 0 && overlap.y > 0) return true;
    }
    return box !== undefined && holds(box, at);
  };
  // The nearest clear place touches a covered part, the view or the box on each axis on which the text moves.
  const xs = [first.x, ...covered.flatMap((part) => [part.x - pad - rect.w, part.x + part.w + pad])];
  const ys = [first.y, ...covered.flatMap((part) => [part.y - pad - rect.h, part.y + part.h + pad])];
  if (box !== undefined) {
    xs.push(startIn(first.x, rect.w, Math.max(box.x, left), Math.min(box.x + box.w, right)));
    ys.push(startIn(first.y, rect.h, Math.max(box.y, top), Math.min(box.y + box.h, bottom)));
  }
  let best: Rect | undefined;
  let least = Number.POSITIVE_INFINITY;
  for (const x of xs) {
    for (const y of ys) {
      const far = Math.hypot(x - first.x, y - first.y);
      if (far >= least) continue;
      const at = { ...rect, x, y };
      if (!may(at) || touchesCovered(at, covered, pad)) continue;
      best = at;
      least = far;
    }
  }
  return best ?? (outside ? rect : undefined);
}

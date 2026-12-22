// The parts of the thread view that a page and the view cover, as a list of rectangles for the names of a far view.
// This module has no DOM code. The mount gives the rectangles of its elements, and the tests give plain objects.
import type { Insets } from "@mark1russell7/visuals/graph";
import type { Rect } from "@mark1russell7/layout-contract";

/** The parts of the view that a page covers: the distance from each edge, and the exact rectangles of the controls of the page. */
export interface ThreadCovered extends Partial<Insets> {
  /**
   * The rectangles of the controls of the page, in CSS pixels from the top left corner of the view.
   * The camera uses the distances from the edges. A name of a far view uses the rectangles: it shows between two controls.
   * Without this list, the page covers each full side of the view up to its distance.
   */
  readonly rects?: readonly Rect[] | undefined;
}

/** This function gives the strips that the distances from the edges cover, in a view of a size. */
function strips(size: { readonly width: number; readonly height: number }, insets: Partial<Insets>): Rect[] {
  const { width, height } = size;
  const { top = 0, right = 0, bottom = 0, left = 0 } = insets;
  return [
    { x: 0, y: 0, w: width, h: top },
    { x: 0, y: height - bottom, w: width, h: bottom },
    { x: 0, y: 0, w: left, h: height },
    { x: width - right, y: 0, w: right, h: height },
  ];
}

/**
 * This function gives the covered rectangles of a view: the parts of the page, then the elements of the view (its controls, its card and its legend).
 * An element with no size covers nothing.
 */
export function coveredRects(size: { readonly width: number; readonly height: number }, page: ThreadCovered, own: readonly Rect[]): readonly Rect[] {
  return [...(page.rects ?? strips(size, page)), ...own].filter((rect) => rect.w > 0 && rect.h > 0);
}

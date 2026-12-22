// The boxes that the camera shows for a focused box, and the step of the camera after a new picture.
// This module has no DOM code. The mount gives the pictures, and the tests read the same functions.
import { pictureBounds, type Rect } from "@mark1russell7/layout-contract";
import { choiceOf, edgeKind, edgeState, isChosen, isProposal } from "./document.ts";
import type { ThreadPicture } from "./picture.ts";

/** This function gives the bounds of a group of boxes of a picture. It gives `undefined` when the picture has no box of the group. */
export function boundsOf(thread: ThreadPicture, ids: readonly string[]): Rect | undefined {
  const wanted = new Set(ids);
  return pictureBounds({ ...thread.picture, boxes: thread.picture.boxes.filter((box) => wanted.has(box.id)), routes: [], labels: [] });
}

/**
 * This function gives the rectangles that the camera tries for a focused box, the largest group of boxes first.
 *
 * - A topic and a group show where their parts are. The last rectangle is the box alone.
 * - A message shows its topics.
 * - A part and an entry show their card, their topic and their proposals.
 */
export function focusRects(thread: ThreadPicture, id: string): Rect[] {
  const edges = thread.document.edges ?? [];
  const kind = thread.kinds.get(id);
  const parents = new Map(thread.document.boxes.map((box) => [box.id, box.parent]));
  // The card of a part is its message. A box in a group is its own card.
  const topOf = (box: string): string => {
    const parent = parents.get(box);
    return parent !== undefined && thread.kinds.get(parent) === "message" ? parent : box;
  };
  let groups: string[][];
  if (kind === "topic" || kind === "group") {
    groups = [[id, ...edges.filter((edge) => isChosen(edge) && edge.target === id).map((edge) => topOf(choiceOf(edge)))], [id]];
  } else if (kind === "message") {
    groups = [[id, ...edges.filter((edge) => isChosen(edge) && topOf(choiceOf(edge)) === id).map((edge) => edge.target)], [id]];
  } else {
    const own = edges.filter((edge) => edgeKind(edge) === "touches" && edgeState(edge) !== "refused" && choiceOf(edge) === id);
    const base = [topOf(id), id];
    const chosen = own.filter(isChosen).map((edge) => edge.target);
    // The last group is the part alone. Thus a card that is larger than the free area does not hide its selected part.
    groups = [[...base, ...chosen, ...own.filter(isProposal).map((edge) => edge.target)], [...base, ...chosen], base, [id]];
  }
  return groups.map((group) => boundsOf(thread, group)).filter((rect): rect is Rect => rect !== undefined);
}

/**
 * What the camera does for a focused box after a new picture.
 *
 * - `keep`: the box has the same place, so the camera stays.
 * - `show`: the box has a different place, for example in a different group. The camera goes to it.
 * - `gone`: the new picture does not have the box. The camera stays, and the focus ends.
 */
export type FocusStep = "keep" | "show" | "gone";

/** This function tells what the camera does for a focused box when the picture `after` replaces the picture `before`. */
export function focusStep(before: ThreadPicture, after: ThreadPicture, id: string): FocusStep {
  const to = after.places.get(id);
  if (to === undefined) return "gone";
  const from = before.places.get(id);
  return from !== undefined && from.x === to.x && from.y === to.y && from.w === to.w && from.h === to.h ? "keep" : "show";
}

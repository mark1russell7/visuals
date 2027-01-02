import type { Rect } from "@mark1russell7/layout-contract";
import { aimFill, type PictureAim } from "@mark1russell7/visuals/graph";
import { boundsOf } from "./focus.ts";
import { TEXT_ZOOM } from "./looks.ts";
import type { ThreadPicture } from "./picture.ts";

/** The largest zoom of the camera for a selection and for a group of boxes. */
export const MOST_ZOOM = 1.25;

/** The distance between the group of a first view and each edge of the free area, in CSS pixels. A phone is narrow, so the distance is small. */
export const FILL_PADDING = 12;

/** This function gives the places of the boxes of a list that have a place. */
function placesOf(thread: ThreadPicture, ids: readonly string[]): readonly Rect[] {
  return ids.flatMap((id): Rect[] => {
    const place = thread.places.get(id);
    return place === undefined ? [] : [place];
  });
}

/** This function gives the places of the cards: the boxes with no box in them, and no panel. */
export function cardPlaces(thread: ThreadPicture): readonly Rect[] {
  return placesOf(thread, [...thread.sizes.keys()].filter((id) => thread.kinds.get(id) !== "panel"));
}

/**
 * This function gives the aim of a first view: the boxes of `group` are whole, and the boxes of `among` fill the free area.
 * The aim reads the places one time and calculates the camera. With no `among`, the cards of the picture fill the area.
 * A group with no place gives `undefined`.
 */
export function fillGroup(thread: ThreadPicture, group: readonly string[], among?: readonly string[]): PictureAim | undefined {
  const keep = boundsOf(thread, group);
  if (keep === undefined) return undefined;
  return aimFill(keep, among === undefined ? cardPlaces(thread) : placesOf(thread, among), { least: TEXT_ZOOM, most: MOST_ZOOM, padding: FILL_PADDING });
}

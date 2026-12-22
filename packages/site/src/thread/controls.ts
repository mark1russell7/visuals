// The place of the controls of the thread view and the start state of its legend (V23).
// A page can give a host element for the buttons of the walks (`jumps`) and for the tools (`tools`): the switches, the zoom and the button that shows all.
// A part with a host goes into a wrapper in that host, not into the row on the canvas. The wrapper has the class `thread`, so the style and the colors of the view apply.
// The legend can have a host too (`legend`). With no host it is at the bottom left of the view, and this module also has the part of the view that it covers.
// This module has no DOM code. The mount gives the elements, and the tests give plain objects.

import type { Insets } from "@mark1russell7/visuals/graph";

/** A parent of the parts: an element of the page, or a plain object in a test. */
export interface PartParent<T> {
  append(...nodes: T[]): void;
}

/** The parts of the row of the controls. */
export interface ControlParts<T> {
  readonly jumps: T;
  readonly tools: T;
}

/** The host elements that a page gives. A part with no host stays in the row of the view. */
export interface ControlHosts<T> {
  readonly jumps?: PartParent<T> | undefined;
  readonly tools?: PartParent<T> | undefined;
}

/** The place of the parts: the wrappers in the hosts, and the count of the parts that stay in the row. */
export interface ControlPlaces<T> {
  readonly wrappers: readonly T[];
  readonly inRow: number;
}

/**
 * This function puts each part into the row of the view, or into a wrapper in its host. The order in the row does not change: the jumps, then the tools.
 * `wrap` makes the wrapper of a part, with the part in it.
 */
export function placeControls<T>(parts: ControlParts<T>, hosts: ControlHosts<T>, row: PartParent<T>, wrap: (part: T) => T): ControlPlaces<T> {
  const wrappers: T[] = [];
  let inRow = 0;
  for (const name of ["jumps", "tools"] as const) {
    const host = hosts[name];
    if (host === undefined) {
      row.append(parts[name]);
      inRow += 1;
    } else {
      const wrapper = wrap(parts[name]);
      host.append(wrapper);
      wrappers.push(wrapper);
    }
  }
  return { wrappers, inRow };
}

/**
 * This function puts the legend into the view, or into a wrapper in the host element of the page. A legend in a host covers no part of the view.
 * The result is the wrapper, or `undefined` for a legend in the view.
 */
export function placeLegend<T>(legend: T, host: PartParent<T> | undefined, view: PartParent<T>, wrap: (part: T) => T): T | undefined {
  if (host === undefined) {
    view.append(legend);
    return undefined;
  }
  const wrapper = wrap(legend);
  host.append(wrapper);
  return wrapper;
}

/** The limits of the shape of a picture: its width divided by its height. A limit with no value does not apply. */
export interface ShapeLimits {
  readonly least?: number | undefined;
  readonly most?: number | undefined;
}

/**
 * This function gives the shape of the picture from the shape of the area and the limits of the page.
 * A shape below `least` becomes `least`, and a shape above `most` becomes `most`. The camera pans to the rest of the picture.
 * With no area shape, the result is `undefined`.
 */
export function shapeIn(area: number | undefined, limits: ShapeLimits | undefined): number | undefined {
  if (area === undefined) return undefined;
  const least = limits?.least;
  const most = limits?.most;
  let shape = area;
  if (least !== undefined && Number.isFinite(least)) shape = Math.max(least, shape);
  if (most !== undefined && Number.isFinite(most)) shape = Math.min(most, shape);
  return shape;
}

/** This function gives the start state of the legend: the option of the page, or open on a view wider than `narrow`. */
export function legendOpenAt(option: boolean | undefined, width: number, narrow: number): boolean {
  return option ?? width > narrow;
}

/**
 * This function gives the top part of the view that the row of the controls covers, in CSS pixels.
 * A row with no part covers nothing. Else the row covers the height of a button, or the end of the row when its buttons take two rows.
 */
export function controlsTop(inRow: number, narrow: boolean, rowEnd: number): number {
  return inRow === 0 ? 0 : Math.max(narrow ? 56 : 52, rowEnd);
}

/** The least part of the free area that stays when the camera goes around the legend. With less, the legend covers the picture. */
export const LEGEND_LEAST = 0.5;

/**
 * This function gives the insets of a view with a legend in its bottom left corner. The camera then shows no box behind the legend.
 *
 * - `legend` is the size of the legend with its distance to the edges of the view. A legend with no size changes nothing.
 * - The legend takes a band at the left or a band at the bottom: the band that leaves the larger free area.
 * - The insets stay when each band takes more than `LEGEND_LEAST` permits. A small view has no room to go around the legend.
 */
export function aroundLegend(insets: Insets, legend: { readonly w: number; readonly h: number }, view: { readonly w: number; readonly h: number }): Insets {
  if (legend.w <= 0 || legend.h <= 0) return insets;
  const areaOf = (at: Insets): number => Math.max(0, view.w - at.left - at.right) * Math.max(0, view.h - at.top - at.bottom);
  const left: Insets = { ...insets, left: Math.max(insets.left, legend.w) };
  const bottom: Insets = { ...insets, bottom: Math.max(insets.bottom, legend.h) };
  const best = areaOf(left) >= areaOf(bottom) ? left : bottom;
  return areaOf(best) >= LEGEND_LEAST * areaOf(insets) ? best : insets;
}

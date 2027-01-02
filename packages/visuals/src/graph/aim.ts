import type { Rect } from "@mark1russell7/layout-contract";
import { FIT_PADDING, coverArea, fitRect, frameRects, revealRects, type FitOptions, type FrameOptions, type PictureView, type RevealOptions, type ZoomLimits } from "./camera.ts";
import { fillArea, type FillOptions } from "./fill.ts";

/** What an aim gets: the picture and the screen at the time of the aim. */
export interface AimFrame {
  /** The bounds of the content, in the unit of the picture. */
  readonly bounds: Rect;
  /** The free area of the picture on the screen, in CSS pixels. */
  readonly area: Rect;
  /** The view of the camera before the aim. */
  readonly view: PictureView;
  /** The limits of the zoom. */
  readonly limits: ZoomLimits;
}

/**
 * An aim of the camera of a flat picture: a function that gives the view for a picture and a screen.
 * A stage asks the aim again after a change of the size of the picture, so the view stays correct.
 */
export type PictureAim = (frame: AimFrame) => PictureView;

/**
 * This function makes an aim that makes its aim again at each use. The stage uses an aim again after each change of the content.
 * An aim of fixed rectangles then shows the old places of its boxes after a new picture. A live aim reads the new places.
 * When `make` gives `undefined`, the view stays.
 */
export function aimLive(make: () => PictureAim | undefined): PictureAim {
  return (frame) => make()?.(frame) ?? frame.view;
}

/** This function makes the aim that shows all of the picture, as large as the free area permits. */
export function aimAll(options: FitOptions = {}): PictureAim {
  return (frame) => fitRect(frame.bounds, frame.area, { ...options, limits: options.limits ?? frame.limits });
}

/** The options of `aimRects`. */
export interface AimRectsOptions extends FrameOptions {
  /**
   * With `cover`, the view slides at its zoom so that these rectangles cover the most of the free area, with `coverArea`.
   * The selected group stays in view, at the padding from each edge. Give the cards of the picture.
   * Thus a group at the end of a column shows its neighbors, not empty screen. With no `cover`, the view does not slide.
   */
  readonly cover?: readonly Rect[] | undefined;
}

/**
 * This function makes the aim that shows a group of boxes at a zoom that a person reads.
 * The rectangles are the bounds of the groups, the largest group first: `frameRects` selects one. An empty list keeps the view.
 */
export function aimRects(rects: readonly Rect[], options: AimRectsOptions): PictureAim {
  return (frame) => {
    const fit = { ...options, limits: options.limits ?? frame.limits };
    const view = frameRects(rects, frame.area, fit);
    if (view === undefined) return frame.view;
    const kept = rects.find((rect) => fitRect(rect, frame.area, fit).k >= options.least);
    if (options.cover === undefined || kept === undefined) return view;
    return coverArea(view, kept, options.cover, frame.area, options.padding ?? FIT_PADDING);
  };
}

/**
 * This function makes the aim that keeps the rectangle `keep` whole and fills the free area with the rectangles `cards`, with `fillArea`.
 * Use it for the first view of a picture that is larger than the screen. Then cards go to each edge of the screen.
 */
export function aimFill(keep: Rect, cards: readonly Rect[], options: FillOptions): PictureAim {
  return (frame) => fillArea(keep, cards, frame.area, { ...options, limits: options.limits ?? frame.limits });
}

/**
 * This function makes the aim that shows a selection, and keeps the view when the selection is in view.
 * The rectangles are the bounds of the groups of the selection, the largest group first: `revealRects` selects one.
 */
export function aimReveal(rects: readonly Rect[], options: RevealOptions): PictureAim {
  return (frame) => revealRects(frame.view, rects, frame.area, { ...options, limits: options.limits ?? frame.limits });
}

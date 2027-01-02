import { rectCenter, type Rect } from "@mark1russell7/layout-contract";
import { FIT_PADDING, ZOOM_LIMITS, clampZoom, fitRect, rectToScreen, type FrameOptions, type PictureView } from "./camera.ts";

/** The part of an area that `fillArea` fills on each axis. A fuller view is not better, so the number of whole cards then selects the view. */
export const FULL_AREA = 0.9;

/** The smallest part of a card that counts as a card on the screen, on each axis, in CSS pixels. A thin edge of a card fills no area. */
export const SEEN_CARD = 24;

/** The factor between two zooms that `fillArea` tries. */
const ZOOM_STEP = 1.1;

/** The most cards that `fillArea` compares at one zoom. This limit holds the time of a very dense picture. */
const MOST_WORK = 300_000;

/** The error of a sum of numbers. */
const NONE = 1e-9;

/** The options of `fillArea`. */
export interface FillOptions extends FrameOptions {
  /** The part of the area that is full on each axis, from 0 to 1. The default is `FULL_AREA`. */
  readonly full?: number | undefined;
}

/** A place of the window of the picture, and its marks. */
interface FillPlace {
  readonly x: number;
  readonly y: number;
  /** The part of the window that the cards fill on the axis with the smaller part. It is not more than `full`. */
  readonly filled: number;
  /** The number of whole cards in the window. */
  readonly whole: number;
  /** The distance from the middle of the window to the middle of the rectangle that stays whole. */
  readonly far: number;
}

/**
 * The places of the start of a window on one axis that can be the best.
 * They are the limits, and each place at which a card comes, goes or touches an edge.
 */
function stopsOf(low: number, high: number, length: number, seen: number, spans: readonly (readonly [start: number, length: number])[], most: number): readonly number[] {
  const stops = new Set([low, high, (low + high) / 2]);
  for (const [start, size] of spans) {
    const part = Math.min(seen, size);
    for (const at of [start, start + size - length, start + size - part, start + part - length]) if (at > low && at < high) stops.add(at);
  }
  const sorted = [...stops].sort((a, b) => a - b);
  if (sorted.length <= most) return sorted;
  return Array.from({ length: most }, (_, index) => sorted[Math.round((index * (sorted.length - 1)) / (most - 1))] ?? low);
}

/** This function gives the limits of the start of a window that keeps a span whole. A span that is longer than the window keeps its start. */
function limitsOf(start: number, length: number, window: number): readonly [low: number, high: number] {
  return length > window ? [start, start] : [start + length - window, start];
}

/** This function tells if the place `a` is better than the place `b`: a fuller window, then more whole cards, then a nearer middle. */
function better(a: FillPlace, b: FillPlace): boolean {
  if (Math.abs(a.filled - b.filled) > NONE) return a.filled > b.filled;
  return a.whole === b.whole ? a.far < b.far - NONE : a.whole > b.whole;
}

/** This function gives the best place of a window of `w` by `h` that keeps the rectangle `keep` whole. All lengths are in the unit of the picture. */
function bestPlace(keep: Rect, cards: readonly Rect[], w: number, h: number, seen: number, full: number): FillPlace {
  const [left, right] = limitsOf(keep.x, keep.w, w);
  const [top, bottom] = limitsOf(keep.y, keep.h, h);
  const near = cards.filter((card) => card.x < right + w && card.x + card.w > left && card.y < bottom + h && card.y + card.h > top);
  const most = Math.max(8, Math.floor(Math.sqrt(MOST_WORK / Math.max(near.length, 1))));
  const xs = stopsOf(left, right, w, seen, near.map((card) => [card.x, card.w]), most);
  const ys = stopsOf(top, bottom, h, seen, near.map((card) => [card.y, card.h]), most);
  const middle = rectCenter(keep);
  let best: FillPlace = { x: (left + right) / 2, y: (top + bottom) / 2, filled: -1, whole: 0, far: 0 };
  for (const x of xs) {
    const column = near.filter((card) => Math.min(card.x + card.w, x + w) - Math.max(card.x, x) >= Math.min(seen, card.w) - NONE);
    // The cards of the column give the most width that a window here can fill, so a worse column needs no search.
    const width = Math.min(full, (Math.max(...column.map((card) => Math.min(card.x + card.w, x + w))) - Math.min(...column.map((card) => Math.max(card.x, x)))) / w);
    if (width < best.filled - NONE) continue;
    for (const y of ys) {
      let x0 = x + w;
      let x1 = x;
      let y0 = y + h;
      let y1 = y;
      let whole = 0;
      for (const card of column) {
        const end = card.y + card.h;
        if (Math.min(end, y + h) - Math.max(card.y, y) < Math.min(seen, card.h) - NONE) continue;
        x0 = Math.min(x0, card.x);
        x1 = Math.max(x1, card.x + card.w);
        y0 = Math.min(y0, card.y);
        y1 = Math.max(y1, end);
        if (card.x >= x - NONE && card.x + card.w <= x + w + NONE && card.y >= y - NONE && end <= y + h + NONE) whole += 1;
      }
      const filled = Math.max(0, Math.min(full, (Math.min(x1, x + w) - Math.max(x0, x)) / w, (Math.min(y1, y + h) - Math.max(y0, y)) / h));
      const place = { x, y, filled, whole, far: Math.hypot(x + w / 2 - middle.x, y + h / 2 - middle.y) };
      if (better(place, best)) best = place;
    }
  }
  return best;
}

/**
 * This function calculates the view that keeps the rectangle `keep` whole and fills an area of the screen with cards. It reads the cards one time.
 *
 * The cards fill the area when they use the part `full` of its width and of its height. The function measures from the first card to the last card.
 * An empty band between two cards counts as filled, so the view can show a gap of the picture between its cards.
 * The smallest zoom that fills the area wins, because it shows the most cards. At this zoom, the view with the most whole cards wins.
 * If no view fills the area, the result is the fullest view. If all cards fit at the zoom `least` or more, the result shows all of them.
 *
 * `padding` is the distance between `keep` and each edge of the area. A `keep` that is too large at the zoom `least` shows its start.
 */
export function fillArea(keep: Rect, cards: readonly Rect[], area: Rect, options: FillOptions): PictureView {
  const limits = options.limits ?? ZOOM_LIMITS;
  const padding = options.padding ?? FIT_PADDING;
  const full = options.full ?? FULL_AREA;
  const least = clampZoom(options.least, limits);
  const all = [keep, ...cards];
  const x = Math.min(...all.map((card) => card.x));
  const y = Math.min(...all.map((card) => card.y));
  const bounds = { x, y, w: Math.max(...all.map((card) => card.x + card.w)) - x, h: Math.max(...all.map((card) => card.y + card.h)) - y };
  const inner = { x: area.x + padding, y: area.y + padding, w: Math.max(area.w - 2 * padding, 1), h: Math.max(area.h - 2 * padding, 1) };
  const whole = fitRect(bounds, area, options);
  // The limits can make the zoom of `fitRect` larger than the zoom that shows all cards. So the size of the cards on the screen decides.
  const fits = bounds.w * whole.k <= inner.w * (1 + NONE) && bounds.h * whole.k <= inner.h * (1 + NONE);
  if (fits && whole.k >= least) return whole;
  const most = Math.max(least, fitRect(keep, area, options).k);
  let best: (FillPlace & { readonly k: number }) | undefined;
  for (let k = least; ; k = Math.min(most, k * ZOOM_STEP)) {
    const place = bestPlace(keep, cards, inner.w / k, inner.h / k, SEEN_CARD / k, full);
    if (best === undefined || place.filled > best.filled + NONE) best = { ...place, k };
    if (best.filled >= full - NONE || k >= most) break;
  }
  return { x: inner.x - best.x * best.k, y: inner.y - best.y * best.k, k: best.k };
}

/**
 * This function gives the part of an area that cards fill in a view, from 0 to 1. It is the smaller one of the width and the height.
 * Each length goes from the first card on the screen to the last card on the screen. So an empty band between two cards counts as filled.
 * A test of a first view reads it.
 */
export function filledPart(view: PictureView, cards: readonly Rect[], area: Rect): number {
  let x0 = Number.POSITIVE_INFINITY;
  let y0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  let y1 = Number.NEGATIVE_INFINITY;
  for (const card of cards) {
    const at = rectToScreen(view, card);
    const left = Math.max(at.x, area.x);
    const top = Math.max(at.y, area.y);
    const right = Math.min(at.x + at.w, area.x + area.w);
    const bottom = Math.min(at.y + at.h, area.y + area.h);
    if (right <= left || bottom <= top) continue;
    x0 = Math.min(x0, left);
    y0 = Math.min(y0, top);
    x1 = Math.max(x1, right);
    y1 = Math.max(y1, bottom);
  }
  return Math.max(0, Math.min((x1 - x0) / area.w, (y1 - y0) / area.h));
}

import type { Point, Rect } from "@mark1russell7/layout-contract";
import type { LabelSide } from "./place.ts";

/** A side of a box that the label of a leader can be on. */
export type LeaderSide = Exclude<LabelSide, "center">;

/** The default sides of the label of a leader, in the sequence of the tries of equal length. */
export const LEADER_SIDES: readonly LeaderSide[] = ["right", "left", "below", "above"];

/** The default shortest distance between a box and the label of its leader, in the unit of the box. */
export const LEADER_GAP = 6;

/** The default longest line between a box and the label of its leader, in the unit of the box. */
export const LEADER_REACH = 96;

/** The default largest number of places that `placeLeader` tries for one label. The nearest places come first. */
export const LEADER_TRIES = 64;

/** The options of `leaderPlaces` and `placeLeader`. Each length is in the unit of the box. */
export interface LeaderOptions {
  /** The shortest distance between the box and the label. The default is `LEADER_GAP`. */
  readonly gap?: number | undefined;
  /** The longest line between the box and the label. The default is `LEADER_REACH`. */
  readonly reach?: number | undefined;
  /** The distance between two places on a side. The default is the height of the label. */
  readonly step?: number | undefined;
  /** The sides that the label can be on. The default is `LEADER_SIDES`. */
  readonly sides?: readonly LeaderSide[] | undefined;
  /** The largest number of places that `placeLeader` tries. The default is `LEADER_TRIES`. */
  readonly tries?: number | undefined;
}

/** A place of the label of a leader: its side, its rectangle, and the line from the box to the label. */
export interface LeaderPlace {
  readonly side: LeaderSide;
  readonly box: Rect;
  /** The line of the leader: from the point of the box nearest to the label, to the point of the label nearest to that point. */
  readonly line: readonly [Point, Point];
}

/** This function gives a value in a range. */
function clamp(value: number, least: number, most: number): number {
  return Math.min(Math.max(value, least), most);
}

/**
 * This function gives the line of a leader from a box to its label.
 * The line starts at the point of the box nearest to the middle of the label. It stops at the point of the label nearest to that start.
 * A label on its box gives a line of length 0.
 */
export function leaderLine(box: Rect, label: Rect): [Point, Point] {
  const from = { x: clamp(label.x + label.w / 2, box.x, box.x + box.w), y: clamp(label.y + label.h / 2, box.y, box.y + box.h) };
  const to = { x: clamp(from.x, label.x, label.x + label.w), y: clamp(from.y, label.y, label.y + label.h) };
  return [from, to];
}

/** This function gives the length of a line. */
function lengthOf(line: readonly [Point, Point]): number {
  return Math.hypot(line[1].x - line[0].x, line[1].y - line[0].y);
}

/** The offsets of the places on a side, in steps: 0, 1, -1, 2, -2 and so on, to `most` steps. */
function offsets(most: number): number[] {
  const out = [0];
  for (let i = 1; i <= most; i++) out.push(i, -i);
  return out;
}

/**
 * This function gives each place of the label of a leader near a box, from the nearest place to the farthest place.
 * `size` is the size of the label. Each length is in the unit of the box.
 *
 * - On each side, the places are at the gap from the box and farther out, in steps. Each place can move along the side in steps.
 * - No place touches the box. The line of each place is not longer than the reach.
 * - The places with a shorter line come first. For two equal lines, the place with its middle nearer to the middle of the box comes first.
 * - For two equal places on different sides, the side that comes first in `sides` comes first.
 */
export function leaderPlaces(box: Rect, size: { readonly width: number; readonly height: number }, options: LeaderOptions = {}): LeaderPlace[] {
  const { width: w, height: h } = size;
  if (!(w > 0 && h > 0)) return [];
  const gap = Math.max(0, options.gap ?? LEADER_GAP);
  const reach = options.reach ?? LEADER_REACH;
  const step = options.step !== undefined && options.step > 0 ? options.step : h;
  if (!(reach >= gap)) return [];
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const outs = Math.floor((reach - gap) / step);
  // A place can move along a side until its line is longer than the reach: the half of the box, the half of the label and the reach.
  const along = (half: number, labelHalf: number): number[] => offsets(Math.ceil((half + labelHalf + reach) / step));
  const all: { place: LeaderPlace; length: number; middle: number; order: number }[] = [];
  const sides = options.sides ?? LEADER_SIDES;
  sides.forEach((side, order) => {
    const across = side === "right" || side === "left";
    for (let out = 0; out <= outs; out++) {
      const off = gap + out * step;
      for (const shift of across ? along(box.h / 2, h / 2) : along(box.w / 2, w / 2)) {
        const x = side === "right" ? box.x + box.w + off : side === "left" ? box.x - off - w : cx + shift * step - w / 2;
        const y = side === "below" ? box.y + box.h + off : side === "above" ? box.y - off - h : cy + shift * step - h / 2;
        const rect: Rect = { x, y, w, h };
        const line = leaderLine(box, rect);
        const length = lengthOf(line);
        if (length > reach) continue;
        all.push({ place: { side, box: rect, line }, length, middle: Math.hypot(x + w / 2 - cx, y + h / 2 - cy), order });
      }
    }
  });
  all.sort((a, b) => a.length - b.length || a.middle - b.middle || a.order - b.order);
  return all.map((one) => one.place);
}

/**
 * This function gives the first place of the label of a leader that `free` accepts, or `undefined` when no place is free.
 * `free` examines the rectangle of the label and the line of the leader, for example for other labels and other boxes.
 * The function tries the nearest places first, and at most `tries` places.
 */
export function placeLeader(
  box: Rect,
  size: { readonly width: number; readonly height: number },
  free: (place: LeaderPlace) => boolean,
  options: LeaderOptions = {},
): LeaderPlace | undefined {
  const tries = options.tries ?? LEADER_TRIES;
  const places = leaderPlaces(box, size, options);
  for (let i = 0; i < places.length && i < tries; i++) if (free(places[i]!)) return places[i];
  return undefined;
}

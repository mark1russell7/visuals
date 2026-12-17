import { addPoints3, distance3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import type { Frame } from "../marks/mark.ts";
import { facePoint, type BeamMark, type BeltItem, type BeltMark, type BlockMark, type CapacityState, type DialMark, type SlotsMark } from "./mark.ts";

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);

/** The gap between two parts of a block on the screen, in CSS pixels. */
export const BLOCK_GAP = 2;

/** The largest part of the height of a block that its gaps use. A small block keeps the rest for its parts. */
const GAP_SHARE = 0.25;

/** The amounts of the parts of a block. */
export interface BlockFill {
  readonly used: number;
  readonly held: number;
  readonly free: number;
  /** The sum of the three parts. It is the capacity, or more than the capacity for a block with too much in it. */
  readonly whole: number;
  /** The amount above the capacity. It is 0 for a block with sufficient room. */
  readonly excess: number;
}

/** One part of the stack of a block. */
export interface BlockPart {
  readonly state: CapacityState;
  /** The amount of the part. */
  readonly amount: number;
  /** The start of the part above the base, in the unit of the space. */
  readonly from: number;
  /** The end of the part above the base. */
  readonly to: number;
}

/**
 * This function gives the amounts of the parts of a block. The free part is the capacity without the used and the held part.
 * A block with more in it than its capacity has no free part, and its whole is the sum of the two other parts.
 */
export function blockFill(mark: BlockMark): BlockFill {
  const filled = mark.used + mark.held;
  const whole = Math.max(mark.capacity, filled);
  return { used: mark.used, held: mark.held, free: whole - filled, whole, excess: whole - mark.capacity };
}

/**
 * This function gives the parts of the stack of a block, from its base to its top. A part with the amount 0 is not in the list.
 * `gap` is the space between two parts, in the unit of the space. The parts and the gaps together have the height of the block.
 */
export function blockParts(mark: BlockMark, gap: number = 0): readonly BlockPart[] {
  const fill = blockFill(mark);
  const parts = (["used", "held", "free"] as const).filter((state) => fill[state] > 0);
  const gaps = Math.max(parts.length - 1, 0);
  const space = gaps === 0 ? 0 : clamp(gap, 0, (mark.height * GAP_SHARE) / gaps);
  const room = mark.height - gaps * space;
  let from = 0;
  return parts.map((state, index) => {
    const start = from;
    // The last part ends at the top, so an error of the sum does not change the height.
    const to = index === gaps ? mark.height : start + (room * fill[state]) / fill.whole;
    from = to + space;
    return { state, amount: fill[state], from: start, to };
  });
}

/** This function gives the count of the cells of a grid in each state. */
export function slotCounts(mark: SlotsMark): Readonly<Record<CapacityState, number>> {
  const counts = { used: 0, held: 0, free: 0 };
  for (const state of mark.slots) counts[state] += 1;
  return counts;
}

/** This function gives the number of the rows of a grid. The last row can have fewer cells than the other rows. */
export function slotRows(mark: SlotsMark): number {
  return Math.ceil(mark.slots.length / mark.columns);
}

/** This function gives the center of a cell of a grid on its plane. The first cell has the index 0, and the cells go row by row. */
export function slotCenter(mark: SlotsMark, index: number): Point3 {
  return facePoint(mark, ((index % mark.columns) + 0.5) * mark.cell, (Math.floor(index / mark.columns) + 0.5) * mark.cell);
}

/** The angle of the value 0 of a dial, in radians, counter-clockwise from `across`. It is at the lower left. */
export const DIAL_START: number = (5 * Math.PI) / 4;

/** The angle from the value 0 to the value 1 of a dial, in radians. The values go clockwise to the lower right. */
export const DIAL_SWEEP: number = (3 * Math.PI) / 2;

/** This function gives the angle of a value of a dial, in radians, counter-clockwise from `across`. A value out of the range is at the nearest end. */
export function dialAngle(value: number): number {
  return DIAL_START - clamp(value, 0, 1) * DIAL_SWEEP;
}

/** This function gives the point of a dial for a value, at a part of its radius. The part 0 is the center, and the part 1 is the edge. */
export function dialPoint(mark: DialMark, value: number, part: number = 1): Point3 {
  const angle = dialAngle(value);
  return facePoint(mark, Math.cos(angle) * mark.radius * part, Math.sin(angle) * mark.radius * part);
}

/** The path of a belt with its lengths. A viewer makes it one time for each belt, and reads it for each picture. */
export interface BeltTrack {
  readonly path: readonly Frame[];
  /** The distance of each point of the path from the first point, along the path. */
  readonly starts: readonly number[];
  /** The length of the path. */
  readonly length: number;
}

/** The place of an item on a belt. */
export interface BeltPlace {
  readonly item: BeltItem;
  /** The distance of the item from the start of the belt, along the path. */
  readonly distance: number;
  /** The point of the belt below the item. */
  readonly at: Point3;
  /** The index of the segment of the path: the segment 0 is between the points 0 and 1. */
  readonly segment: number;
}

/** This function gives the path of a belt with its lengths. */
export function beltTrack(mark: BeltMark): BeltTrack {
  const starts: number[] = [];
  let length = 0;
  mark.path.forEach((frame, index) => {
    const before = mark.path[index - 1];
    if (before !== undefined) length += distance3(before.at, frame.at);
    starts.push(length);
  });
  return { path: mark.path, starts, length };
}

/** This function gives the time at which an item leaves a belt, in seconds. The item needs the length divided by the speed, after its start. */
export function beltLeave(mark: BeltMark, item: BeltItem, track: BeltTrack = beltTrack(mark)): number {
  return item.enter + track.length / mark.speed;
}

/** This function gives the point of a belt at a distance from its start, with the index of its segment. */
export function beltPoint(track: BeltTrack, distance: number): { readonly at: Point3; readonly segment: number } {
  const { path, starts } = track;
  let segment = 0;
  while (segment < path.length - 2 && distance >= (starts[segment + 1] ?? Infinity)) segment += 1;
  const from = path[segment];
  const to = path[segment + 1];
  if (from === undefined || to === undefined) throw new RangeError("A belt needs a path with 2 or more points.");
  const start = starts[segment] ?? 0;
  const span = (starts[segment + 1] ?? start) - start;
  const part = span > 0 ? clamp((distance - start) / span, 0, 1) : 0;
  return { at: addPoints3(from.at, scalePoint3(subtractPoints3(to.at, from.at), part)), segment };
}

/**
 * This function gives the place of each item that is on a belt at the time `time`, in the sequence of the items.
 * An item is on the belt from its time `enter` until the time of `beltLeave`. At that time it is not on the belt.
 * The time is an input in seconds, so the same time always gives the same places.
 */
export function beltPlaces(mark: BeltMark, time: number, track: BeltTrack = beltTrack(mark)): readonly BeltPlace[] {
  const places: BeltPlace[] = [];
  for (const item of mark.items) {
    if (time < item.enter || time >= beltLeave(mark, item, track)) continue;
    const distance = Math.min((time - item.enter) * mark.speed, track.length);
    places.push({ item, distance, ...beltPoint(track, distance) });
  }
  return places;
}

/** The counts of the items of a belt at one time. */
export interface BeltCounts {
  /** The items that enter later. */
  readonly later: number;
  /** The items on the belt. */
  readonly on: number;
  /** The items that left. */
  readonly gone: number;
}

/** This function gives three counts of the items of a belt at a time. They are the items to enter, the items on it, and the items that left. */
export function beltCounts(mark: BeltMark, time: number, track: BeltTrack = beltTrack(mark)): BeltCounts {
  let later = 0;
  let gone = 0;
  for (const item of mark.items) {
    if (time < item.enter) later += 1;
    else if (time >= beltLeave(mark, item, track)) gone += 1;
  }
  return { later, on: mark.items.length - later - gone, gone };
}

/** The time that a pulse takes from one end of a beam to the other end, in seconds. */
export const PULSE_TIME = 1.5;

/** The largest rate of the pulses that a picture shows, for each second. The text of a beam gives its real rate. */
export const PULSE_RATE_MOST = 8;

/**
 * This function gives the places of the pulses of a beam at the time `time`, in seconds. The place 0 is at `from`, and 1 is at `to`.
 * The first place is of the newest pulse. A pulse starts at the time 0, and then at each `1 / rate` seconds.
 * A picture shows `PULSE_RATE_MOST` pulses for each second at most, because a person cannot count more.
 */
export function beamPulses(mark: BeamMark, time: number): readonly number[] {
  const rate = Math.min(mark.rate, PULSE_RATE_MOST);
  if (!(rate > 0)) return [];
  const every = 1 / rate;
  const places: number[] = [];
  for (let age = time - Math.floor(time / every) * every; age < PULSE_TIME; age += every) places.push(clamp(age / PULSE_TIME, 0, 1));
  return places;
}

/** This function gives the point of a beam at a place from 0 to 1. */
export function beamPoint(mark: BeamMark, place: number): Point3 {
  return addPoints3(mark.from.at, scalePoint3(subtractPoints3(mark.to.at, mark.from.at), place));
}

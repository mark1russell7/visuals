import type { Point3 } from "@mark1russell7/layout-contract";
import { easeInOut } from "../motion.ts";
import type { AnchorFrame } from "./anchor.ts";

/** The room of one cup, as a part of its height. A cup is 0.72 times as wide as it is high. */
export const CUP_ROOM = 0.8;

/** The time that a cup takes to drop onto the ball, in seconds. */
export const DROP_TIME = 0.8;

/** The time between the drops of two cups, in seconds. */
export const DROP_GAP = 0.1;

/** The largest time from the first drop to the last drop, in seconds. With many cups, the time between two drops is shorter. */
export const DROP_SPREAD = 1.2;

/** The height from which a cup drops, as a part of the radius of the ball. */
export const DROP_HEIGHT = 0.75;

/** The seat of a cup next to its anchor: its distances from the anchor to the east and to the north. The plane of the distances touches the ball at the anchor. */
export interface CupSeat {
  readonly east: number;
  readonly north: number;
}

/** This function gives the seats of one ring of cups. */
function ringOf(count: number, reach: number, start: number): CupSeat[] {
  return Array.from({ length: count }, (_, at) => {
    const angle = start + (at / count) * 2 * Math.PI;
    return { east: Math.cos(angle) * reach, north: Math.sin(angle) * reach };
  });
}

/**
 * This function gives the seats of the cups of one anchor. `size` is the height of a cup.
 *
 * - 1 cup stands on the anchor.
 * - 2 to 6 cups stand in one small ring around the anchor.
 * - 7 cups or more stand in rings around 1 cup on the anchor. Ring `n` has room for 6 times `n` cups, and the last ring has the cups that remain.
 * - Two cups are not nearer than `CUP_ROOM` times the size.
 */
export function cupSeats(count: number, size: number): readonly CupSeat[] {
  const room = CUP_ROOM * size;
  if (count <= 0) return [];
  if (count === 1) return [{ east: 0, north: 0 }];
  if (count <= 6) return ringOf(count, room / (2 * Math.sin(Math.PI / count)), Math.PI / 2 - Math.PI / count);
  const seats: CupSeat[] = [{ east: 0, north: 0 }];
  for (let ring = 1; seats.length < count; ring += 1) {
    seats.push(...ringOf(Math.min(6 * ring, count - seats.length), ring * room, Math.PI / 2));
  }
  return seats;
}

/**
 * This function gives the direction from the center of a ball of `radius` to a seat. The direction has the length 1.
 * The cup of the seat stands on the ball in this direction, and its axis has this direction.
 */
export function seatDirection(frame: AnchorFrame, seat: CupSeat, radius: number): Point3 {
  const x = frame.up.x * radius + frame.east.x * seat.east + frame.north.x * seat.north;
  const y = frame.up.y * radius + frame.east.y * seat.east + frame.north.y * seat.north;
  const z = frame.up.z * radius + frame.east.z * seat.east + frame.north.z * seat.north;
  const length = Math.hypot(x, y, z);
  return { x: x / length, y: y / length, z: z / length };
}

/** This function gives the time from the start of the drops to the start of the drop of cup `order`, in seconds. `count` is the count of all the cups. */
function dropDelay(order: number, count: number): number {
  return count < 2 ? 0 : order * Math.min(DROP_GAP, DROP_SPREAD / (count - 1));
}

/** This function gives the time from the start of the drops to the end of the last drop, in seconds. `count` is the count of all the cups. */
export function dropEnd(count: number): number {
  return count < 1 ? 0 : dropDelay(count - 1, count) + DROP_TIME;
}

/**
 * This function gives the drop of cup `order` at the time `since` after the start of the drops, in seconds. The cups drop one after the other.
 * `lift` is the height of the cup above the ball as a part of the full height: it goes from 1 to 0. `scale` goes from 0 to 1 at the start of the drop.
 */
export function cupDrop(since: number, order: number, count: number): { readonly lift: number; readonly scale: number } {
  const part = easeInOut((since - dropDelay(order, count)) / DROP_TIME);
  return { lift: 1 - part, scale: Math.min(part * 4, 1) };
}

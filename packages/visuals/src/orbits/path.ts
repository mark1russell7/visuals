import type { Point3 } from "@mark1russell7/layout-contract";

/** The count of the lanes of the comets. Each lane has its radius and its speed, and comet `index` is on the lane `index % COMET_LANES`. */
export const COMET_LANES = 6;

/** The largest count of the balls of a comet: its head and the balls of its tail. */
export const TAIL_BALLS = 24;

/** The time between two balls of a comet, in seconds. Each ball of the tail is where the head was a short time before. */
export const TAIL_STEP = 0.045;

/** This function gives the lane of a comet. */
function laneOf(index: number): number {
  return ((Math.trunc(index) % COMET_LANES) + COMET_LANES) % COMET_LANES;
}

/**
 * This function gives the place of comet `index` at the time `seconds`, around a ball of `radius` whose center is the origin.
 *
 * Each comet goes on a tilted circle around the ball. Each next comet has a different tilt, and it goes the other way.
 * The function is pure: the same index and time give the same place. A stage and its tests use it, and so can a different mark.
 */
export function cometPath(index: number, seconds: number, radius: number): Point3 {
  const lane = laneOf(index);
  const angle = seconds * (0.55 + 0.11 * lane) * (Math.abs(Math.trunc(index)) % 2 === 0 ? 1 : -1) + index * 2.1;
  const reach = radius * (1.38 + 0.081 * lane);
  const tilt = 0.5 + 0.42 * index;
  const node = 1.9 * index;
  const x = Math.cos(angle) * reach;
  const flat = Math.sin(angle) * reach;
  const z = flat * Math.cos(tilt);
  return { x: x * Math.cos(node) + z * Math.sin(node), y: flat * Math.sin(tilt), z: z * Math.cos(node) - x * Math.sin(node) };
}

/** This function gives the largest distance of a comet from the center of a ball of `radius`. */
export function cometReach(radius: number): number {
  return radius * (1.38 + 0.081 * (COMET_LANES - 1));
}

/**
 * This function gives the count of the balls of a comet for the length of its tail, from 0 to 1.
 * A tail of 0 gives 1 ball, the head. A tail of 1 gives `TAIL_BALLS`. A value out of the range goes to the nearest limit.
 */
export function tailBalls(tail: number): number {
  return 1 + Math.round(Math.min(Math.max(tail, 0), 1) * (TAIL_BALLS - 1));
}

/** This function gives the scale of ball `ball` of a comet with `count` balls. The head is ball 0 with the scale 1, and each next ball is smaller. */
export function tailScale(ball: number, count: number): number {
  return Math.max(1 - ball / Math.max(count, 1), 0) ** 1.3;
}

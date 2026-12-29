import type { Point3 } from "@mark1russell7/layout-contract";
import type { ZoomThresholds } from "../zoom/levels.ts";

/**
 * The sizes at which a bubble becomes live and becomes a picture again, in CSS pixels.
 * A live bubble stays live until it is smaller than `close`. Thus a small move of the camera does not change it again and again.
 */
export const BUBBLE_THRESHOLDS: ZoomThresholds = { open: 140, close: 120 };

/** The size below which a bubble shows only its glass and its floor, in CSS pixels. The host then makes no scene for it. */
export const BUBBLE_LEAST = 24;

/** The largest count of live bubbles in one picture. The largest bubbles are live, and each other bubble shows its picture. */
export const BUBBLE_MOST = 8;

/**
 * This function gives the size of a ball in the picture, in CSS pixels. It is the width of the outline of the ball.
 * `pixel` is the length of one CSS pixel at the distance 1 from the camera. A camera in the ball gives `Infinity`.
 */
export function bubbleSize(center: Point3, radius: number, eye: Point3, pixel: number): number {
  const squared = (center.x - eye.x) ** 2 + (center.y - eye.y) ** 2 + (center.z - eye.z) ** 2 - radius * radius;
  return squared > 0 ? (2 * radius) / (Math.sqrt(squared) * pixel) : Infinity;
}

/** The limits of the live bubbles of one picture. */
export interface LiveLimits {
  /** The sizes at which a bubble becomes live and becomes a picture. The default is `BUBBLE_THRESHOLDS`. */
  readonly thresholds?: ZoomThresholds | undefined;
  /** The largest count of live bubbles. The default is `BUBBLE_MOST`. */
  readonly most?: number | undefined;
}

/**
 * This function gives the names of the bubbles that are live. `sizes` has the size of each bubble in the picture, in CSS pixels.
 * `was` has the bubbles that are live before the call.
 *
 * - A bubble becomes live at `open`, and a live bubble stays live to `close`.
 * - When more bubbles than `most` are large, the largest of them are live. A live bubble counts as larger, by the same hold.
 */
export function liveBubbles(sizes: ReadonlyMap<string, number>, was: ReadonlySet<string> = new Set(), limits: LiveLimits = {}): ReadonlySet<string> {
  const { thresholds = BUBBLE_THRESHOLDS, most = BUBBLE_MOST } = limits;
  const { open } = thresholds;
  const close = Math.min(thresholds.close, open);
  const hold = open / close;
  const large: { readonly record: string; readonly rank: number }[] = [];
  for (const [record, size] of sizes) {
    const live = was.has(record);
    if (size >= (live ? close : open)) large.push({ record, rank: live ? size * hold : size });
  }
  if (large.length > most) large.sort((a, b) => (a.rank === b.rank ? 0 : b.rank - a.rank));
  return new Set(large.slice(0, Math.max(most, 0)).map(({ record }) => record));
}

import { box3Corners, cross3, length3, ORIGIN3, scalePoint3, type Point3 } from "@mark1russell7/layout-contract";
import type { StageExtent } from "../extent.ts";
import type { StageTheme } from "../theme.ts";

/** The colors of the marks that move around a ball. Each color is a CSS hex color. */
export interface OrbitTheme extends StageTheme {
  /** The color of a satellite in orbit. */
  readonly satellite: string;
  /** The color of a satellite that landed. */
  readonly landed: string;
  /** The colors of the comets, in turn. The list has 1 color or more. With an empty list, each comet has the color `satellite`. */
  readonly trail: readonly string[];
  readonly cup: string;
  /** The color of the satellites or the cups of the record under the pointer. */
  readonly hovered: string;
  /** The color of the satellites or the cups of the selected record. */
  readonly selected: string;
}

/** An anchor: a point on the ball with a record and a count. */
export interface OrbitAnchor<P> {
  readonly record: string;
  /** A point on the ball, or in its direction: only the direction counts. */
  readonly at: Point3;
  /** The count of satellites (or of cups) of the anchor. 0 gives none. */
  readonly count: number;
  readonly value: P;
}

/** The directions of an anchor. `up` goes out of the ball, and `east` and `north` go along its surface. Each direction has the length 1. */
export interface AnchorFrame {
  readonly up: Point3;
  readonly east: Point3;
  readonly north: Point3;
}

/** The render order of the marks around a ball. They come after each layer of a globe, so no layer of the globe shows through them. */
export const ORBIT_ORDER = 8;

/** The time in which a group of marks grows or shrinks most of the way, in seconds. */
export const GROW_TIME = 0.14;

/**
 * This function gives the directions of an anchor. The axis `y` of the stage goes to the north pole of the ball.
 * An anchor on that axis has no east, so its east is the axis `x`. The function throws a `RangeError` for a point with no direction.
 */
export function anchorFrame(at: Point3): AnchorFrame {
  const length = length3(at);
  if (!(length > 0) || !Number.isFinite(length)) throw new RangeError(`The point of an anchor is (${at.x}, ${at.y}, ${at.z}). It has no direction from the center of the ball.`);
  const up = scalePoint3(at, 1 / length);
  const flat = cross3({ x: 0, y: 1, z: 0 }, up);
  const wide = length3(flat);
  const east = wide > 1e-9 ? scalePoint3(flat, 1 / wide) : { x: 1, y: 0, z: 0 };
  return { up, east, north: cross3(up, east) };
}

/** This function gives a size that is a number more than 0. It throws a `RangeError` for a different value. `name` is the name of the size in the message. */
export function sizeOf(name: string, value: number): number {
  if (!(value > 0) || !Number.isFinite(value)) throw new RangeError(`The ${name} is ${value}. It is a number more than 0.`);
  return value;
}

/** This function gives a count that is a whole number of `least` or more. It throws a `RangeError` for a different value. `name` is the name of the count in the message. */
export function countOf(name: string, value: number, least: number = 0): number {
  if (!Number.isInteger(value) || value < least) throw new RangeError(`The ${name} is ${value}. It is a whole number of ${least} or more.`);
  return value;
}

/**
 * This function gives the extent of the marks around a ball: the box of the ball and of the marks. The camera stays out of the ball.
 * `reach` is the largest distance of a mark from the center of the ball.
 */
export function orbitExtent(radius: number, reach: number): StageExtent {
  const half = Math.max(radius, reach);
  return { center: ORIGIN3, corners: box3Corners({ x: -half, y: -half, z: -half, w: half * 2, h: half * 2, d: half * 2 }), surface: radius, minDistance: radius * 1.005 };
}

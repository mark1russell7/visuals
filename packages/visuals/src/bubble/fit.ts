import type { Point3 } from "@mark1russell7/layout-contract";
import type { StageExtent } from "../extent.ts";
import { cameraPosition, turnBetween, type Place } from "../view.ts";

/** The height of the floor of a bubble below its center, as a part of the radius. */
export const BUBBLE_FLOOR = 0.45;

/** The part of the radius of a bubble that its content fills. The space around it keeps the content off the glass. */
export const BUBBLE_FILL = 0.92;

/**
 * The way from the space of the scene in a bubble to the space of the scene around it. It has one scale and one move, and no turn.
 * The point `inner` of the scene in the bubble is at the point `outer`, the center of the ball.
 */
export interface BubbleSpace {
  /** The length in the outer scene of one unit of the inner scene. */
  readonly scale: number;
  /** The center of the ball, in the space of the inner scene. */
  readonly inner: Point3;
  /** The center of the ball, in the space of the outer scene. */
  readonly outer: Point3;
  /** The radius of the ball, in the unit of the inner scene. */
  readonly radius: number;
  /** The height of the floor, in the space of the inner scene. The lowest point of the content is on it. */
  readonly floor: number;
}

/** This function gives the points that an extent fills: the corners of the box of its corners, and six points of its ball. */
function pointsOf({ corners, center, surface = 0 }: StageExtent): readonly Point3[] {
  const points: Point3[] = [];
  if (corners.length > 0) {
    const low = { x: Infinity, y: Infinity, z: Infinity };
    const high = { x: -Infinity, y: -Infinity, z: -Infinity };
    for (const { x, y, z } of corners) {
      low.x = Math.min(low.x, x);
      low.y = Math.min(low.y, y);
      low.z = Math.min(low.z, z);
      high.x = Math.max(high.x, x);
      high.y = Math.max(high.y, y);
      high.z = Math.max(high.z, z);
    }
    for (const x of [low.x, high.x]) for (const y of [low.y, high.y]) for (const z of [low.z, high.z]) points.push({ x, y, z });
  }
  if (surface > 0) for (const way of [-surface, surface]) points.push({ ...center, x: center.x + way }, { ...center, y: center.y + way }, { ...center, z: center.z + way });
  return points;
}

/**
 * This function puts a scene in a ball: the content is on the flat floor, and it is as large as the glass permits.
 * An extent with no size gets a ball with the radius 1 around its center.
 */
export function bubbleSpace(extent: StageExtent, ball: { readonly center: Point3; readonly radius: number }): BubbleSpace {
  const points = pointsOf(extent);
  const span = (axis: "x" | "y" | "z"): readonly [low: number, high: number] =>
    points.length === 0 ? [extent.center[axis], extent.center[axis]] : [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))];
  const [left, right] = span("x");
  const [floor] = span("y");
  const [back, front] = span("z");
  const middle = { x: (left + right) / 2, z: (back + front) / 2 };
  // For a ball with the radius 1: each point goes out from the middle of the floor until it touches the ball that the content fills.
  let scale = Infinity;
  for (const point of points) {
    const y = point.y - floor;
    const squared = (point.x - middle.x) ** 2 + y * y + (point.z - middle.z) ** 2;
    if (squared > 0) scale = Math.min(scale, (y * BUBBLE_FLOOR + Math.sqrt(y * y * BUBBLE_FLOOR ** 2 + squared * (BUBBLE_FILL ** 2 - BUBBLE_FLOOR ** 2))) / squared);
  }
  if (!Number.isFinite(scale) || !(scale > 0)) scale = 1;
  return { scale: scale * ball.radius, inner: { x: middle.x, y: floor + BUBBLE_FLOOR / scale, z: middle.z }, outer: ball.center, radius: 1 / scale, floor };
}

/** This function gives a point of the scene in a bubble as a point of the scene around it. */
export function outerPoint({ scale, inner, outer }: BubbleSpace, point: Point3): Point3 {
  return { x: outer.x + (point.x - inner.x) * scale, y: outer.y + (point.y - inner.y) * scale, z: outer.z + (point.z - inner.z) * scale };
}

/** This function gives a point of the scene around a bubble as a point of the scene in it. */
export function innerPoint({ scale, inner, outer }: BubbleSpace, point: Point3): Point3 {
  return { x: inner.x + (point.x - outer.x) / scale, y: inner.y + (point.y - outer.y) / scale, z: inner.z + (point.z - outer.z) / scale };
}

/** This function gives the place of a camera of the inner scene as a place in the outer scene. The two cameras show the same picture of the content. */
export function outerPlace(space: BubbleSpace, place: Place): Place {
  return { ...place, target: outerPoint(space, place.target), distance: place.distance * space.scale };
}

/** This function gives the place of the same camera with a different distance to its target. The target moves along the sight line, so the picture stays the same. */
export function sameEye(place: Place, distance: number): Place {
  const eye = cameraPosition(place.target, place, place.distance);
  const part = place.distance > 0 ? 1 - distance / place.distance : 0;
  const { x, y, z } = place.target;
  return { ...place, target: { x: x + (eye.x - x) * part, y: y + (eye.y - y) * part, z: z + (eye.z - z) * part }, distance };
}

/** The time of the flight into a bubble and of the flight back, in milliseconds. */
export const FLIGHT_TIME = 700;

/**
 * This function gives the place at a part of a flight between a scene and a bubble in it. `part` goes from 0 to 1.
 *
 * The distance changes by an equal factor for each equal step, so the zoom has one speed in the picture.
 * The target moves with the distance. Thus the bubble goes to the middle of the picture and does not leave the picture on the way.
 */
export function flightPlace(from: Place, to: Place, part: number): Place {
  if (part <= 0) return from;
  if (part >= 1) return to;
  const zooms = from.distance > 0 && to.distance > 0;
  const distance = zooms ? from.distance * (to.distance / from.distance) ** part : from.distance + (to.distance - from.distance) * part;
  const way = from.distance - to.distance;
  // Two places at almost the same distance have a flight with no zoom. The target then moves with the time.
  const moved = Math.abs(way) > 1e-6 * Math.max(from.distance, to.distance) ? (from.distance - distance) / way : part;
  const between = (a: number, b: number): number => a + (b - a) * moved;
  return {
    target: { x: between(from.target.x, to.target.x), y: between(from.target.y, to.target.y), z: between(from.target.z, to.target.z) },
    polar: from.polar + (to.polar - from.polar) * part,
    azimuth: from.azimuth + turnBetween(from.azimuth, to.azimuth) * part,
    distance,
  };
}

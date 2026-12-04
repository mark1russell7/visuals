import { distance3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import { rayBall } from "../globe/space.ts";

/** A small mark that a ray can find: its center and its radius. A mark with the radius 0 is not there. */
export interface PickMark {
  readonly center: Point3;
  readonly radius: number;
}

/** The mark that a ray found: its index in the list, and its distance from the start of the ray. */
export interface PickFound {
  readonly index: number;
  readonly distance: number;
}

/** The pick radius of a small mark on the screen, in CSS pixels. */
export const ORBIT_PICK_RADIUS = 12;

/**
 * This function gives the angle of one CSS pixel of a picture at its middle, in radians.
 * `fieldOfView` is the vertical angle of the picture in degrees, and `height` is its height in CSS pixels.
 */
export function pixelAngleOf(fieldOfView: number, height: number): number {
  return (2 * Math.tan((fieldOfView * Math.PI) / 360)) / Math.max(height, 1);
}

/**
 * This function gives the nearest of the small marks that a ray finds. The marks are around a ball whose center is the origin.
 *
 * - `direction` has the length 1.
 * - `margin` is the smallest radius of a mark, as an angle at the start of the ray in radians. Thus a far mark is as easy to find as a near mark.
 * - `radius` is the radius of the ball. A mark that the ball hides from the start of the ray gives no pick.
 */
export function nearestMark(origin: Point3, direction: Point3, marks: readonly PickMark[], margin: number, radius: number): PickFound | undefined {
  let found: PickFound | undefined;
  for (let index = 0; index < marks.length; index += 1) {
    const mark = marks[index];
    if (mark === undefined || !(mark.radius > 0)) continue;
    const to = subtractPoints3(mark.center, origin);
    const along = to.x * direction.x + to.y * direction.y + to.z * direction.z;
    if (!(along > 0) || (found !== undefined && along >= found.distance)) continue;
    const away = to.x * to.x + to.y * to.y + to.z * to.z - along * along;
    const reach = Math.max(mark.radius, margin * along);
    if (away > reach * reach) continue;
    // The ball hides a mark when the line from the start of the ray to the mark goes through the ball first.
    const far = Math.sqrt(to.x * to.x + to.y * to.y + to.z * to.z);
    const wall = rayBall(origin, scalePoint3(to, 1 / far), radius);
    if (wall !== undefined && distance3(origin, wall) < far) continue;
    found = { index, distance: along };
  }
  return found;
}

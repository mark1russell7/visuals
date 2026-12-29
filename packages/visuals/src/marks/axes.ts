import { cross3, dot3, length3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";

/** This function gives a unit vector in the direction of a vector, or `undefined` for a vector with no length. */
export function unitVector(vector: Point3): Point3 | undefined {
  const length = length3(vector);
  return length > 1e-9 && Number.isFinite(length) ? scalePoint3(vector, 1 / length) : undefined;
}

/**
 * This function gives the axes of a solid along a direction: the direction, the side and the direction out.
 * The direction out is as near to `out` as possible. A direction parallel to `out` gets a different direction out.
 */
export function axesAlong(along: Point3, out: Point3): readonly [Point3, Point3, Point3] {
  const x = unitVector(along) ?? { x: 1, y: 0, z: 0 };
  for (const hint of [out, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }]) {
    const z = unitVector(subtractPoints3(hint, scalePoint3(x, dot3(hint, x))));
    if (z !== undefined) return [x, cross3(z, x), z];
  }
  return [x, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
}

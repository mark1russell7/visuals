import { addPoints3, distance3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";

/** This function gives the distance of each point of a path from its first point, along the path. The last value is the length of the path. */
export function pathStarts(points: readonly Point3[]): readonly number[] {
  let length = 0;
  return points.map((point, index) => {
    const before = points[index - 1];
    if (before !== undefined) length += distance3(before, point);
    return length;
  });
}

/**
 * This function gives the segment of a path at a distance from its start, and the part of that segment from 0 to 1.
 * `starts` comes from `pathStarts`. A distance out of the path gives the nearest end. A segment with no length gives the part 0.
 */
export function pathPart(starts: readonly number[], distance: number): { readonly segment: number; readonly part: number } {
  let segment = 0;
  while (segment < starts.length - 2 && distance >= (starts[segment + 1] ?? Infinity)) segment += 1;
  const start = starts[segment] ?? 0;
  const span = (starts[segment + 1] ?? start) - start;
  return { segment, part: span > 0 ? Math.min(Math.max((distance - start) / span, 0), 1) : 0 };
}

/** This function gives the point between two points. The part 0 gives `from`, and the part 1 gives `to`. */
export function pointBetween3(from: Point3, to: Point3, part: number): Point3 {
  return part === 1 ? to : addPoints3(from, scalePoint3(subtractPoints3(to, from), part));
}

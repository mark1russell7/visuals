import { addPoints3, dot3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import type { LinkMark, Mark, PointMark, RunMark } from "./mark.ts";
import { pathPart, pathStarts, pointBetween3 } from "./path.ts";

/** The largest count of the cubes of one edge when the options give none. */
export const CUBES_MOST = 48;

/** The options of the cube form of marks. */
export interface CubeOptions {
  /** The side of the cube of a node with no size, in the unit of the space. The default is 1/16 of the largest side of the space of the marks. */
  readonly size?: number | undefined;
  /** The side of the cubes of a link, in the unit of the space. The default is a quarter of the side of a node. */
  readonly edge?: number | undefined;
  /** The space between two cubes of an edge, as a part of their side. The default is 1. */
  readonly gap?: number | undefined;
  /** The largest count of the cubes of one edge. A longer edge has more space between its cubes. The default is `CUBES_MOST`. */
  readonly most?: number | undefined;
}

/** One cube. Its axes are `along`, `up` and the cross product of the two. */
export interface Cube {
  readonly center: Point3;
  readonly side: number;
  /** The unit vector out of the surface below the cube. */
  readonly up: Point3;
  /** The unit vector along the edge. It has a right angle to `up`. */
  readonly along: Point3;
}

/** The cube form of one mark. A node is one cube that stands on its surface, and an edge is a row of small cubes. */
export interface CubeForm {
  /** The mark. The cube form changes nothing in it, so the record, the level and the label are the same as in each other form. */
  readonly mark: PointMark | RunMark | LinkMark;
  readonly cubes: readonly Cube[];
  /** The place of the label: above the cube of a node, or above the middle of an edge. */
  readonly anchor: Point3;
}

const UP: Point3 = { x: 0, y: 1, z: 0 };
/** This function gives a vector with the length 1, or `undefined` for a vector with no direction. */
function unit(vector: Point3): Point3 | undefined {
  const length = Math.hypot(vector.x, vector.y, vector.z);
  return length > 1e-12 && Number.isFinite(length) ? scalePoint3(vector, 1 / length) : undefined;
}
/** This function gives the part of a vector that has a right angle to a unit vector, with the length 1. */
const across = (vector: Point3, to: Point3): Point3 | undefined => unit(subtractPoints3(vector, scalePoint3(to, dot3(vector, to))));

/** This function gives a cube with a direction. A direction that is the same as `up` gives a different axis. */
function cubeAt(center: Point3, side: number, up: Point3, direction: Point3): Cube {
  const top = unit(up) ?? UP;
  const along = across(direction, top) ?? across({ x: 1, y: 0, z: 0 }, top) ?? across({ x: 0, y: 0, z: 1 }, top)!;
  return { center, side, up: top, along };
}

/** This function gives the cubes of a row along a path. The space between them is equal, and the row has a minimum of one cube. */
export function cubesAlong(path: readonly Point3[], side: number, options: Pick<CubeOptions, "gap" | "most"> & { readonly up?: Point3 | undefined } = {}): readonly Cube[] {
  const [first] = path;
  if (first === undefined || !(side > 0)) return [];
  const { gap = 1, most = CUBES_MOST, up = UP } = options;
  const starts = pathStarts(path);
  const length = starts[starts.length - 1]!;
  const count = Math.max(Math.min(Math.floor(length / (side * (1 + Math.max(gap, 0)))), Math.floor(most)), 1);
  return Array.from({ length: count }, (_none, at) => {
    const { segment, part } = pathPart(starts, ((at + 0.5) * length) / count);
    const from = path[segment]!;
    const to = path[segment + 1] ?? from;
    return cubeAt(pointBetween3(from, to, part), side, up, subtractPoints3(to, from));
  });
}

/** This function gives the largest side of the box around the points of the marks. */
function spanOf(marks: readonly Mark[]): number {
  const [low, high]: [number[], number[]] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const mark of marks) {
    const points = mark.type === "point" ? [mark.frame.at] : mark.type === "run" ? mark.path.map(({ at }) => at) : mark.type === "link" ? [mark.from.at, mark.to.at] : [];
    for (const { x, y, z } of points) {
      [x, y, z].forEach((value, axis) => {
        low[axis] = Math.min(low[axis]!, value);
        high[axis] = Math.max(high[axis]!, value);
      });
    }
  }
  return Math.max(...high.map((value, axis) => value - low[axis]!), 0);
}

/**
 * This function gives the cube form of each node and of each edge in a list of marks. A field and a meter have no cube form.
 *
 * - A point is a node: one cube that stands on its surface. Its side is the size of the mark.
 * - A run is an edge on a surface: a row of cubes with the width of the run.
 * - A link is an edge between two nodes: a row of cubes from the side of one cube to the side of the other cube.
 */
export function cubeForms(marks: readonly Mark[], options: CubeOptions = {}): readonly CubeForm[] {
  const size = options.size ?? (spanOf(marks) / 16 || 1);
  const edge = options.edge ?? size / 4;
  const nodes = new Map<string, Cube>();
  for (const mark of marks) {
    if (mark.type !== "point") continue;
    const side = mark.size !== undefined && mark.size > 0 ? mark.size : size;
    const out = unit(mark.frame.out) ?? UP;
    nodes.set(mark.record, cubeAt(addPoints3(mark.frame.at, scalePoint3(out, side / 2)), side, out, { x: 1, y: 0, z: 0 }));
  }
  const row = (mark: RunMark | LinkMark, path: readonly Point3[], side: number, up: Point3 | undefined): readonly CubeForm[] => {
    const cubes = cubesAlong(path, side, { ...options, up });
    const middle = cubes[Math.floor(cubes.length / 2)];
    return middle === undefined ? [] : [{ mark, cubes, anchor: addPoints3(middle.center, scalePoint3(middle.up, middle.side)) }];
  };
  return marks.flatMap((mark): readonly CubeForm[] => {
    if (mark.type === "point") {
      const cube = nodes.get(mark.record)!;
      return [{ mark, cubes: [cube], anchor: addPoints3(cube.center, scalePoint3(cube.up, cube.side / 2)) }];
    }
    if (mark.type === "run") {
      const side = mark.width > 0 ? mark.width : edge;
      return row(mark, mark.path.map(({ at, out }) => addPoints3(at, scalePoint3(out, side / 2))), side, mark.path[0]?.out);
    }
    if (mark.type !== "link") return [];
    const [from, to] = [nodes.get(mark.from.record), nodes.get(mark.to.record)];
    const [start, end] = [from?.center ?? mark.from.at, to?.center ?? mark.to.at];
    const way = subtractPoints3(end, start);
    const length = Math.hypot(way.x, way.y, way.z);
    // The row starts and ends at the sides of the two cubes. Two cubes that touch have one cube of the edge between them.
    const [near, far] = [(from?.side ?? 0) / 2, length - (to?.side ?? 0) / 2];
    const at = (distance: number): Point3 => pointBetween3(start, end, length > 0 ? distance / length : 0);
    return row(mark, far > near ? [at(near), at(far)] : [at((near + far) / 2)], edge, from?.up);
  });
}

import type { Point, Rect } from "@mark1russell7/layout-contract";

/** A point of the picture before the division by its depth. The depth is positive for a point in front of the camera. The point is in front of the near plane when `z` is at least `-w`. */
interface Clip {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

/** This function gives the product of two matrices. Each matrix has 16 numbers, one column after the other. */
function product(a: ArrayLike<number>, b: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let at = 0; at < 4; at += 1) sum += (a[at * 4 + row] ?? 0) * (b[column * 4 + at] ?? 0);
      out.push(sum);
    }
  }
  return out;
}

/**
 * This function gives the 16 numbers of the CSS function `matrix3d` that puts an element flat on the floor of a stage.
 * It gives `undefined` when a corner of the element is behind the camera or nearer than its near plane.
 *
 * - `box` is the rectangle of the element on the floor: `x` and `w` along the axis x, `y` and `h` along the axis z. `level` is the height of the floor.
 * - `unit` is the length of one CSS pixel of the element, in the unit of the stage.
 * - `view` and `projection` are the matrices of the camera, as `screenPoint` uses them. `width` and `height` are the size of the picture, in CSS pixels.
 * - The element has its top left corner at the top left corner of the picture, and `transform-origin: 0 0`.
 *
 * The browser then draws the element as the camera sees the floor. The element stays HTML: a person selects its text and uses its links.
 */
export function floorMatrix(
  box: Rect,
  level: number,
  unit: number,
  view: ArrayLike<number>,
  projection: ArrayLike<number>,
  width: number,
  height: number,
): readonly number[] | undefined {
  const all = product(projection, view);
  const clip = (x: number, y: number, z: number, w: number): Clip => {
    const row = (at: number): number => (all[at] ?? 0) * x + (all[at + 4] ?? 0) * y + (all[at + 8] ?? 0) * z + (all[at + 12] ?? 0) * w;
    return { x: row(0), y: row(1), z: row(2), w: row(3) };
  };
  for (const x of [box.x, box.x + box.w]) for (const z of [box.y, box.y + box.h]) {
      const corner = clip(x, level, z, 1);
      // A corner behind the camera, or nearer than the near plane, gives no picture: the quad would be huge.
      if (!(corner.w > 0 && corner.z >= -corner.w)) return undefined;
    }
  const start = clip(box.x, level, box.y, 1);
  // One column of the matrix: the change of the picture for one CSS pixel along an axis of the element, or the corner of the element.
  const column = (part: Clip): number[] => [((part.x + part.w) / 2) * width, ((part.w - part.y) / 2) * height, 0, part.w].map((value) => value / start.w);
  return [...column(clip(unit, 0, 0, 0)), ...column(clip(0, 0, unit, 0)), 0, 0, 1, 0, ...column(start)];
}

/** This function gives the point of the picture for a point of the element that has the matrix of `floorMatrix`. Each length is in CSS pixels. */
export function floorPoint(matrix: readonly number[], x: number, y: number): Point {
  const row = (at: number): number => (matrix[at] ?? 0) * x + (matrix[at + 4] ?? 0) * y + (matrix[at + 12] ?? 0);
  const depth = row(3);
  return { x: row(0) / depth, y: row(1) / depth };
}

import { floorPoint } from "./matrix.ts";

/** The default height of a panel in the picture below which the panel shows its far line, in CSS pixels. */
export const FLOOR_FAR = 120;

/** The scale of the text below which a person cannot read a panel. A short panel with a larger text thus keeps its content. */
const READ_SCALE = 0.6;

/**
 * This function tells if the camera is too far to read a panel.
 * The height of the panel in the picture is then below `least`, and its text has less than 0.6 of its size.
 *
 * - `matrix` is the result of `floorMatrix`. `width` and `height` are the size of the element of the panel, in its own CSS pixels.
 * - The height in the picture is the length of the line from the middle of the top edge to the middle of the bottom edge.
 */
export function isFloorFar(matrix: readonly number[], width: number, height: number, least: number): boolean {
  const top = floorPoint(matrix, width / 2, 0);
  const bottom = floorPoint(matrix, width / 2, height);
  const seen = Math.hypot(bottom.x - top.x, bottom.y - top.y);
  return seen < least && seen < height * READ_SCALE;
}

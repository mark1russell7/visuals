import type { Mark } from "./mark.ts";
import { DIRECTION_TOLERANCE, markProbe } from "./probe.ts";

export { DIRECTION_TOLERANCE };

/**
 * These are the codes of the faults of a mark:
 * - `type`: the type of the mark is not known. A list from a later version of a producer can have a new type.
 * - `level`: the level of the mark is not known.
 * - `name`: a record name or the kind is empty.
 * - `label`: the label is empty, or it has more than one line.
 * - `number`: a number is not finite.
 * - `direction`: a direction is not a unit vector.
 * - `angle`: the column step of a field is not at a right angle to the direction out of its plane.
 * - `size`: a size, a width or a cell is not more than 0.
 * - `grid`: the number of the columns or of the rows of a field is not a whole number of 1 or more.
 * - `values`: a field does not have one value for each cell.
 * - `scale`: the `min` of the scale of a field is not less than its `max`.
 * - `path`: a run has fewer than 2 points.
 */
export const MARK_FAULT_CODES: readonly ["type", "level", "name", "label", "number", "direction", "angle", "size", "grid", "values", "scale", "path"] = [
  "type",
  "level",
  "name",
  "label",
  "number",
  "direction",
  "angle",
  "size",
  "grid",
  "values",
  "scale",
  "path",
];

/** A code of a fault of a mark. */
export type MarkFaultCode = (typeof MARK_FAULT_CODES)[number];

/** One fault of a mark of a list. */
export interface MarkFault {
  readonly code: MarkFaultCode;
  /** The index of the mark in the list. */
  readonly index: number;
  /** The record name of the mark. */
  readonly record: string;
  /** The part of the mark with the fault, for example `path[2].out`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of a list of marks, in the sequence of the list. A list with no fault gives an empty list.
 * It examines the values that the types do not hold: finite numbers, unit vectors, sizes, the grid of a field and the names.
 * A producer of marks uses it as a gate in its tests, and a viewer uses it on a list that it did not make.
 * It does not examine the form of a mark: read a list from JSON through a schema first.
 */
export function checkMarks(marks: readonly Mark[]): readonly MarkFault[] {
  const faults: MarkFault[] = [];
  marks.forEach((mark, index) => {
    const fault = (code: MarkFaultCode, part: string, message: string): void => {
      faults.push({ code, index, record: mark.record, part, message });
    };
    const { finite, point, frame, face, positive, count, base } = markProbe(fault);
    base(mark);

    switch (mark.type) {
      case "point":
        frame("frame", mark.frame);
        if (mark.size !== undefined) positive("size", mark.size);
        break;
      case "run":
        if (mark.path.length < 2) fault("path", "path", `the path has ${String(mark.path.length)} points, and a run needs 2 or more`);
        mark.path.forEach((step, at) => frame(`path[${String(at)}]`, step));
        positive("width", mark.width);
        break;
      case "link":
        for (const [name, end] of [
          ["from", mark.from],
          ["to", mark.to],
        ] as const) {
          if (end.record === "") fault("name", `${name}.record`, `the end ${name} has no record name`);
          point(`${name}.at`, end.at);
        }
        break;
      case "field": {
        face(mark.frame, mark.across);
        positive("cell", mark.cell);
        const hasColumns = count("columns", mark.columns);
        const hasRows = count("rows", mark.rows);
        if (hasColumns && hasRows && mark.values.length !== mark.columns * mark.rows) {
          fault("values", "values", `the field has ${String(mark.values.length)} values, and ${String(mark.columns)} columns of ${String(mark.rows)} rows need ${String(mark.columns * mark.rows)}`);
        }
        // A field can have many cells, so the values give one fault, not one fault for each cell.
        const bad = mark.values.flatMap((value, at) => (value === null || Number.isFinite(value) ? [] : [at]));
        const first = bad[0];
        if (first !== undefined) {
          fault("number", `values[${String(first)}]`, `${String(bad.length)} of the values are not finite numbers, the first is values[${String(first)}]: ${String(mark.values[first])}`);
        }
        const hasMin = finite("scale.min", mark.scale.min);
        const hasMax = finite("scale.max", mark.scale.max);
        if (hasMin && hasMax && mark.scale.min >= mark.scale.max) {
          fault("scale", "scale", `scale.min is not less than scale.max: ${String(mark.scale.min)} and ${String(mark.scale.max)}`);
        }
        break;
      }
      case "meter":
        finite("value", mark.value);
        // A meter with no limit is correct. A list from JSON can have `null` there, and `null` is not a number.
        if (mark.limit !== undefined) finite("limit", mark.limit);
        break;
      default:
        fault("type", "type", `the type is not known: ${String((mark as { readonly type: unknown }).type)}`);
    }
  });
  return faults;
}

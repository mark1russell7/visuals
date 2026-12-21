/** The model of the stage: the marks of the rows. It needs no browser and no three.js. */
import type { Point3 } from "@mark1russell7/layout-contract";
import type { FieldMark, Frame, LinkMark, Mark, PointMark, RunMark } from "../marks/mark.ts";
import { amountIn, itemOf, keyIn, LEVEL_WORDS, levelIn, numberIn, pointIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneFault, SceneRead, SceneRow } from "./rows.ts";
import { recordName, type SceneItem, type SceneModel } from "./shell.ts";

const UP: Point3 = { x: 0, y: 1, z: 0 };

/** The model of the stage. */
export interface MarksModel {
  readonly marks: readonly Mark[];
}

/** This function gives the fault of a row that the shape does not find. */
export const rowFault = (part: string, row: SceneRow, message: string): SceneFault => ({ pointer: `/${part}/${String(row.index)}`, part: `${part}[${String(row.index)}]`, message });

const baseOf = (part: string, row: SceneRow) => ({ record: recordName(part, keyIn(row)), kind: part, level: levelIn(row), label: textIn(row, "label") });

/** This function makes the points of a part. The option `size` gives a width to each point with no width. */
export const pointMarks = (part: string, rows: readonly SceneRow[], size?: number): readonly PointMark[] =>
  rows.map((row) => {
    const own = row.values["size"] === undefined ? size : numberIn(row, "size");
    return { ...baseOf(part, row), type: "point", frame: { at: pointIn(row), out: UP }, ...(own === undefined || own === 0 ? {} : { size: own }) };
  });

/** This function gives the path of a run or a belt from its steps. */
export const pathIn = (steps: readonly SceneRow[] | undefined): readonly Frame[] => (steps ?? []).map((step) => ({ at: pointIn(step), out: UP }));

/** This function makes a field from its cells. The rows of cells go to the front, along the axis z. */
function fieldMark(row: SceneRow, cells: readonly SceneRow[]): FieldMark {
  const columns = numberIn(row, "columns");
  const rows = numberIn(row, "rows");
  const cell = numberIn(row, "cell");
  const values: (number | null)[] = new Array<number | null>(columns * rows).fill(null);
  let min = Infinity;
  let max = -Infinity;
  for (const one of cells) {
    const value = numberIn(one, "value");
    min = Math.min(min, value);
    max = Math.max(max, value);
    // The row step of a mark goes to the back, so the first row of the mark is the last row of the cells.
    values[(rows - 1 - numberIn(one, "row")) * columns + numberIn(one, "column")] = value;
  }
  if (!(max > min)) [min, max] = [Number.isFinite(min) ? min : 0, (Number.isFinite(min) ? min : 0) + 1];
  const at = pointIn(row);
  return { ...baseOf("fields", row), type: "field", frame: { at: { ...at, z: at.z + rows * cell }, out: UP }, across: { x: 1, y: 0, z: 0 }, cell, columns, rows, values, scale: { min, max, unit: textIn(row, "unit") } };
}

/** This function makes the marks of the stage from its rows. */
export function marksModel(parts: SceneRead["parts"]): SceneModel<MarksModel> {
  const { points = [], links = [], runs = [], steps = [], fields = [], cells = [] } = parts;
  const faults: SceneFault[] = [];
  const at = new Map(points.map((row) => [keyIn(row), row]));
  const marks: Mark[] = [...pointMarks("points", points)];
  const items: SceneItem[] = points.map((row) => itemOf("points", row, LEVEL_WORDS[levelIn(row)]));
  for (const row of links) {
    const [from, to] = [at.get(keyIn(row, "from")), at.get(keyIn(row, "to"))];
    // The reader refuses a link to a point that is not there.
    if (from === undefined || to === undefined) continue;
    const end = (point: SceneRow): LinkMark["from"] => ({ record: recordName("points", keyIn(point)), at: pointIn(point) });
    marks.push({ ...baseOf("links", row), type: "link", from: end(from), to: end(to) });
    items.push(itemOf("links", row, `from ${textIn(from, "label")} to ${textIn(to, "label")}`, LEVEL_WORDS[levelIn(row)]));
  }
  const pathOf = rowsBy(steps, "run");
  for (const row of runs) {
    const path = pathIn(pathOf.get(keyIn(row)));
    if (path.length < 2) {
      faults.push(rowFault("runs", row, "the run has fewer than 2 steps"));
      continue;
    }
    marks.push({ ...baseOf("runs", row), type: "run", path, width: numberIn(row, "width") } satisfies RunMark);
    items.push(itemOf("runs", row, LEVEL_WORDS[levelIn(row)]));
  }
  const cellsOf = rowsBy(cells, "field");
  for (const row of fields) {
    const own = cellsOf.get(keyIn(row)) ?? [];
    const outside = own.filter((one) => numberIn(one, "column") >= numberIn(row, "columns") || numberIn(one, "row") >= numberIn(row, "rows"));
    for (const one of outside) faults.push(rowFault("cells", one, "the cell is not in its field"));
    const mark = fieldMark(row, own.filter((one) => !outside.includes(one)));
    marks.push(mark);
    items.push(itemOf("fields", row, own.length === 0 ? "no value" : `values from ${amountIn({ index: 0, values: { value: mark.scale.min } })} to ${amountIn({ index: 0, values: { value: mark.scale.max, unit: mark.scale.unit } })}`));
  }
  return { model: { marks }, items, marks: marks.length, faults };
}

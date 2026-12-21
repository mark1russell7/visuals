/**
 * The sequence of the rows of a table: a sort by one column, and a filter by the words of a person.
 *
 * The functions need no browser. They give the indexes of the rows, so a page keeps the place of each row in its data.
 */
import { isShapeLink, shapeCellText, type ShapeCell, type ShapeTableColumn, type ShapeTablePart } from "./shape-table-model.ts";

/** The sort of the rows of a table: the field of a column, and the direction. */
export interface ShapeTableSort {
  /** The field of the column. A table with no such column keeps the sequence of its rows. */
  readonly field: string;
  /** With `true`, the largest value is the first row. The default is `false`. */
  readonly descending?: boolean | undefined;
}

/** The choice of a person for the rows of a table. */
export interface ShapeTableOrder {
  /** The sort of the rows. With no sort, the rows have the sequence of the data. */
  readonly sort?: ShapeTableSort | undefined;
  /** The words of the filter, with spaces between them. A row stays when each word is in the text of one of its cells. The case is not important. */
  readonly filter?: string | undefined;
}

/** This function compares two texts as a person reads them: "job 9" is before "job 10", and the case is not important. */
const compareTexts = new Intl.Collator("en", { numeric: true, sensitivity: "base" }).compare;

/** This function gives the value of a cell for a sort: a number stays a number, and each other cell has its text. */
const sortValue = (cell: ShapeCell, column: ShapeTableColumn): number | string => (typeof cell === "number" ? cell : shapeCellText(cell, column));

/** This function compares two values of a column. A number is before a text. */
function compareValues(a: number | string, b: number | string): number {
  if (typeof a === "number") return typeof b === "number" ? a - b : -1;
  return typeof b === "number" ? 1 : compareTexts(a, b);
}

/** This function gives the words of a filter in lower case. A filter of spaces has no word. */
const wordsOf = (filter: string | undefined): readonly string[] => (filter ?? "").toLowerCase().split(/\s+/).filter((word) => word !== "");

/**
 * This function gives the indexes of the rows of a part that a table shows, in their sequence.
 *
 * Numbers and times sort by their value, and texts as a person reads them. An empty cell is always at the end.
 * Two rows with equal values keep the sequence of the data.
 * `text` gives the text of a cell for the filter. The default is `shapeCellText`.
 */
export function shapeTableRows(part: ShapeTablePart, order: ShapeTableOrder = {}, text: (cell: ShapeCell, column: ShapeTableColumn) => string = shapeCellText): readonly number[] {
  const words = wordsOf(order.filter);
  const kept: number[] = [];
  part.rows.forEach((row, index) => {
    if (words.length > 0) {
      const cells = part.columns.map((column, at) => text(row[at] ?? null, column).toLowerCase());
      if (!words.every((word) => cells.some((cell) => cell.includes(word)))) return;
    }
    kept.push(index);
  });
  const at = part.columns.findIndex((column) => column.field === order.sort?.field);
  const column = part.columns[at];
  if (column === undefined) return kept;
  const turn = order.sort?.descending === true ? -1 : 1;
  const keys = part.rows.map((row) => {
    const cell = row[at] ?? null;
    return cell === null || (isShapeLink(cell) && cell.text === "") ? undefined : sortValue(cell, column);
  });
  return kept.sort((a, b) => {
    const first = keys[a];
    const second = keys[b];
    if (first === undefined || second === undefined) return Number(first === undefined) - Number(second === undefined) || a - b;
    return turn * compareValues(first, second) || a - b;
  });
}

/**
 * This function gives the sort after a person uses the head of a column.
 * The first use puts the smallest value first, the second use puts the largest value first, and the third use gives the sequence of the data.
 */
export function nextShapeTableSort(sort: ShapeTableSort | undefined, field: string): ShapeTableSort | undefined {
  if (sort?.field !== field) return { field };
  return sort.descending === true ? undefined : { field, descending: true };
}

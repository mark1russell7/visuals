import { chartElements, setAttribute as set } from "./dom.ts";
import { shapeCellText, tableOf, type ShapeCell, type ShapeTable, type ShapeTableColumn, type ShapeTablePart } from "./shape-table-model.ts";
import { CHART_WORDS } from "./words.ts";

/** The words of the table of a shape. */
export interface ShapeTableWords {
  /** This function gives the name of the table of one part, from the name of the view and the title of the part. */
  readonly item: (name: string, title: string) => string;
  /** The text of data with no row. */
  readonly empty: string;
  /** This function gives the text of data that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words of the table of a shape. */
export const SHAPE_TABLE_WORDS: ShapeTableWords = {
  item: CHART_WORDS.item,
  empty: CHART_WORDS.empty,
  fault: (message) => `The data has a fault: ${message}.`,
};

/** The parts of the view of a table that change with the data. */
export interface ShapeTableLook {
  /** The id of the shape of the data, for example `time-series`. A look with no shape keeps the shape of the view. */
  readonly shape?: string | undefined;
  /** The name of the table for a person who does not see it. A look with no name keeps the name of the view. */
  readonly label?: string | undefined;
}

/** The options of the view of the table of a shape. */
export interface ShapeTableOptions {
  /** The id of the shape of the data: a key of `SHAPE_TABLES`. */
  readonly shape: string;
  /** The data of the shape, for example the same data that the chart has. */
  readonly data: unknown;
  /** The name of the table for a person who does not see it, for example "The requests of each day". */
  readonly label: string;
  /** This function gives the text of a cell, for example with a unit or in a local time. With `undefined`, the cell has the text of `shapeCellText`. */
  readonly cell?: ((value: ShapeCell, column: ShapeTableColumn) => string | undefined) | undefined;
  /** The words of the view. The default is `SHAPE_TABLE_WORDS`. */
  readonly words?: Partial<ShapeTableWords> | undefined;
}

/** The view of the table of a shape in a page. It has one table for each part of the shape. */
export interface ShapeTableView {
  /** The element of the view. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the tables that the view shows, with the faults of the data. */
  table(): ShapeTable;
  /** This function sets new data, and optionally a new shape or name. */
  setData(data: unknown, look?: ShapeTableLook): void;
  /** This function removes the view from the page. */
  dispose(): void;
}

/**
 * This function makes the table view of the data of a shape in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * A page shows it next to a chart as its table view, or in the place of a chart that cannot draw. A screen reader reads each number with its row and its column.
 * Data with a fault shows the fault and each row that the view can read.
 * The view writes no inline style and no HTML from the data.
 */
export function createShapeTable(container: HTMLElement, options: ShapeTableOptions): ShapeTableView {
  const { make } = chartElements(container.ownerDocument);
  const words: ShapeTableWords = { ...SHAPE_TABLE_WORDS, ...options.words };
  let { shape, label } = options;
  let table = tableOf(shape, options.data);

  const element = make("div", "visuals-chart visuals-table");
  element.setAttribute("role", "group");
  const message = make("p", "visuals-table-message");
  const parts = make("div", "visuals-table-parts");
  element.append(message, parts);

  /** This function makes the table of a part. The box of the table scrolls, and a keyboard can scroll it. */
  function makePart(part: ShapeTablePart): HTMLElement {
    const head = (text: string, scope: "col" | "row", kind: string): HTMLTableCellElement => {
      const cell = make("th", "visuals-table-head");
      cell.setAttribute("scope", scope);
      cell.setAttribute("data-kind", kind);
      cell.textContent = text;
      return cell;
    };
    const caption = make("caption", "visuals-table-title");
    caption.textContent = part.title;
    const names = make("tr", "visuals-table-names");
    names.append(...part.columns.map((column) => head(column.name, "col", column.kind)));
    const top = make("thead", "visuals-table-top");
    top.append(names);
    const body = make("tbody", "visuals-table-body");
    const lines = part.rows.map((row) => {
      const line = make("tr", "visuals-table-row");
      const cells = part.columns.map((column, at) => {
        const value = row[at] ?? null;
        const text = options.cell?.(value, column) ?? shapeCellText(value, column);
        if (at === 0) return head(text, "row", column.kind);
        const cell = make("td", "visuals-table-cell");
        cell.setAttribute("data-kind", column.kind);
        cell.textContent = text;
        return cell;
      });
      line.append(...cells);
      return line;
    });
    for (const line of lines) body.append(line);
    const grid = make("table", "visuals-table-grid");
    grid.append(caption, top, body);
    const box = make("div", "visuals-table-box");
    box.setAttribute("role", "region");
    box.setAttribute("tabindex", "0");
    box.setAttribute("aria-label", words.item(label, part.title));
    box.append(grid);
    return box;
  }

  /** This function shows the tables, and the message for data with a fault or with no row. A part with no row has no table. */
  function draw(): void {
    const filled = table.parts.filter((part) => part.rows.length > 0);
    const fault = table.faults[0];
    set(element, "data-state", fault !== undefined ? "fault" : filled.length === 0 ? "empty" : "ready");
    set(element, "aria-label", label);
    message.hidden = fault === undefined && filled.length > 0;
    message.textContent = fault !== undefined ? words.fault(fault.message) : filled.length === 0 ? words.empty : "";
    parts.replaceChildren(...filled.map(makePart));
  }

  container.append(element);
  draw();
  let on = true;

  return {
    element,
    table: () => table,
    setData(data, look): void {
      shape = look?.shape ?? shape;
      label = look?.label ?? label;
      table = tableOf(shape, data);
      draw();
    },
    dispose(): void {
      if (!on) return;
      on = false;
      element.remove();
    },
  };
}

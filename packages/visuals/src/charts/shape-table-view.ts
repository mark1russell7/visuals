import { chartElements, hasFocus, setAttribute as set, tabStop } from "./dom.ts";
import { PICK_KEYS, markSelected, pickKeys, selectedPart, type ChartSelection } from "./selection.ts";
import { isShapeLink, shapeCellText, tableOf, type ShapeCell, type ShapeLink, type ShapeTable, type ShapeTableColumn, type ShapeTablePart, type ShapeTableSpec } from "./shape-table-model.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";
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

/** One row of the table of a shape: the key of its part, and its cells in the sequence of the columns. */
export interface ShapeTableRow {
  readonly part: string;
  readonly cells: readonly ShapeCell[];
}

/** The options of the view of the table of a shape. */
export interface ShapeTableOptions {
  /** The id of the shape of the data: a key of `SHAPE_TABLES`, or of `specs`. */
  readonly shape: string;
  /** The tables by the id of the shape, for a shape that is not in the registry of splay. The default is `SHAPE_TABLES`. */
  readonly specs?: Readonly<Record<string, ShapeTableSpec>> | undefined;
  /** The data of the shape, for example the same data that the chart has. */
  readonly data: unknown;
  /** The name of the table for a person who does not see it, for example "The requests of each day". */
  readonly label: string;
  /** This function gives the text of a cell, for example with a unit or in a local time. With `undefined`, the cell has the text of `shapeCellText`. */
  readonly cell?: ((value: ShapeCell, column: ShapeTableColumn) => string | undefined) | undefined;
  /** The words of the view. The default is `SHAPE_TABLE_WORDS`. */
  readonly words?: Partial<ShapeTableWords> | undefined;
  /**
   * The selection that the table shares with other viewers. A row with a selected record is highlighted. The index of a row is its place in its part.
   * A click, or Enter or Space on a row, selects its records. With Shift, it adds them. Escape clears the selection, and the arrow keys go through the rows.
   */
  readonly selection?: ChartSelection<ShapeTableRow> | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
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

/** This function tells if an event of a row starts in a link of a cell. A link keeps its own click and its own Enter key. */
const inLink = (event: Event): boolean => {
  const target = event.target as { closest?: (selector: string) => unknown } | null;
  return typeof target?.closest === "function" && target.closest("a") !== null;
};

/**
 * This function makes the table view of the data of a shape in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * A page shows it next to a chart as its table view, or in the place of a chart that cannot draw. A screen reader reads each number with its row and its column.
 * Data with a fault shows the fault and each row that the view can read.
 * The view writes no inline style and no HTML from the data.
 * A cell of a column of the kind `link` is a link. A link to an other site opens in a new tab, with no access to this page.
 */
export function createShapeTable(container: HTMLElement, options: ShapeTableOptions): ShapeTableView {
  const { make } = chartElements(container.ownerDocument);
  const words: ShapeTableWords = { ...SHAPE_TABLE_WORDS, ...options.words };
  const { selection } = options;
  let { shape, label } = options;
  let table = tableOf(shape, options.data, options.specs);

  const element = make("div", "visuals-chart visuals-table");
  element.setAttribute("role", "group");
  const message = make("p", "visuals-table-message");
  const parts = make("div", "visuals-table-parts");
  element.append(message, parts);

  /** One row of the page with a selection: its element, the key of its part, and the keys of its records. */
  interface Line {
    readonly line: HTMLTableRowElement;
    readonly part: string;
    readonly keys: readonly string[];
  }
  let shown: Line[] = [];

  /** This function shows the selected rows. A screen reader tells a row with only selected records as selected. */
  function showSelection(): void {
    if (selection === undefined) return;
    for (const { line, keys } of shown) {
      const part = selectedPart(selection.model, keys);
      set(line, "aria-selected", String(part === "all"));
      markSelected(line, part);
    }
  }

  /** This function gives the tab stop of a part to one of its rows. Each other row of the part gets the focus from the arrow keys. */
  function stopAt(row: Line, focus: boolean): void {
    tabStop(shown.filter(({ part }) => part === row.part).map(({ line }) => line), row.line, focus);
  }

  /** This function connects a row to the selection. The listeners go with the element of the row. */
  function connect(row: Line, shared: ChartSelection<ShapeTableRow>): void {
    const { line, part, keys } = row;
    line.addEventListener("mousedown", (event) => {
      // A click with Shift selects the text between two rows by default.
      if (event.shiftKey) event.preventDefault();
    });
    line.addEventListener("click", (event) => {
      if (inLink(event)) return;
      // A person who marks a text to copy it does not pick its row.
      if (!event.shiftKey && line.ownerDocument.getSelection?.()?.isCollapsed === false) return;
      stopAt(row, true);
      pickKeys(shared.model, keys, event);
    });
    line.addEventListener("keydown", (event) => {
      if (inLink(event) && event.key === "Enter") return;
      if (event.key === "Escape") shared.model.clear();
      const rows = shown.filter((item) => item.part === part);
      const at = rows.indexOf(row);
      const next = event.key === "ArrowDown" ? rows[at + 1] : event.key === "ArrowUp" ? rows[at - 1] : undefined;
      const pick = event.key === "Enter" || event.key === " ";
      // These keys scroll the page by default.
      if (next !== undefined || pick) event.preventDefault();
      if (next !== undefined) stopAt(next, true);
      if (pick) pickKeys(shared.model, keys, event);
    });
  }

  /** This function makes the link of a cell. A link to an other site opens in a new tab, and it gives no access to this page. */
  function makeLink(link: ShapeLink, text: string): HTMLAnchorElement {
    const anchor = make("a", "visuals-table-link");
    anchor.setAttribute("href", link.href);
    if (/^https?:/i.test(link.href)) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    }
    anchor.textContent = text;
    return anchor;
  }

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
    const lines = part.rows.map((row, index) => {
      const line = make("tr", "visuals-table-row");
      const cells = part.columns.map((column, at) => {
        const value = row[at] ?? null;
        const text = options.cell?.(value, column) ?? shapeCellText(value, column);
        const cell = at === 0 ? head(text, "row", column.kind) : make("td", "visuals-table-cell");
        if (at !== 0) cell.setAttribute("data-kind", column.kind);
        if (isShapeLink(value)) cell.replaceChildren(makeLink(value, text));
        else cell.textContent = text;
        return cell;
      });
      line.append(...cells);
      if (selection !== undefined) {
        const item: Line = { line, part: part.name, keys: selection.keys({ part: part.name, cells: row }, index) };
        shown.push(item);
        connect(item, selection);
      }
      return line;
    });
    for (const line of lines) body.append(line);
    const grid = make("table", "visuals-table-grid");
    grid.append(caption, top, body);
    if (selection !== undefined) {
      grid.setAttribute("role", "grid");
      grid.setAttribute("aria-multiselectable", "true");
      grid.setAttribute("aria-keyshortcuts", PICK_KEYS);
    }
    const box = make("div", "visuals-table-box");
    box.setAttribute("role", "region");
    box.setAttribute("tabindex", "0");
    box.setAttribute("aria-label", words.item(label, part.title));
    box.append(grid);
    return box;
  }

  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("table", options.telemetry);

  /** This function shows the tables, and the message for data with a fault or with no row. A part with no row has no table. */
  function draw(): ChartRenderFacts {
    const filled = table.parts.filter((part) => part.rows.length > 0);
    const fault = table.faults[0];
    const state = fault !== undefined ? "fault" : filled.length === 0 ? "empty" : "ready";
    set(element, "data-state", state);
    set(element, "aria-label", label);
    message.hidden = fault === undefined && filled.length > 0;
    message.textContent = fault !== undefined ? words.fault(fault.message) : filled.length === 0 ? words.empty : "";
    // The tab stop of a part, and the focus, stay at the records of their row. New data makes new rows.
    const stops = shown.filter(({ line }) => line.getAttribute("tabindex") === "0").map(({ line, part: name, keys }) => ({ name, key: keys[0], focus: hasFocus(line) }));
    shown = [];
    parts.replaceChildren(...filled.map(makePart));
    for (const { name } of selection === undefined ? [] : filled) {
      const stop = stops.find((item) => item.name === name);
      const rows = shown.filter((item) => item.part === name);
      const row = rows.find(({ keys }) => stop?.key !== undefined && keys[0] === stop.key) ?? rows[0];
      if (row !== undefined) stopAt(row, stop?.focus === true);
    }
    showSelection();
    return { state, marks: filled.reduce((count, part) => count + part.rows.length, 0) };
  }

  container.append(element);
  render("create", draw);
  const unlisten = selection?.model.listen(showSelection);
  let on = true;

  return {
    element,
    table: () => table,
    setData(data, look): void {
      shape = look?.shape ?? shape;
      label = look?.label ?? label;
      table = tableOf(shape, data, options.specs);
      render("data", draw);
    },
    dispose(): void {
      if (!on) return;
      on = false;
      unlisten?.();
      element.remove();
    },
  };
}

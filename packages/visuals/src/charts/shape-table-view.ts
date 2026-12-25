import { chartElements, giveFocus, hasFocus, setAttribute as set, tabStop } from "./dom.ts";
import { PICK_KEYS, markSelected, pickKeys, selectedPart, type ChartSelection } from "./selection.ts";
import { isShapeLink, shapeCellText, tableOf, type ShapeCell, type ShapeLink, type ShapeTable, type ShapeTableColumn, type ShapeTablePart } from "./shape-table-model.ts";
import { nextShapeTableSort, shapeTableRows, type ShapeTableOrder, type ShapeTableSort } from "./shape-table-order.ts";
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
  /** The name of the field of the filter. */
  readonly filter: string;
  /** This function gives the count of the rows that the filter keeps, of all the rows. */
  readonly found: (kept: number, total: number) => string;
}

/** The English words of the table of a shape. */
export const SHAPE_TABLE_WORDS: ShapeTableWords = {
  item: CHART_WORDS.item,
  empty: CHART_WORDS.empty,
  fault: (message) => `The data has a fault: ${message}.`,
  filter: "Filter the rows",
  found: (kept, total) => `${String(kept)} of ${String(total)} rows`,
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

/** A cell of the table, for a page that makes its content. `index` is the place of the row in the data of its part. */
export interface ShapeTableCell {
  readonly value: ShapeCell;
  readonly column: ShapeTableColumn;
  readonly row: ShapeTableRow;
  readonly index: number;
}

/**
 * The layout of a table in a box of 40rem or less. With `scroll`, a table that is wider than its box scrolls in the box.
 * With `cards`, each row is a card, and each cell has the name of its column.
 */
export type ShapeTableNarrow = "scroll" | "cards";

/** The options of the view of the table of a shape. */
export interface ShapeTableOptions {
  /** The id of the shape of the data: a key of `SHAPE_TABLES`, or a shape that `read` knows. */
  readonly shape: string;
  /** The data of the shape, for example the same data that the chart has. */
  readonly data: unknown;
  /** The name of the table for a person who does not see it, for example "The requests of each day". */
  readonly label: string;
  /** This function gives the text of a cell, for example with a unit or in a local time. With `undefined`, the cell has the text of `shapeCellText`. */
  readonly cell?: ((value: ShapeCell, column: ShapeTableColumn) => string | undefined) | undefined;
  /**
   * This function gives the content of a cell, for example a link with a note, a chip or a button. With `undefined`, the cell has its text.
   * The sort and the filter use the value and the text of the cell, so `cell` gives the words that a person can find.
   * A click or a key in a control of the content stays with the control, and it does not select the row.
   */
  readonly content?: ((cell: ShapeTableCell) => Node | undefined) | undefined;
  /** The layout of the table in a narrow box. The default is `scroll`. */
  readonly narrow?: ShapeTableNarrow | undefined;
  /** This function gives the tables of the data of a shape. The default is `tableOf`. Give a different one for a shape that is not in the registry of splay. */
  readonly read?: ((shape: string, data: unknown) => ShapeTable) | undefined;
  /** The words of the view. The default is `SHAPE_TABLE_WORDS`. */
  readonly words?: Partial<ShapeTableWords> | undefined;
  /**
   * The selection that the table shares with other viewers. A row with a selected record is highlighted. The index of a row is its place in its part.
   * A click, or Enter or Space on a row, selects its records. With Shift, it adds them. Escape clears the selection, and the arrow keys go through the rows.
   */
  readonly selection?: ChartSelection<ShapeTableRow> | undefined;
  /**
   * With `true`, the head of each column is a button that sorts the rows of its table. The first use puts the smallest value first, the second use the largest value.
   * The third use gives the sequence of the data. The default is `false`.
   */
  readonly sortable?: boolean | undefined;
  /** With `true`, the view has a field above the tables. A row stays when each word of the field is in one of its cells. The default is `false`. */
  readonly filterable?: boolean | undefined;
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
  /** This function gives the tables of the data, with the faults of the data. The tables have each row, also a row that the filter hides. */
  table(): ShapeTable;
  /** This function sets new data, and optionally a new shape or name. */
  setData(data: unknown, look?: ShapeTableLook): void;
  /** This function removes the view from the page. */
  dispose(): void;
}

/** The controls of a cell that Enter and Space use. */
const BUTTONS = "button, summary, [role=button]";
/** The fields of a cell. A field uses each key. */
const FIELDS = "input, select, textarea, [contenteditable]";

/** This function tells if an event of a row starts in an element of a cell that the selector gives. */
const startsIn = (event: Event, selector: string): boolean => {
  const target = event.target as { closest?: (selector: string) => unknown } | null;
  return typeof target?.closest === "function" && target.closest(selector) !== null;
};

/** This function tells if a control of a cell uses the click. The click then does not select the row. */
const ownsClick = (event: Event): boolean => startsIn(event, `a, label, ${BUTTONS}, ${FIELDS}`);

/** This function tells if a control of a cell uses the key. A link uses Enter, a button uses Enter and Space, and a field uses each key. */
const ownsKey = (event: KeyboardEvent): boolean =>
  startsIn(event, FIELDS) || (event.key === "Enter" && startsIn(event, `a, ${BUTTONS}`)) || (event.key === " " && startsIn(event, BUTTONS));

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
  const { selection, read = tableOf } = options;
  const cards = options.narrow === "cards";
  let { shape, label } = options;
  let table = read(shape, options.data);

  const element = make("div", "visuals-chart visuals-table");
  element.setAttribute("role", "group");
  if (cards) element.setAttribute("data-narrow", "cards");
  const message = make("p", "visuals-table-message");
  const parts = make("div", "visuals-table-parts");
  const cellText = (value: ShapeCell, column: ShapeTableColumn): string => options.cell?.(value, column) ?? shapeCellText(value, column);

  /** One row of the page: its element, the key of its part, and the keys of its records. A view with no selection has no key. */
  interface Line {
    readonly line: HTMLTableRowElement;
    readonly part: string;
    readonly keys: readonly string[];
  }
  /** The table of one part in the page: its body, the head of each column, and each row of the data. */
  interface Grid {
    readonly part: ShapeTablePart;
    readonly body: HTMLTableSectionElement;
    readonly heads: readonly { readonly field: string; readonly head: HTMLTableCellElement; readonly button: HTMLButtonElement; readonly sign: HTMLElement }[];
    readonly lines: readonly Line[];
  }
  let grids: readonly Grid[] = [];
  /** The rows that the page shows, in their sequence. */
  let shown: readonly Line[] = [];
  /** The sort of each part, by the key of the part. New data keeps it. */
  const sorts = new Map<string, ShapeTableSort>();

  /** The words of the filter. New data keeps them. */
  let query = "";
  /** The field of the filter, with the count of the rows that it keeps. */
  const tools = make("div", "visuals-table-tools");
  const field = make("input", "visuals-table-filter");
  const count = make("span", "visuals-table-count");
  if (options.filterable === true) {
    const name = make("label", "visuals-table-label");
    field.type = "search";
    field.value = query;
    field.setAttribute("autocomplete", "off");
    count.setAttribute("role", "status");
    name.append(words.filter, field);
    tools.append(name, count);
    element.append(tools);
  }
  element.append(message, parts);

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
      if (ownsClick(event)) return;
      // A person who marks a text to copy it does not pick its row.
      if (!event.shiftKey && line.ownerDocument.getSelection?.()?.isCollapsed === false) return;
      stopAt(row, true);
      pickKeys(shared.model, keys, event);
    });
    line.addEventListener("keydown", (event) => {
      if (ownsKey(event)) return;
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

  /** This function puts the rows of a table in the sequence of its sort, with only the rows that the filter keeps. The elements of the rows stay the same. */
  function arrange({ part, body, heads, lines }: Grid): readonly Line[] {
    const sort = sorts.get(part.name);
    const order: ShapeTableOrder = { sort, filter: query };
    const rows = shapeTableRows(part, order, cellText).flatMap((index) => lines[index] ?? []);
    body.replaceChildren(...rows.map(({ line }) => line));
    for (const { field: name, head, sign } of heads) {
      const on = sort?.field === name;
      set(head, "aria-sort", !on ? "none" : sort.descending === true ? "descending" : "ascending");
      sign.textContent = !on ? "" : sort.descending === true ? "\u2193" : "\u2191";
    }
    return rows;
  }

  /** This function arranges the rows of each table, and it tells the count of the rows that the filter keeps. */
  function arrangeAll(): void {
    // A row that moves in the page loses the focus.
    const focus = shown.find(({ line }) => hasFocus(line));
    shown = grids.flatMap(arrange);
    const total = grids.reduce((sum, { lines }) => sum + lines.length, 0);
    tools.hidden = total === 0;
    count.textContent = query.trim() === "" ? "" : words.found(shown.length, total);
    if (selection === undefined) return;
    for (const { part } of grids) {
      const rows = shown.filter((row) => row.part === part.name);
      const stop = rows.find((row) => row === focus) ?? rows.find(({ line }) => line.getAttribute("tabindex") === "0") ?? rows[0];
      if (stop !== undefined) stopAt(stop, stop === focus);
    }
  }

  /** This function records a new sequence of the rows after a person changes the sort or the filter. */
  function reorder(): void {
    render("order", () => {
      arrangeAll();
      return { state: element.getAttribute("data-state") ?? "ready", marks: shown.length };
    });
  }

  /** This function makes the button in the head of a column. The button sorts the table of its part. */
  function makeSort(part: ShapeTablePart, column: ShapeTableColumn, sign: HTMLElement): HTMLButtonElement {
    const button = make("button", "visuals-table-sort");
    button.type = "button";
    sign.setAttribute("aria-hidden", "true");
    button.append(column.name, sign);
    button.addEventListener("click", () => {
      const next = nextShapeTableSort(sorts.get(part.name), column.field);
      if (next === undefined) sorts.delete(part.name);
      else sorts.set(part.name, next);
      reorder();
    });
    return button;
  }

  /** This function gives an element its role in a table. In the layout of the cards, a browser drops the roles that the tags give. */
  function role(part: HTMLElement, name: string): void {
    if (cards) part.setAttribute("role", name);
  }

  /** This function makes the table of a part. The box of the table scrolls, and a keyboard can scroll it. */
  function makePart(part: ShapeTablePart): { readonly box: HTMLElement; readonly grid: Grid } {
    const head = (text: string, scope: "col" | "row", kind: string): HTMLTableCellElement => {
      const cell = make("th", "visuals-table-head");
      cell.setAttribute("scope", scope);
      cell.setAttribute("data-kind", kind);
      cell.textContent = text;
      role(cell, scope === "col" ? "columnheader" : "rowheader");
      return cell;
    };
    const caption = make("caption", "visuals-table-title");
    caption.textContent = part.title;
    const names = make("tr", "visuals-table-names");
    const heads: Grid["heads"][number][] = [];
    names.append(
      ...part.columns.map((column) => {
        const cell = head(column.name, "col", column.kind);
        if (options.sortable !== true) return cell;
        const sign = make("span", "visuals-table-sign");
        const button = makeSort(part, column, sign);
        cell.replaceChildren(button);
        heads.push({ field: column.field, head: cell, button, sign });
        return cell;
      }),
    );
    const top = make("thead", "visuals-table-top");
    top.append(names);
    role(names, "row");
    role(top, "rowgroup");
    const body = make("tbody", "visuals-table-body");
    role(body, "rowgroup");
    const lines = part.rows.map((cells, index): Line => {
      const line = make("tr", "visuals-table-row");
      role(line, "row");
      const row: ShapeTableRow = { part: part.name, cells };
      const made = part.columns.map((column, at) => {
        const value = cells[at] ?? null;
        const text = cellText(value, column);
        const cell = at === 0 ? head(text, "row", column.kind) : make("td", "visuals-table-cell");
        if (at !== 0) {
          cell.setAttribute("data-kind", column.kind);
          role(cell, selection === undefined ? "cell" : "gridcell");
          // The style sheet shows the name of the column in a card.
          if (cards) cell.setAttribute("data-name", column.name);
        }
        const own = options.content?.({ value, column, row, index });
        if (own !== undefined) cell.replaceChildren(own);
        else if (isShapeLink(value)) cell.replaceChildren(makeLink(value, text));
        else cell.textContent = text;
        return cell;
      });
      line.append(...made);
      const item: Line = { line, part: part.name, keys: selection?.keys(row, index) ?? [] };
      if (selection !== undefined) connect(item, selection);
      return item;
    });
    const grid = make("table", "visuals-table-grid");
    grid.append(caption, top, body);
    role(grid, "table");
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
    return { box, grid: { part, body, heads, lines } };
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
    message.hidden = state === "ready";
    message.textContent = fault !== undefined ? words.fault(fault.message) : filled.length === 0 ? words.empty : "";
    // The tab stop of a part, and the focus, stay at the records of their row. New data makes new rows.
    const stops = shown.filter(({ line }) => line.getAttribute("tabindex") === "0").map(({ line, part: name, keys }) => ({ name, key: keys[0], focus: hasFocus(line) }));
    const used = grids.flatMap(({ part, heads }) => heads.filter(({ button }) => hasFocus(button)).map((item) => ({ part: part.name, field: item.field })))[0];
    shown = [];
    const made = filled.map(makePart);
    grids = made.map(({ grid }) => grid);
    arrangeAll();
    parts.replaceChildren(...made.map(({ box }) => box));
    // The button of a column with the focus keeps it: new data makes new heads.
    const head = used && grids.find(({ part }) => part.name === used.part)?.heads.find((item) => item.field === used.field);
    if (head !== undefined) giveFocus(head.button);
    for (const { name } of selection === undefined ? [] : filled) {
      const stop = stops.find((item) => item.name === name);
      const rows = shown.filter((item) => item.part === name);
      const row = rows.find(({ keys }) => stop?.key !== undefined && keys[0] === stop.key) ?? rows[0];
      if (row !== undefined) stopAt(row, stop?.focus === true);
    }
    showSelection();
    return { state, marks: filled.reduce((count, part) => count + part.rows.length, 0) };
  }

  // The field goes with the element of the view, so its listener needs no removal.
  if (options.filterable === true) {
    field.addEventListener("input", () => {
      query = field.value;
      reorder();
    });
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
      table = read(shape, data);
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

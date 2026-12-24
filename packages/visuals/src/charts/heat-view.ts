import { chartElements, followSize, hasFocus, setAttribute as set, tabStop } from "./dom.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { PICK_KEYS, markSelected, pickKeys, selectedPart, selectedText, type ChartSelection, type PickEvent } from "./selection.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";
import { HEAT_WORDS, checkHeat, heatOmissions, heatPicture, heatSet, type HeatCell, type HeatData, type HeatFault, type HeatFormat, type HeatItem, type HeatModel, type HeatScaleOptions, type HeatSet, type HeatWords } from "./heat-model.ts";

/** The parts of the look of a heat map that change with its data: the steps of the scale and the texts. */
export interface HeatLook extends HeatScaleOptions {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the numbers: the values, the legend and the text for a screen reader. */
  readonly format?: HeatFormat | undefined;
}

/** One cell of the data: the names of its row and of its column. It stays the same after new data, and an index does not. */
export interface HeatPick {
  readonly row: string;
  readonly column: string;
}

/** The options of the view of a heat map. */
export interface HeatOptions extends HeatLook {
  /** The name of the chart for a person who does not see it, for example "Jobs of each hour of each day". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: HeatData;
  /** The words of the chart. The default is `HEAT_WORDS`. */
  readonly words?: Partial<HeatWords> | undefined;
  /** This function starts after a person chooses a cell with a pointer or a key, or leaves the chart. A pointer that moves over a cell chooses it. */
  readonly onCell?: ((cell: HeatPick | undefined) => void) | undefined;
  /** This function starts after a person selects a cell: a click or a tap, or Enter or Space on the cell with the focus. */
  readonly onSelect?: ((cell: HeatPick) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A cell with a selected record keeps its color, and each other cell has less color.
   * A click, or Enter or Space on the cell with the focus, selects its records. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<HeatItem> | undefined;
  /**
   * The logger of the warnings about the parts of the options that the chart does not use. Give the logger of the page, for example `diagnostics` of otel-ts.
   * With no logger, the warnings go to otel-ts in Node, and nowhere in a browser.
   */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * The count of the marks of a render is the count of the items of the data. With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a heat map in a page. It has a legend of the steps, the grid of the cells, and a readout of the chosen cell. */
export interface HeatView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): HeatData;
  /** This function gives the faults of the data. The chart draws no cell of data with a fault. */
  faults(): readonly HeatFault[];
  /** This function gives the model of the picture, or `undefined` when the chart has no picture. */
  model(): HeatModel | undefined;
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. A chosen cell that the new data has stays. */
  setData(data: HeatData, look?: HeatLook): void;
  /** This function gives the chosen cell, or `undefined` when no cell is chosen. */
  cell(): HeatPick | undefined;
  /** This function sets the chosen cell from the page. It does not start `onCell`. */
  setCell(cell: HeatPick | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The keys that select the cell with the focus, in the form of the attribute `aria-keyshortcuts`. */
const SELECT_KEYS = "Enter Space";

/** The count of the rows that the keys Page Up and Page Down move. */
const PAGE_ROWS = 5;

/**
 * This function makes the view of a heat map in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The cells are a grid with the names of the rows and of the columns as its heads. Each cell is a stop of the keyboard, and the arrow keys move between the cells.
 * The color of a cell comes from the step of its value. Each color has a different lightness, so a person who does not see each color reads the scale.
 *
 * A cell shows its number when the number fits. A screen reader reads the row, the column and the value of each cell.
 * The view writes no inline style and no HTML from the data.
 */
export function createHeat(container: HTMLElement, options: HeatOptions): HeatView {
  const { make, shape, sign } = chartElements(container.ownerDocument);
  const words: HeatWords = { ...HEAT_WORDS, ...options.words };
  const { onCell, onSelect, selection } = options;
  /** With a function or a selection that gets a pick, a click and the keys select a cell. */
  const picks = onSelect !== undefined || selection !== undefined;
  let data = options.data;
  // The options have each part of the first look.
  let look: HeatLook = options;
  let faults = checkHeat(data);
  let grid: HeatSet = heatSet(data);
  let model: HeatModel | undefined;
  let chosen: number | undefined;
  /** The index of the cell with the tab stop. */
  let stop = 0;
  let cells: HTMLTableCellElement[] = [];
  /** The keys of the records behind each cell. A pair with no item has no record. */
  let records: readonly (readonly string[])[] = [];

  const element = make("div", "visuals-chart visuals-heat");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-heat-plot");
  const table = make("table", "visuals-heat-grid");
  table.setAttribute("role", "grid");
  const message = make("p", "visuals-heat-message");
  /** The picture that measures the texts of the chart. It is not visible. */
  const probe = shape("text", "visuals-chart-tick");
  const meter = shape("svg", "visuals-heat-probe", { "aria-hidden": "true", focusable: "false" });
  meter.append(probe);
  plot.append(table, message, meter);
  const readout = make("p", "visuals-heat-readout");
  // The cell has the same text for a screen reader. A screen reader says it one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, readout);

  /** This function logs the parts of the options that the chart does not use, when they change. */
  const logOmissions = omissionLog("heat", options.logger);

  /** The state of the data: data with a fault and data with no item have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : data.cells.length === 0 ? "empty" : "ready");

  /** This function records each render: one span and one point of each metric. */
  const render = renderTelemetry("heat", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.cells.length });

  /** This function gives the measure of the texts for one picture. A font that loads later changes the widths, so each picture measures again. */
  function measureTexts(): (text: string) => number {
    const widths = new Map<string, number>();
    return (content) => {
      let width = widths.get(content);
      if (width === undefined) {
        probe.textContent = content;
        // A browser with no layout has no such function.
        width = typeof probe.getComputedTextLength === "function" ? probe.getComputedTextLength() : 0;
        widths.set(content, width);
      }
      return width;
    };
  }

  /** This function makes the element of one cell. Only the cell with the tab stop gets the key Tab. The arrow keys give the focus to the others. */
  function cellOf(cell: HeatCell, index: number): HTMLTableCellElement {
    const item = make("td", "visuals-heat-cell");
    item.setAttribute("aria-label", cell.label);
    item.setAttribute("tabindex", index === stop ? "0" : "-1");
    item.setAttribute("data-index", String(index));
    if (cell.level !== undefined) item.setAttribute("data-level", String(cell.level));
    item.toggleAttribute("data-strong", cell.strong);
    if (cell.fits) item.textContent = cell.text;
    connect(item, index);
    return item;
  }

  /** This function puts the grid of a model in the page. */
  function paint(next: HeatModel): void {
    const columns = make("colgroup", "visuals-heat-columns");
    const names = make("col", "visuals-heat-names");
    // The attribute `width` of a column is not an inline style.
    names.setAttribute("width", String(Math.ceil(next.plot.x)));
    columns.append(names);
    for (const _ of next.columns) columns.append(make("col", "visuals-heat-column"));
    const head = make("tr", "visuals-heat-heads");
    const corner = make("td", "visuals-heat-corner");
    head.append(corner);
    for (const label of next.columns) {
      const item = make("th", "visuals-heat-head");
      item.setAttribute("scope", "col");
      // A short name has the full name for a screen reader.
      if (label.text !== label.name) item.setAttribute("aria-label", label.name);
      item.textContent = label.text;
      head.append(item);
    }
    const top = make("thead", "visuals-heat-top");
    top.append(head);
    const body = make("tbody", "visuals-heat-body");
    cells = next.cells.map(cellOf);
    next.rows.forEach((label, row) => {
      const line = make("tr", "visuals-heat-row");
      const name = make("th", "visuals-heat-name");
      name.setAttribute("scope", "row");
      if (label.text !== label.name) name.setAttribute("aria-label", label.name);
      name.textContent = label.text;
      line.append(name, ...cells.slice(row * next.columns.length, (row + 1) * next.columns.length));
      body.append(line);
    });
    table.replaceChildren(columns, top, body);
  }

  /** This function shows the parts of the chart that do not change with its size: the name, the legend and the message. */
  function drawFrame(): void {
    const now = state();
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(table, "aria-label", look.label ?? "");
    element.toggleAttribute("data-select", picks);
    if (picks) table.setAttribute("aria-keyshortcuts", selection === undefined ? SELECT_KEYS : PICK_KEYS);
    void logOmissions(look.label ?? "", now === "ready" ? heatOmissions(look) : []);
    message.hidden = now === "ready";
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
  }

  /** This function draws the grid and the legend for the width of the plot. The cell with the focus keeps it. */
  function draw(): void {
    const focused = cells.findIndex(hasFocus);
    model = undefined;
    cells = [];
    if (state() === "ready") {
      meter.replaceChildren(probe);
      model = heatPicture(data, grid, { width: plot.clientWidth, height: 0 }, { ...look, words, measure: measureTexts() });
      stop = Math.min(stop, Math.max(0, model.cells.length - 1));
      paint(model);
      probe.textContent = "";
      const entry = (level: number, text: string): HTMLLIElement => {
        const item = make("li", "visuals-chart-entry");
        item.append(sign(shape("rect", "visuals-heat-swatch", { x: 0, y: 0, width: 16, height: 10, rx: 2, "data-level": level })), text);
        return item;
      };
      legend.replaceChildren(...model.legend.map(({ level, text }) => entry(level, text)));
    } else {
      table.replaceChildren();
      legend.replaceChildren();
    }
    records = readRecords();
    if (focused >= 0) focusCell(stop);
    show();
  }

  /** This function gives the keys of the records behind each cell of the model. */
  function readRecords(): readonly (readonly string[])[] {
    if (selection === undefined || model === undefined) return [];
    return model.cells.map(({ item }) => {
      const row = item === undefined ? undefined : data.cells[item];
      return row === undefined || item === undefined ? [] : selection.keys(row, item);
    });
  }

  /** This function shows the selected cells. A screen reader tells a cell with only selected records as selected. */
  function showSelection(): void {
    if (selection === undefined) return;
    table.toggleAttribute("data-selection", selection.model.keys().size > 0);
    cells.forEach((item, index) => {
      const part = selectedPart(selection.model, records[index] ?? []);
      set(item, "aria-selected", String(part === "all"));
      // The state `aria-selected` has only two values, so the name of the cell tells a part of the records.
      const label = model?.cells[index]?.label ?? "";
      set(item, "aria-label", part === "some" ? selectedText(`${label}.`, part, selection.words) : label);
      markSelected(item, part);
    });
  }

  /** This function shows the chosen cell: its mark and the readout. */
  function show(): void {
    cells.forEach((item, index) => {
      item.toggleAttribute("data-on", index === chosen);
    });
    const cell = chosen === undefined ? undefined : model?.cells[chosen];
    readout.textContent = cell?.label ?? "";
    showSelection();
  }

  /** This function gives the names of the row and of the column of a cell from its index. */
  function pickOf(index: number | undefined): HeatPick | undefined {
    const cell = index === undefined ? undefined : model?.cells[index];
    const row = cell && grid.rows[cell.row];
    const column = cell && grid.columns[cell.column];
    return row === undefined || column === undefined ? undefined : { row, column };
  }

  /** This function gives the index of the cell of a pick. */
  function indexOf(pick: HeatPick | undefined): number | undefined {
    if (pick === undefined) return undefined;
    const row = grid.rows.indexOf(pick.row), column = grid.columns.indexOf(pick.column);
    return row < 0 || column < 0 ? undefined : row * grid.columns.length + column;
  }

  /** This function sets the chosen cell by its index. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && model?.cells[index] !== undefined ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    show();
    if (tell) onCell?.(pickOf(next));
  }

  /** This function gives the tab stop and the focus to a cell. */
  function focusCell(index: number): void {
    const item = cells[index];
    if (item === undefined) return;
    stop = index;
    tabStop(cells, item, true);
  }

  /** This function gives the index of the cell that a key moves to from a cell, or `undefined` for a key that does not move. */
  function moveOf(event: KeyboardEvent, index: number): number | undefined {
    const width = Math.max(1, grid.columns.length);
    const row = Math.floor(index / width), column = index % width, last = cells.length - 1;
    const control = event.ctrlKey || event.metaKey;
    const move: Readonly<Record<string, number>> = {
      ArrowRight: column < width - 1 ? index + 1 : index,
      ArrowLeft: column > 0 ? index - 1 : index,
      ArrowDown: index + width <= last ? index + width : index,
      ArrowUp: index - width >= 0 ? index - width : index,
      Home: control ? 0 : row * width,
      End: control ? last : Math.min(last, row * width + width - 1),
      PageDown: Math.min(last - ((last - column) % width), index + width * PAGE_ROWS),
      PageUp: Math.max(column, index - width * PAGE_ROWS),
    };
    return Object.hasOwn(move, event.key) ? move[event.key] : undefined;
  }

  /** This function selects a cell, and tells the page. */
  function select(index: number, event: PickEvent): void {
    const picked = pickOf(index);
    // The selection changes first, so `onSelect` reads the new keys.
    if (selection !== undefined) pickKeys(selection.model, records[index] ?? [], event);
    if (picked !== undefined) onSelect?.(picked);
  }

  /** This function connects a cell to the keys, the focus and the pointer. The listeners go with the element of the cell. */
  function connect(item: HTMLTableCellElement, index: number): void {
    item.addEventListener("keydown", (event) => {
      const next = moveOf(event, index);
      const pick = event.key === "Enter" || event.key === " ";
      // These keys scroll the page by default.
      if (next !== undefined || (pick && picks)) event.preventDefault();
      if (next !== undefined) focusCell(next);
      if (event.key === "Escape") {
        choose(undefined, true);
        selection?.model.clear();
      }
      if (pick) select(index, event);
    });
    item.addEventListener("focus", () => {
      stop = index;
      tabStop(cells, item, false);
      choose(index, true);
    });
    item.addEventListener("blur", (event) => {
      // The focus that moves to a different cell chooses that cell.
      const next = event.relatedTarget;
      if (!cells.some((other) => other === next)) choose(undefined, true);
    });
    item.addEventListener("pointerenter", () => {
      choose(index, true);
    });
    item.addEventListener("click", (event) => {
      focusCell(index);
      select(index, event);
    });
  }

  const unlisten = new AbortController();
  const unlink = selection?.model.listen(showSelection);
  table.addEventListener(
    "pointerleave",
    (event) => {
      // A touch has no pointer that stays, so its cell stays. The cell with the focus stays too.
      if (event.pointerType === "mouse" && !cells.some(hasFocus)) choose(undefined, true);
    },
    { signal: unlisten.signal },
  );

  container.append(element);
  render("create", () => {
    drawFrame();
    draw();
    return facts();
  });

  // The grid has the width of its container. A new width gives new names and shows a different set of numbers.
  let unfollow: (() => void) | undefined = followSize(
    plot,
    () => model && { width: model.size.width, height: plot.clientHeight },
    () => {
      render("size", () => {
        draw();
        return facts();
      });
    },
  );

  return {
    element,
    data: () => data,
    faults: () => faults,
    model: () => model,
    setData(next, nextLook): void {
      // The choice and the tab stop stay at their cell. New data can have a different sequence.
      const here = pickOf(chosen);
      const kept = pickOf(stop);
      data = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      faults = checkHeat(data);
      grid = heatSet(data);
      stop = indexOf(kept) ?? 0;
      chosen = undefined;
      render("data", () => {
        drawFrame();
        draw();
        return facts();
      });
      choose(indexOf(here), false);
    },
    cell: () => pickOf(chosen),
    setCell(cell): void {
      choose(indexOf(cell), false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unlisten.abort();
      unlink?.();
      element.remove();
    },
  };
}

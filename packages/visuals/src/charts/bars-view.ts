import type { Rect } from "@mark1russell7/layout-contract";
import { axisTitle, showTitle } from "./axis-title.ts";
import { KEY_LINE, chartElements, followChoice, followSize, setAttribute as set } from "./dom.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { referenceMark } from "./parts.ts";
import { linesAcross, pixel as fmt, type ChartSize } from "./frame.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";
import { PICK_KEYS, followPicks, markSelected, pickKeys, selectedPart, selectedText, type ChartSelection } from "./selection.ts";
import {
  BARS_WORDS,
  barAt,
  barText,
  barsDirection,
  barsFormat,
  barsName,
  barsOmissions,
  barsPicture,
  barsSet,
  barsText,
  checkBars,
  type Bar,
  type BarItem,
  type BarsChoice,
  type BarsData,
  type BarsDirection,
  type BarsFault,
  type BarsForm,
  type BarsFormat,
  type BarsLabel,
  type BarsModel,
  type BarsPictureOptions,
  type BarsWords,
} from "./bars-model.ts";

/**
 * The parts of the look of a bar chart that change with its data.
 * They are the form, the choice of the categories, the reference lines, the marked bar, the notes, the texts and the titles of the axes.
 */
export interface BarsLook extends BarsForm, BarsChoice {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The direction of the bars. With `auto`, the bars go up when they fit: each name fits below its bar, and no column of a narrow chart is too thin. The default is `auto`. */
  readonly direction?: BarsDirection | "auto" | undefined;
  /** The texts of the numbers: the ticks, the values and the text for a screen reader. */
  readonly format?: BarsFormat | undefined;
}

/** One bar of the data: its names and its series. It stays the same after new data, and an index does not. */
export interface BarsPick {
  /** The names of the bar: one name, or each name of the bar of the other names. */
  readonly names: readonly string[];
  /** The name of the series, or `null` for the series of the items with no name of a series. */
  readonly series: string | null;
}

/** The options of the view of a bar chart. */
export interface BarsOptions extends BarsLook {
  /** The name of the chart for a person who does not see it, for example "Jobs of each step". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: BarsData;
  /** The words of the chart. The default is `BARS_WORDS`. */
  readonly words?: Partial<BarsWords> | undefined;
  /** This function starts after a person chooses a bar with a pointer or a key, or leaves the chart. A pointer that moves over a bar chooses it. */
  readonly onBar?: ((bar: BarsPick | undefined) => void) | undefined;
  /**
   * This function starts after a person selects a bar. A click or a tap on the bar selects it, and so does Enter or Space on the chosen bar.
   * A pointer that only moves over a bar does not select it. With this function, the plot shows a pointer for a click.
   */
  readonly onSelect?: ((bar: BarsPick) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A bar with a selected record is highlighted, and each other bar has less color.
   * A click, or Enter or Space on the chosen bar, selects the records of the bar. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<BarItem> | undefined;
  /**
   * The logger of the warnings about the parts of the options that the chart does not draw. Give the logger of the page, for example `diagnostics` of otel-ts.
   * With no logger, the warnings go to otel-ts in Node, and nowhere in a browser.
   */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The keys that select the chosen bar, in the form of the attribute `aria-keyshortcuts`. */
const SELECT_KEYS = "Enter Space";

/** The view of a bar chart in a page. It has a legend, the picture, and a readout of the chosen bar. */
export interface BarsView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): BarsData;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault. */
  faults(): readonly BarsFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. A chosen bar that the new data has stays. */
  setData(data: BarsData, look?: BarsLook): void;
  /** This function gives the chosen bar, or `undefined` when no bar is chosen. */
  bar(): BarsPick | undefined;
  /** This function sets the chosen bar from the page: the bar that has the first name of `bar` in its series. It does not start `onBar`. */
  setBar(bar: BarsPick | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The radius of the end of a bar, in CSS pixels. The end at the value 0 is square. */
const ROUND = 3;

/** This function gives the outline of a bar. Only the end of the last bar of a stack is round. */
function outline({ box, value, last }: Bar, flat: boolean): string {
  const { x, y, w, h } = box;
  const r = last ? Math.min(ROUND, (flat ? h : w) / 2, flat ? w : h) : 0;
  const right = x + w, foot = y + h, less = value < 0;
  const arc = (dx: number, dy: number): string => `a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(dx)} ${fmt(dy)}`;
  // The path goes around the bar with the clock, from the first corner after the end at the value 0.
  if (flat && less) return `M${fmt(right)} ${fmt(foot)}H${fmt(x + r)}${arc(-r, -r)}V${fmt(y + r)}${arc(r, -r)}H${fmt(right)}Z`;
  if (flat) return `M${fmt(x)} ${fmt(y)}H${fmt(right - r)}${arc(r, r)}V${fmt(foot - r)}${arc(-r, r)}H${fmt(x)}Z`;
  if (less) return `M${fmt(right)} ${fmt(y)}V${fmt(foot - r)}${arc(-r, r)}H${fmt(x + r)}${arc(-r, -r)}V${fmt(y)}Z`;
  return `M${fmt(x)} ${fmt(foot)}V${fmt(y + r)}${arc(r, -r)}H${fmt(right - r)}${arc(r, r)}V${fmt(foot)}Z`;
}

/** This function gives the path of vertical lines through a plot. `xs` has the place of each line. */
const linesDown = (plot: Rect, xs: readonly number[]): string => xs.map((x) => `M${fmt(x)} ${fmt(plot.y)}V${fmt(plot.y + plot.h)}`).join("");

/**
 * This function makes the view of a bar chart in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The picture has the width of its container, and it draws again when the width changes. The bars are flat on a chart that has no space for its columns.
 * A pointer chooses the bar at its place, and the readout shows the name and the value of that bar.
 * The chart has an `input` of the type `range` with one stop for each bar. The arrow keys and a screen reader go through the bars.
 * The view writes no inline style and no inline script.
 */
export function createBars(container: HTMLElement, options: BarsOptions): BarsView {
  const { make, shape, sign } = chartElements(container.ownerDocument);
  const words: BarsWords = { ...BARS_WORDS, ...options.words };
  const { onSelect, selection } = options;
  /** With a function or a selection that gets a pick, a click and the keys select a bar. */
  const picks = onSelect !== undefined || selection !== undefined;
  let data = options.data;
  // The options have each part of the first look.
  let look: BarsLook = options;
  let faults = checkBars(data);
  let bars = barsSet(data, look);
  let model: BarsModel | undefined;
  let chosen: number | undefined;

  /** One stop of the slider: the indexes of the category and of the series of a bar. */
  interface Stop {
    readonly category: number;
    readonly series: number;
  }
  /** This function gives the stops in the sequence of the bars of the model. */
  const stopsOf = (): readonly Stop[] => bars.categories.flatMap(({ cells }, category) => cells.flatMap((cell, series) => (cell === undefined ? [] : [{ category, series }])));
  let stops = stopsOf();
  /** This function gives the keys of the records behind each bar. The bar of the other names has the records of each of them. */
  const recordsOf = (): readonly (readonly string[])[] => {
    if (selection === undefined) return [];
    return stops.map(({ category, series }) => (bars.categories[category]?.cells[series]?.items ?? []).flatMap((at) => [data.items[at]].flatMap((item) => (item === undefined ? [] : selection.keys(item, at)))));
  };
  let records = recordsOf();

  const element = make("div", "visuals-chart visuals-bars");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-bars-plot");
  const range = make("input", "visuals-bars-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-bars-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-bars-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-bars-summary");
  const readout = make("p", "visuals-bars-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  const above = axisTitle(make), below = axisTitle(make);
  element.append(legend, above, plot, below, summary, readout);

  /** The text that measures the texts of the chart. It is not visible. */
  const probe = shape("text", "visuals-chart-tick visuals-bars-probe");
  /** The border of the chosen bar. The style sheet shows it only with the attribute `data-on`. */
  const ring = shape("path", "visuals-bars-ring");
  let marks: readonly SVGPathElement[] = [];

  const barSign = (series: number): SVGSVGElement => sign(shape("rect", "visuals-bars-mark", { x: 3, y: 0, width: 10, height: 10, rx: 2, "data-series": series + 1 }));
  /** This function logs the parts of the options that the chart does not draw, when they change. */
  const logOmissions = omissionLog("bars", options.logger);
  const seriesName = (series: number): string => bars.series[series] || words.value;

  /** The state of the data: data with a fault and data with no item have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : stops.length === 0 ? "empty" : "ready");
  /** This function records each render with a span and the metrics of the render. The marks are the bars that the chart draws. */
  const render = renderTelemetry("bars", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: state() === "ready" ? stops.length : 0 });

  /** This function shows the parts of the chart that do not change with its size. They are the name, the legend, the slider, the message and the text. */
  function drawFrame(): void {
    const now = state();
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    const entry = (part: SVGSVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    // One series needs no legend: the name of the chart tells what it is. A reference line has an entry.
    const entries = now !== "ready" || bars.series.length === 1 ? [] : bars.series.map((_, series) => entry(barSign(series), seriesName(series)));
    const references = now !== "ready" ? [] : bars.references.map((line) => entry(sign(shape("path", "visuals-bars-reference", referenceMark(KEY_LINE, line))), line.name));
    legend.replaceChildren(...entries, ...references);
    element.toggleAttribute("data-select", picks);
    // A screen reader tells the keys that select the chosen bar.
    if (picks) range.setAttribute("aria-keyshortcuts", selection === undefined ? SELECT_KEYS : PICK_KEYS);
    void logOmissions(look.label ?? "", now === "ready" ? barsOmissions(bars, look) : []);
    range.max = String(Math.max(0, stops.length - 1));
    range.disabled = now !== "ready";
    if (!(Number(range.value) < stops.length)) range.value = "0";
    message.hidden = now === "ready";
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = now === "ready" ? barsText(bars, look.format, words) : "";
  }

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

  /** This function puts the parts of a model in the page. */
  function paint(next: BarsModel): void {
    const flat = next.direction === "flat";
    const across = flat ? linesDown : linesAcross;
    const label = (name: string) => (item: BarsLabel): SVGTextElement => {
      const text = shape("text", `visuals-chart-tick${name}`, { x: fmt(item.x), y: fmt(item.y), dy: "0.35em", "text-anchor": item.align });
      text.textContent = item.text;
      return text;
    };
    marks = next.bars.map((bar) => shape("path", "visuals-bars-mark", bar.marked ? { d: outline(bar, flat), "data-series": bar.series + 1, "data-marked": "" } : { d: outline(bar, flat), "data-series": bar.series + 1 }));
    set(svg, "data-marked", String(bars.marked !== undefined));
    // Two bars of one stack have a thin line of the color of the surface between them.
    const seams = next.bars.filter(({ box, value }) => look.stacked === true && Math.abs((flat ? (value < 0 ? box.x + box.w : box.x) : value < 0 ? box.y : box.y + box.h) - next.zero) > 0.5);
    const seam = seams.map(({ box, value }) => (flat ? linesDown(box, [value < 0 ? box.x + box.w : box.x]) : linesAcross(box, [value < 0 ? box.y : box.y + box.h]))).join("");
    svg.replaceChildren(
      shape("path", "visuals-chart-grid", { d: across(next.plot, next.grid) }),
      ...marks,
      shape("path", "visuals-bars-seam", { d: seam }),
      // The line of the value 0 is on the bars, because each bar starts at it.
      shape("path", "visuals-chart-zero", { d: across(next.plot, [next.zero]) }),
      // A reference line is on the bars, so a person compares each bar with it.
      ...next.references.map((line) => shape("path", "visuals-bars-reference", referenceMark(line.path, line))),
      ...next.references.map((line) => label(" visuals-bars-reference-name")(line.label)),
      ...next.ticks.map(label("")),
      ...next.names.map((item, at) => {
        const name = label(" visuals-bars-name")(item);
        // The model gives a name for each category with space for its name. The index of a name is thus the index of its category only when each name has a text.
        if (bars.marked !== undefined && next.names.length === bars.categories.length && at === bars.marked) name.setAttribute("data-marked", "");
        return name;
      }),
      ...next.values.map(label(" visuals-bars-value")),
      ring,
      probe,
    );
    set(svg, "height", String(next.size.height));
  }

  /** This function draws the picture for the size of the plot. A plot with no size has no picture. */
  function draw(): void {
    const width = plot.clientWidth;
    /** This function shows the title of the axis at the left above the plot, and the title of the axis at the bottom below it. */
    const showTitles = (flat: boolean): void => {
      const titles = state() === "ready" ? look.titles : undefined;
      showTitle(above, flat ? "x" : "y", titles);
      showTitle(below, flat ? "y" : "x", titles);
    };
    model = undefined;
    marks = [];
    if (state() === "ready" && width > 0) {
      // The probe is in the picture during the measure, so it has the font of the chart.
      svg.replaceChildren(probe);
      const now: BarsPictureOptions = { ...look, words, measure: measureTexts() };
      const direction = barsDirection(bars, width, now);
      // Flat bars have the height of their rows. Bars that go up have the height that the style sheet gives, so the attribute comes before the read of the height.
      set(element, "data-direction", direction);
      showTitles(direction === "flat");
      const size: ChartSize = { width, height: plot.clientHeight };
      model = barsPicture(bars, size, { ...now, direction });
      paint(model);
      probe.textContent = "";
    } else {
      element.removeAttribute("data-direction");
      svg.replaceChildren();
      set(svg, "height", "0");
      showTitles(false);
    }
    show();
  }

  /** This function shows the chosen bar and the selected bars: the border, the readout, and the text of the slider. */
  function show(): void {
    const here = state() === "ready" ? stops[Number(range.value)] : undefined;
    const text = here === undefined ? (message.textContent ?? "") : barText(bars, here.category, here.series, look, words);
    set(range, "aria-valuetext", here === undefined || selection === undefined ? text : selectedText(text, selectedPart(selection.model, records[Number(range.value)] ?? []), selection.words));
    if (selection !== undefined) {
      svg.toggleAttribute("data-selection", selection.model.keys().size > 0);
      marks.forEach((mark, index) => {
        markSelected(mark, selectedPart(selection.model, records[index] ?? []));
      });
    }
    marks.forEach((mark, index) => {
      mark.toggleAttribute("data-on", index === chosen);
    });
    const bar = chosen === undefined ? undefined : model?.bars[chosen];
    ring.toggleAttribute("data-on", bar !== undefined);
    if (bar !== undefined) set(ring, "d", outline(bar, model?.direction === "flat"));
    const stop = chosen === undefined ? undefined : stops[chosen];
    const category = stop && bars.categories[stop.category];
    if (stop === undefined || category === undefined) {
      readout.replaceChildren();
      return;
    }
    const write = barsFormat(bars, look.format);
    const item = (value: number, ...name: (SVGElement | string)[]): HTMLSpanElement => {
      const number = make("span", "visuals-bars-number");
      number.textContent = write(value);
      const span = make("span", "visuals-bars-item");
      span.append(...name, number);
      return span;
    };
    const name = make("span", "visuals-bars-at");
    name.textContent = barsName(category, words);
    const single = bars.series.length === 1;
    const total = look.stacked === true && category.cells.filter((cell) => cell !== undefined).length > 1;
    const note = make("span", "visuals-bars-note");
    note.textContent = [bars.marked === stop.category ? words.marked : "", category.note ?? ""].filter((part) => part !== "").join(". ");
    readout.replaceChildren(
      name,
      item(category.cells[stop.series]?.value ?? 0, barSign(stop.series), ...(single ? [] : [`${seriesName(stop.series)} `])),
      ...(total ? [item(category.total, `${words.total} `)] : []),
      ...(note.textContent === "" ? [] : [note]),
    );
  }

  /** This function gives the names and the series of a bar from its index. */
  function pickOf(index: number | undefined): BarsPick | undefined {
    const stop = index === undefined ? undefined : stops[index];
    return stop && { names: bars.categories[stop.category]?.names ?? [], series: bars.series[stop.series] || null };
  }

  /** This function gives the index of the bar that has the first name of a pick in its series. */
  function indexOf(pick: BarsPick | undefined): number | undefined {
    const name = pick?.names[0];
    if (name === undefined) return undefined;
    const index = stops.findIndex((stop) => (bars.series[stop.series] || null) === pick?.series && bars.categories[stop.category]?.names.includes(name));
    return index < 0 ? undefined : index;
  }

  /** This function sets the chosen bar by its index. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && stops[index] !== undefined && state() === "ready" ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onBar?.(pickOf(next));
  }

  /** This function gives the bar below a pointer. */
  const under = (event: MouseEvent): number | undefined => {
    const box = svg.getBoundingClientRect();
    return model && barAt(model, { x: event.clientX - box.left, y: event.clientY - box.top });
  };
  const unchoose = followChoice(plot, range, under, () => chosen, (index) => {
    choose(index, true);
  });

  const unpick = followPicks(
    plot,
    range,
    under,
    (index, event) => {
      choose(index, true);
      const pick = state() === "ready" ? pickOf(index) : undefined;
      // The selection changes first, so `onSelect` reads the new keys.
      if (selection !== undefined) pickKeys(selection.model, pick === undefined ? [] : (records[index ?? 0] ?? []), event);
      if (pick !== undefined) onSelect?.(pick);
    },
    () => selection?.model.clear(),
    picks,
  );
  const unlisten = selection?.model.listen(show);

  range.value = "0";
  container.append(element);
  render("create", () => {
    drawFrame();
    draw();
    return facts();
  });

  // The picture has the width of its container. A new width gives new ticks, and the texts keep their size.
  let unfollow: (() => void) | undefined = followSize(
    plot,
    () => model?.size,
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
    setData(next, nextLook): void {
      // The slider and the choice stay at their bar. New data can have a different sequence.
      const here = pickOf(Number(range.value));
      const kept = chosen !== undefined;
      data = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      faults = checkBars(data);
      bars = barsSet(data, look);
      stops = stopsOf();
      records = recordsOf();
      const index = indexOf(here);
      chosen = kept && state() === "ready" ? index : undefined;
      render("data", () => {
        drawFrame();
        range.value = String(index ?? 0);
        draw();
        return facts();
      });
    },
    bar: () => pickOf(chosen),
    setBar(bar): void {
      choose(indexOf(bar), false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unchoose();
      unpick();
      unlisten?.();
      element.remove();
    },
  };
}

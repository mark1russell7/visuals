import { chartElements, followChoice, followSize, setAttribute as set, textBox, thinTexts, TEXT_GAP } from "./dom.ts";
import {
  DOTS_INSET,
  DOTS_SIZES,
  DOTS_WORDS,
  checkDots,
  dotAt,
  dotsFormat,
  dotsItemText,
  dotsItems,
  dotsOmissions,
  dotsOrder,
  dotsPicture,
  dotsRows,
  dotsText,
  type Dots,
  type DotsItem,
  type DotsAxisOptions,
  type DotsFault,
  type DotsFormat,
  type DotsItemTexts,
  type DotsPicture,
  type DotsWords,
} from "./dots-model.ts";
import { pixel as fmt, type ChartSize } from "./frame.ts";
import { linkMarks } from "./linked-marks.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** The parts of the look of a dot plot that change with the data. */
export interface DotsLook extends DotsAxisOptions {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The text of a value, for example with its unit. The ticks, the readout and the text for a screen reader use it. */
  readonly format?: DotsFormat | undefined;
  /** The words of the chart, for example the names of the two kinds of runs. A word that is not here has its default. */
  readonly words?: Partial<DotsWords> | undefined;
}

/** The options of the view of a dot plot. */
export interface DotsOptions extends DotsLook {
  /** The name of the chart for a person who does not see it, for example "The time to recover of each run". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: Dots;
  /**
   * This function starts after a person chooses a dot with a pointer or a key, or leaves the chart.
   * The index is the index of the dot in the data.
   */
  readonly onDot?: ((index: number | undefined) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A dot with a selected record keeps its color, and each other one has less color.
   * A click, or Enter or Space on the chosen one, selects its records. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<DotsItem> | undefined;
  /**
   * The logger of the warnings about data with a fault and about a limit that the axis does not use.
   * With no logger, the warnings go to otel-ts in Node, and nowhere in a browser.
   */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a dot plot in a page. It has a legend, the picture, and a readout of the chosen dot. */
export interface DotsView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): Dots;
  /** This function gives the faults of the data. Data with a fault has no picture. */
  faults(): readonly DotsFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setData(data: Dots, look?: DotsLook): void;
  /** This function gives the index of the chosen dot in the data, or `undefined` when the chart has no chosen dot. */
  dot(): number | undefined;
  /** This function sets the chosen dot from the page. It does not start `onDot`. */
  setDot(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/**
 * This function makes a dot plot in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each row has its name, a note and one dot for each run, on one axis of the values. A ring is an open run.
 * A row can also have its median, a band and a mark. The dots that touch each other go to three lanes, so a person sees each run.
 * The height of the picture comes from the rows.
 *
 * A pointer chooses the nearest dot. The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the runs by row and by value.
 * The view writes no inline style and no HTML from the data. It logs a warning for data with a fault and for a limit that the axis does not use.
 */
export function createDots(container: HTMLElement, options: DotsOptions): DotsView {
  const { make, shape, text, sign } = chartElements(container.ownerDocument);
  const logFaults = omissionLog("dots", options.logger, CHART_FAULT_MESSAGE);
  const logOmissions = omissionLog("dots", options.logger);
  let data = options.data;
  let look: DotsLook = { label: options.label, format: options.format, values: options.values, floor: options.floor };
  let words: DotsWords = { ...DOTS_WORDS, ...options.words };
  let faults = checkDots(data);
  let texts: readonly DotsItemTexts[] = [];
  /** The indexes of the dots in the order of the slider. */
  let order: readonly number[] = [];
  let picture: DotsPicture | undefined;
  let marks: readonly SVGCircleElement[] = [];
  /** The size of the plot after the last picture. The plot gets a new picture when its size changes. */
  let drawn: ChartSize | undefined;
  let chosen: number | undefined;

  const element = make("div", "visuals-chart visuals-dots");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-dots-plot");
  const range = make("input", "visuals-dots-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-dots-picture", { "aria-hidden": "true", focusable: "false" });
  const ring = shape("circle", "visuals-dots-ring", { r: DOTS_SIZES.dot + 3 });
  const message = make("p", "visuals-dots-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-dots-summary");
  const readout = make("p", "visuals-dots-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, summary, readout);

  /** This function gives the place in the slider of the dot below a pointer. */
  const under = (event: MouseEvent): number | undefined => {
    if (picture === undefined) return undefined;
    const box = svg.getBoundingClientRect();
    const index = dotAt(picture, { x: event.clientX - box.left, y: event.clientY - box.top });
    return index === undefined ? undefined : order.indexOf(index);
  };
  /** The link of the dots to the shared selection of the page. */
  const links = linkMarks(options.selection, {
    element,
    picture: svg,
    plot,
    range,
    rows: () => (state() === "ready" ? data.dots : []),
    marks: () => marks,
    under,
    rowAt: (place) => order[place],
    choose: (index) => {
      choose(index, true);
    },
    draw: () => {
      show();
    },
  });

  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : data.dots.length === 0 ? "empty" : "ready");
  const format = (): DotsFormat => look.format ?? dotsFormat(data, look);
  const dotSign = (open: boolean): SVGSVGElement => {
    const part = shape("circle", "visuals-dots-dot", { cx: 8, cy: 5, r: DOTS_SIZES.dot });
    part.toggleAttribute("data-open", open);
    return sign(part);
  };

  /** This function gives the entries of the legend: only the parts that the data has. */
  function entries(): HTMLLIElement[] {
    const rows = dotsRows(data);
    const parts: readonly (readonly [boolean, () => SVGSVGElement, string])[] = [
      [data.dots.some((dot) => dot.open !== true), () => dotSign(false), words.dot],
      [data.dots.some((dot) => dot.open === true), () => dotSign(true), words.open],
      [rows.some((row) => row.median !== undefined), () => sign(shape("path", "visuals-dots-median", { d: "M8 0V10" })), words.median],
      [rows.some((row) => row.band !== undefined), () => sign(shape("rect", "visuals-dots-band", { x: 1, y: 0, width: 14, height: 10 })), words.band],
      [rows.some((row) => row.mark !== undefined), () => sign(shape("path", "visuals-dots-mark", { d: "M8 0V10" })), words.mark],
    ];
    return parts
      .filter(([has]) => has)
      .map(([, signOf, name]) => {
        const item = make("li", "visuals-chart-entry");
        item.append(signOf(), name);
        return item;
      });
  }

  /** This function shows the parts of the chart that do not change with its size. They are the name, the legend, the slider, the message and the text. */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    texts = ready ? dotsItems(data, format(), words) : [];
    order = ready ? dotsOrder(data) : [];
    links.read();
    if (chosen !== undefined && chosen >= texts.length) chosen = undefined;
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    legend.replaceChildren(...(ready ? entries() : []));
    range.max = String(Math.max(0, order.length - 1));
    range.disabled = !ready;
    // New data can have a different order, so the slider goes to the place of the chosen dot.
    if (chosen !== undefined) range.value = String(order.indexOf(chosen));
    else if (!(Number(range.value) < order.length)) range.value = "0";
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = ready ? dotsText(data, format(), words) : "";
    const label = look.label ?? "";
    void logFaults(label, faults);
    void logOmissions(label, ready ? dotsOmissions(data, look) : []);
  }

  /** This function draws the picture for the width of the plot. */
  function draw(): void {
    const width = plot.clientWidth;
    picture = state() === "ready" && width > 0 ? dotsPicture(data, width, look) : undefined;
    svg.toggleAttribute("data-empty", picture === undefined);
    if (picture === undefined) {
      marks = [];
      set(svg, "height", "0");
      svg.replaceChildren();
    } else {
      const { height, rows, ticks, plot: box } = picture;
      set(svg, "width", String(width));
      set(svg, "height", String(height));
      set(svg, "viewBox", `0 0 ${String(width)} ${String(height)}`);
      const bottom = box.y + box.h;
      const upright = (name: string, x: number, { y, h }: { readonly y: number; readonly h: number }): SVGElement => shape("path", name, { d: `M${fmt(x)} ${fmt(y)}V${fmt(y + h)}` });
      const bands = rows.flatMap(({ band, box: row }) => (band === undefined ? [] : [shape("rect", "visuals-dots-band", { x: fmt(band.from), y: fmt(row.y), width: fmt(Math.max(1, band.to - band.from)), height: fmt(row.h) })]));
      const grid = ticks.map((tick) => shape("path", "visuals-chart-grid", { d: `M${fmt(Math.round(tick.at) + 0.5)} ${fmt(box.y)}V${fmt(bottom)}` }));
      const lines = rows.flatMap(({ median, mark, box: row }) => [
        ...(median === undefined ? [] : [upright("visuals-dots-median", median, row)]),
        ...(mark === undefined ? [] : [upright("visuals-dots-mark", mark, row)]),
      ]);
      const heads = dotsRows(data).map((row, at) => {
        const { box: place } = rows[at]!;
        const name = shape("text", "visuals-dots-name", { x: fmt(place.x), y: fmt(place.y - 6) });
        name.textContent = row.name ?? "";
        const note = shape("text", "visuals-chart-tick visuals-dots-note", { x: fmt(place.x + place.w), y: fmt(place.y - 6), "text-anchor": "end" });
        note.textContent = row.note ?? "";
        return { name, note };
      });
      marks = data.dots.map((dot, index) => {
        const at = picture!.dots[index]!;
        const mark = shape("circle", "visuals-dots-dot", { cx: fmt(at.x), cy: fmt(at.y), r: DOTS_SIZES.dot });
        mark.toggleAttribute("data-open", dot.open === true);
        return mark;
      });
      const axis = shape("path", "visuals-chart-zero", { d: `M${fmt(box.x)} ${fmt(bottom + 0.5)}H${fmt(box.x + box.w)}` });
      const labels = ticks.map((tick) => text(tick.text, { x: fmt(tick.at), y: fmt(bottom + DOTS_INSET.bottom - 8), "text-anchor": tick.align }));
      svg.replaceChildren(...bands, ...grid, ...lines, ...heads.flatMap(({ name, note }) => [name, note]), ...marks, ring, axis, ...labels);
      thinTexts(labels);
      // A narrow chart has no space for the name and the note of a row on one line. The note goes, and the text for a screen reader keeps it.
      for (const { name, note } of heads) {
        const left = textBox(name);
        const right = textBox(note);
        if (left !== undefined && right !== undefined && right.width > 0 && right.x < left.x + left.width + TEXT_GAP) note.remove();
      }
    }
    drawn = { width: plot.clientWidth, height: plot.clientHeight };
    show();
  }

  /** This function shows the chosen dot: its ring, the readout and the text of the slider. */
  function show(): void {
    const stop = order[Number(range.value)];
    const here = texts[stop ?? -1];
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : links.text(dotsItemText(here), stop));
    const at = chosen === undefined ? undefined : picture?.dots[chosen];
    ring.toggleAttribute("data-on", at !== undefined);
    if (at !== undefined) {
      set(ring, "cx", fmt(at.x));
      set(ring, "cy", fmt(at.y));
    }
    marks.forEach((mark, index) => mark.toggleAttribute("data-on", index === chosen));
    links.show();
    const told = chosen === undefined ? undefined : texts[chosen];
    if (told === undefined) {
      readout.replaceChildren();
      return;
    }
    const value = make("span", "visuals-dots-value");
    value.append(dotSign(data.dots[chosen!]?.open === true), told.value);
    const facts = [told.row, told.label, told.kind]
      .filter((part) => part !== undefined && part !== "")
      .map((part) => {
        const fact = make("span", "visuals-dots-fact");
        fact.textContent = part!;
        return fact;
      });
    readout.replaceChildren(value, ...facts);
  }

  /** This function sets the chosen dot. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && texts[index] !== undefined ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(order.indexOf(next));
    show();
    if (tell) options.onDot?.(next);
  }

  // The slider and the pointer give a place in the order of the slider.
  const unchoose = followChoice(
    plot,
    range,
    under,
    () => chosen,
    (place) => {
      choose(place === undefined ? undefined : order[place], true);
    },
  );

  const render = renderTelemetry("dots", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.dots.length });

  range.value = "0";
  container.append(element);
  render("create", () => {
    drawFrame();
    draw();
    return facts();
  });

  let unfollow: (() => void) | undefined = followSize(
    plot,
    () => drawn,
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
      data = next;
      if (nextLook !== undefined) {
        look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
        if (nextLook.words !== undefined) words = { ...DOTS_WORDS, ...nextLook.words };
      }
      render("data", () => {
        faults = checkDots(data);
        drawFrame();
        draw();
        return facts();
      });
    },
    dot: () => chosen,
    setDot(index): void {
      choose(index, false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unchoose();
      links.stop();
      element.remove();
    },
  };
}

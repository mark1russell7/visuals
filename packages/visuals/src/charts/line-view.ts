import type { Rect } from "@mark1russell7/layout-contract";
import { axisPart, type AxisRule, type ChartAxis } from "./axis.ts";
import { axisTitle, showTitle } from "./axis-title.ts";
import { KEY_LINE, TICK_GAP, chartElements, followChoice, followSize, leftFor, setAttribute as set, thinTexts, type ChartElements } from "./dom.ts";
import { linesAcross, nearestAt, pixel as fmt, type ChartTick } from "./frame.ts";
import { LINE_INSET, LINE_WORDS, checkLine, lineFormat, lineNames, lineOmissions, linePicture, lineReadout, lineSet, lineText, lineTimeAt, turnOf, type LineChoice, type LineData, type LineFault, type LineFormat, type LineModel, type LineNames, type LinePictureOptions, type LinePoint, type LineReadout, type LineSet, type LineWords } from "./line-model.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { referenceMark, type ChartOmission } from "./parts.ts";
import { PICK_KEYS, followPicks, markSelected, pickKeys, selectedPart, selectedText, type ChartSelection } from "./selection.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** The parts of a line chart that a layer reads to draw its marks. */
export interface LineLayerInput {
  /** The geometry of the picture, in CSS pixels. */
  readonly model: LineModel;
  readonly set: LineSet;
  readonly names: LineNames;
  /** This function gives the value of the attribute `data-series` of a series, from its index. A muted series has the value `muted`. */
  readonly series: (index: number) => string;
  /** This function makes an element of the picture, with a class and attributes. */
  readonly shape: ChartElements["shape"];
}

/** One text of a layer at the chosen time: a name and a value, for example "Release" and "1.4.0". */
export interface LineLayerNote {
  readonly name: string;
  readonly value: string;
}

/**
 * One more layer of a line chart: marks below the lines, marks above the lines, and texts at the chosen time. Each part is optional.
 * The entry `./charts/line-layers` has the layers of this package. A page loads only the layers that it uses.
 */
export interface LineLayer {
  /** This function gives the marks below the lines and above the grid. */
  readonly below?: ((input: LineLayerInput) => readonly SVGElement[]) | undefined;
  /** This function gives the marks above the lines. */
  readonly above?: ((input: LineLayerInput) => readonly SVGElement[]) | undefined;
  /** This function gives the texts at the stop `index` of the set. The readout and a screen reader have them. */
  readonly notes?: ((set: LineSet, index: number) => readonly LineLayerNote[]) | undefined;
  /** This function gives the parts of the layer that the chart does not draw. The chart logs them with its own. */
  readonly omissions?: ((set: LineSet) => readonly ChartOmission[]) | undefined;
}

/**
 * A function that gives the lines of the readout: the indexes of their series, in the sequence of the readout.
 * `pointed` is the value at the pointer, or `undefined` for a time that a person chose with a key or that the page set.
 */
export type LineShown = (readout: LineReadout, pointed: number | undefined) => readonly number[];

/**
 * The parts of the look of a line chart that change with its data.
 * They are the difference curve, the reference lines, the layers, the texts, the axes and their titles.
 * They are also the lists of the dashed series, of the muted series and of the series with steps.
 * The rules of the axis of the values are `floor` and `whole`: a count has the floor 0 and whole ticks.
 */
export interface LineLook extends AxisRule, LineChoice, Pick<LinePictureOptions, "dashed" | "times" | "values"> {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the numbers: the ticks, the readout and the text for a screen reader. */
  readonly format?: LineFormat | undefined;
  /** With `true`, the axis of the values has the value 0. The default is `false`. */
  readonly zero?: boolean | undefined;
  /** The layers of the chart, for example the areas and the time marks of `./charts/line-layers`. */
  readonly layers?: readonly LineLayer[] | undefined;
  /**
   * The lines of the readout and their dots. The default is each line, in the sequence of the series. `nearestLine`, `highestFirst`, `lowestFirst` and `noLine` of `./charts/line-layers` are such functions.
   * With no line, the readout is empty. The text for a screen reader always has each line.
   */
  readonly shown?: LineShown | undefined;
}

/** The options of the view of a line chart. */
export interface LineOptions extends LineLook {
  /** The name of the chart for a person who does not see it, for example "The plan and the real progress in December". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: LineData;
  /** The words of the chart. The default is `LINE_WORDS`. */
  readonly words?: Partial<LineWords> | undefined;
  /**
   * This function starts after a person chooses a time with a pointer or a key, or leaves the chart.
   * A page gives the time to `setTime` of a second chart. Then the two charts show one time.
   */
  readonly onTime?: ((time: number | undefined) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A point with a selected record has a dot, and the lines have less color.
   * A click, or Enter or Space on the chosen time, selects the records of each point at that time. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<LinePoint> | undefined;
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

/** The view of a line chart in a page. It has a legend, the picture with a line at the chosen time, and a readout of that time. */
export interface LineView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): LineData;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault. */
  faults(): readonly LineFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. A chosen time that the new data has stays. */
  setData(data: LineData, look?: LineLook): void;
  /** This function gives the chosen time, or `undefined` when the chart shows no time. */
  time(): number | undefined;
  /** This function sets the chosen time from the page: the time of the data that is nearest to `time`. A chosen point at that time stays. It does not start `onTime`. */
  setTime(time: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The radius of the dot of a line at the chosen time, in CSS pixels. */
const DOT = 4;

/** The radius of the dot of a selected point, in CSS pixels. It is larger, so the dot of the chosen time does not hide it. */
const PICKED_DOT = 5.5;

/** The space between the name of the difference curve and its plot, in CSS pixels. */
const HEAD_GAP = 12;

/**
 * This function makes the view of a line chart in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The picture has the width of its container, and it draws again when the width changes. The texts keep their size.
 * A pointer chooses the nearest time, and the readout shows the values at that time.
 * Two points of a series at one time have a dot each. The pointer chooses the nearest of them, and the arrow keys go through them.
 * The chart has an `input` of the type `range`, so the arrow keys and a screen reader go through the same times.
 * The view writes no inline style and no inline script.
 */
export function createLine(container: HTMLElement, options: LineOptions): LineView {
  const { make, shape, text, sign } = chartElements(container.ownerDocument);
  const words: LineWords = { ...LINE_WORDS, ...options.words };
  let data = options.data;
  // The options have each part of the first look.
  let look: LineLook = options;
  let faults = checkLine(data, look);
  let lines = lineSet(data, look);
  let names = lineNames(lines, words);
  let format = lineFormat(lines, look.format);
  let model: LineModel | undefined;
  /** The space for the texts of the axes of the values. The view measures the texts after it draws them. */
  let left = LINE_INSET.left;
  let chosen: number | undefined;
  /** The place of the pointer: its nearest time, and the value at its height. */
  let pointed: { readonly index: number | undefined; readonly value: number } | undefined;
  const { selection } = options;
  /** One point of the data: the index of its stop, the index of its series, and the keys of its records. */
  interface Spot {
    readonly at: number;
    readonly series: number;
    readonly value: number;
    readonly keys: readonly string[];
  }
  /** This function gives the points of the data with the keys of their records. */
  const spotsOf = (): readonly Spot[] => {
    if (selection === undefined) return [];
    // Each series goes through the stops of a time from the first one.
    const first = new Map<number, number>();
    lines.times.forEach((time, at) => void (first.has(time) || first.set(time, at)));
    const series = new Map(lines.series.map(({ name }, at) => [name, { index: at, next: new Map<number, number>() }]));
    return data.points.map((point, index) => {
      const line = series.get(point.series ?? "")!, at = line.next.get(point.time) ?? first.get(point.time) ?? 0;
      line.next.set(point.time, at + 1);
      return { at, series: line.index, value: point.value, keys: selection.keys(point, index) };
    });
  };
  let spots = spotsOf();
  /** This function gives the keys of the records at one time. */
  const recordsAt = (at: number | undefined): readonly string[] => spots.flatMap((spot) => (spot.at === at ? spot.keys : []));

  const has = (list: readonly string[] | undefined, index: number): boolean => list?.includes(lines.series[index]?.name ?? "") === true;
  /** This function gives the color of a series for the style sheet: its number from 1, or `muted`. */
  const colorOf = (index: number): string => (has(look.muted, index) ? "muted" : String(index + 1));
  /** This function gives the line of a series. A dashed series has a dashed line. */
  const lineShape = (index: number, d: string): SVGPathElement => shape("path", "visuals-line-line", { d, "data-series": colorOf(index), ...(has(look.dashed, index) && { "data-dash": "" }) });
  const lineSign = (index: number): SVGSVGElement => sign(lineShape(index, KEY_LINE));
  /** This function gives the items of each layer, in one list. */
  const layersOf = <Item>(read: (layer: LineLayer) => readonly Item[] | undefined): readonly Item[] => (look.layers ?? []).flatMap((layer) => read(layer) ?? []);
  const layered = (part: "below" | "above", drawn: LineModel): readonly SVGElement[] => layersOf((layer) => layer[part]?.({ model: drawn, set: lines, names, series: colorOf, shape }));
  const notesAt = (index: number): readonly LineLayerNote[] => layersOf((layer) => layer.notes?.(lines, index));
  /** This function logs the parts of the options that the chart does not draw, when they change. */
  const logOmissions = omissionLog("line", options.logger);
  const bandSign = (index: number): SVGSVGElement => sign(shape("rect", "visuals-line-band", { x: 0, y: 1, width: 16, height: 8, rx: 2, "data-series": colorOf(index) }));

  const element = make("div", "visuals-chart visuals-line");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-line-plot");
  const range = make("input", "visuals-line-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-line-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-line-message");
  plot.append(range, svg, message);
  const readout = make("p", "visuals-line-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  const valueTitle = axisTitle(make), timeTitle = axisTitle(make);
  element.append(legend, valueTitle, plot, timeTitle, readout);

  /** The state of the data: data with a fault and data with no point have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : lines.times.length === 0 ? "empty" : "ready");
  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("line", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.points.length });

  /** This function shows the parts of the chart that do not change with its size: the name, the legend, the slider and the message. */
  function drawFrame(): void {
    const now = state();
    const entry = (part: SVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    showTitle(valueTitle, "y", now === "ready" ? look.titles : undefined);
    showTitle(timeTitle, "x", now === "ready" ? look.titles : undefined);
    // The plot of the difference gives the picture more height.
    element.toggleAttribute("data-difference", now === "ready" && lines.difference !== undefined && lines.difference.points.length > 0);
    // One line with no band and no reference line needs no legend: the name of the chart tells what it is.
    const single = names.series.length === 1 && names.bands[0] === undefined && names.references.length === 0;
    const entries = now !== "ready" || single ? [] : names.series.flatMap((name, at) => [entry(lineSign(at), name), ...[names.bands[at]].flatMap((band) => (band === undefined ? [] : [entry(bandSign(at), band)]))]);
    const references = now !== "ready" ? [] : lines.references.map((line) => entry(sign(shape("path", "visuals-line-reference", referenceMark(KEY_LINE, line))), line.name));
    legend.replaceChildren(...entries, ...references);
    void logOmissions(look.label ?? "", now === "ready" ? [...lineOmissions(lines, look), ...layersOf((layer) => layer.omissions?.(lines))] : []);
    range.max = String(Math.max(0, lines.times.length - 1));
    range.disabled = now !== "ready";
    if (!(Number(range.value) < lines.times.length)) range.value = "0";
    message.hidden = now === "ready";
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
  }

  /** The line and the dots of the chosen time. The style sheet shows them only with the attribute `data-on`. */
  const cross = shape("g", "visuals-line-cross");
  /** The dots of the points with a selected record. */
  const picked = shape("g", "visuals-line-picked");

  /** This function puts the parts of a model in the page, and gives the texts of the axes. */
  function paint(next: LineModel): { readonly values: readonly SVGTextElement[]; readonly times: readonly SVGTextElement[] } {
    const below = next.difference;
    const valueTexts = (ticks: readonly ChartTick[]): SVGTextElement[] => ticks.map((tick) => text(tick.text, { x: fmt(next.plot.x - TICK_GAP), y: fmt(tick.at), dy: "0.32em", "text-anchor": "end" }));
    const grid = (box: Rect, ticks: readonly ChartTick[]): SVGPathElement => shape("path", "visuals-chart-grid", { d: linesAcross(box, ticks.map((tick) => tick.at)) });
    const zero = (box: Rect, at: number): SVGPathElement => shape("path", "visuals-chart-zero", { d: linesAcross(box, [at]) });
    const values = [...valueTexts(next.yTicks), ...valueTexts(below?.yTicks ?? [])];
    // The texts of the time are below the last plot. The two plots have the same axis of the time.
    const foot = below?.plot ?? next.plot;
    const times = next.xTicks.map((tick) => text(tick.text, { x: fmt(tick.at), y: fmt(foot.y + foot.h + TICK_GAP), dy: "0.8em", "text-anchor": tick.align }));
    const head = shape("text", "visuals-line-head", { x: fmt(next.plot.x), y: fmt((below?.plot.y ?? 0) - HEAD_GAP) });
    head.textContent = names.difference ?? "";
    // A muted line is behind each line with a color.
    const ordered = next.lines.map((line, at) => ({ line, at })).sort((a, b) => Number(has(look.muted, b.at)) - Number(has(look.muted, a.at)));
    svg.replaceChildren(
      grid(next.plot, next.yTicks),
      ...(next.zero === undefined ? [] : [zero(next.plot, next.zero)]),
      ...values,
      ...times,
      ...layered("below", next),
      ...ordered.flatMap(({ line, at }) => (line.band === "" ? [] : [shape("path", "visuals-line-band", { d: line.band, "data-series": colorOf(at) })])),
      // A reference line is below the lines of the data, and its name is above them.
      ...next.references.map((line) => shape("path", "visuals-line-reference", referenceMark(line.path, line))),
      // A line has the color of the surface around it. Thus a person sees the line on the bands.
      ...ordered.flatMap(({ line, at }) => [
        shape("path", "visuals-line-halo", { d: line.path }),
        lineShape(at, line.path),
        // A part with no length has round ends, so it is a dot. One path has all the dots of a line.
        ...(line.together.length === 0 ? [] : [shape("path", "visuals-line-points", { d: line.together.map((place) => `M${fmt(place.x)} ${fmt(place.y)}h0`).join(""), "data-series": colorOf(at) })]),
      ]),
      ...next.references.map((line) => {
        const name = shape("text", "visuals-line-reference-name", { x: fmt(line.label.x), y: fmt(line.label.y), "text-anchor": "end" });
        name.textContent = line.name;
        return name;
      }),
      ...(below === undefined ? [] : [head, grid(below.plot, below.yTicks), zero(below.plot, below.zero), shape("path", "visuals-line-line", { d: below.path, "data-series": "difference" })]),
      ...layered("above", next),
      picked,
      cross,
    );
    return { values, times };
  }

  /** This function draws the picture for the size of the plot. A plot with no size has no picture. */
  function draw(): void {
    const size = { width: plot.clientWidth, height: plot.clientHeight };
    if (state() !== "ready" || size.width <= 0 || size.height <= 0) {
      model = undefined;
      svg.replaceChildren();
      showSelection();
      show();
      return;
    }
    const drawn = (): LineModel => linePicture(lines, size, { ...look, inset: { left } });
    model = drawn();
    let texts = paint(model);
    // The texts of the axes of the values get the space that they need. A picture that is not in view has no measure.
    const need = leftFor(texts.values, left);
    if (need !== left) {
      left = need;
      model = drawn();
      texts = paint(model);
    }
    thinTexts(texts.times);
    showSelection();
    show();
  }

  /** This function gives the place of a value in a plot, in CSS pixels. */
  const placeOf = (box: Rect, axis: ChartAxis, value: number): number => box.y + (1 - axisPart(axis, value)) * box.h;

  /** This function shows the points with a selected record as dots. The dot is empty when only some records of the point are selected. */
  function showSelection(): void {
    if (selection === undefined) return;
    svg.toggleAttribute("data-selection", selection.model.keys().size > 0);
    picked.replaceChildren(
      ...spots.flatMap(({ at, series, value, keys }) => {
        const part = selectedPart(selection.model, keys);
        const x = model?.times[at];
        if (model === undefined || x === undefined || part === undefined) return [];
        const dot = shape("circle", "visuals-line-dot", { cx: fmt(x), cy: fmt(placeOf(model.plot, model.y, value)), r: PICKED_DOT, "data-series": colorOf(series) });
        markSelected(dot, part);
        return [dot];
      }),
    );
  }

  /** This function shows the chosen time: the line and the dots in the picture, the readout, and the text of the slider. */
  function show(): void {
    const ready = state() === "ready";
    const here = ready ? lineReadout(lines, Number(range.value)) : undefined;
    const told = here === undefined ? (message.textContent ?? "") : [lineText(lines, here, look.format, words), ...notesAt(here.index).map((note) => `${words.item(note.name, note.value)}.`)].join(" ");
    set(range, "aria-valuetext", here === undefined || selection === undefined ? told : selectedText(told, selectedPart(selection.model, recordsAt(here.index)), selection.words));
    const values = ready && chosen !== undefined ? lineReadout(lines, chosen) : undefined;
    if (values === undefined) {
      cross.removeAttribute("data-on");
      cross.replaceChildren();
      readout.replaceChildren();
      return;
    }
    const item = (name: string, value: string, ...part: SVGElement[]): HTMLSpanElement => {
      const number = make("span", "visuals-line-value");
      number.textContent = value;
      const span = make("span", "visuals-line-item");
      span.append(...part, `${name} `, number);
      return span;
    };
    const at = make("span", "visuals-line-at");
    at.textContent = format.x(values.time);
    const order = look.shown?.(values, pointed?.index === values.index ? pointed.value : undefined) ?? lines.series.map((_, series) => series);
    /** The lines of the readout that have a value at this time. */
    const seen = order.flatMap((series) => {
      const knot = values.values[series];
      return knot ? [{ series, knot }] : [];
    });
    const parts = [
      at,
      ...seen.flatMap(({ series, knot }) => {
        const line = item(names.series[series] ?? "", format.y(knot.value), lineSign(series));
        return knot.band === undefined ? [line] : [line, item(names.bands[series] ?? "", words.span(format.y(knot.band.from), format.y(knot.band.to)), bandSign(series))];
      }),
      ...(values.difference === undefined ? [] : [item(names.difference ?? "", format.difference(values.difference))]),
      ...notesAt(values.index).map((note) => item(note.name, note.value)),
    ];
    readout.replaceChildren(...(order.length === 0 ? [] : parts));
    if (model === undefined) return;
    const { plot: box, difference: below, y: axis } = model;
    const x = model.times[values.index] ?? box.x;
    const dot = (y: number, series: number | string): SVGCircleElement => shape("circle", "visuals-line-dot", { cx: fmt(x), cy: fmt(y), r: DOT, "data-series": series });
    const foot = below?.plot ?? box;
    cross.replaceChildren(
      shape("path", "visuals-line-rule", { d: `M${fmt(x)} ${fmt(box.y)}V${fmt(foot.y + foot.h)}` }),
      ...seen.map(({ series, knot }) => dot(placeOf(box, axis, knot.value), colorOf(series))),
      ...(below === undefined || values.difference === undefined ? [] : [dot(placeOf(below.plot, below.y, values.difference), "difference")]),
    );
    cross.setAttribute("data-on", "");
  }

  /** This function sets the chosen time by its index. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && lines.times[index] !== undefined && state() === "ready" ? index : undefined;
    const moved = next !== chosen;
    // The pointer can go to a different line at the same time.
    if (!moved && look.shown === undefined) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell && moved) options.onTime?.(next === undefined ? undefined : lines.times[next]);
  }

  /** This function gives the time that is nearest to a pointer, and it keeps the value at the pointer. */
  const under = (event: MouseEvent): number | undefined => {
    if (model === undefined) return undefined;
    const corner = svg.getBoundingClientRect();
    const index = lineTimeAt(model, event.clientX - corner.left, event.clientY - corner.top);
    const { plot: box, y: axis } = model;
    pointed = { index, value: axis.max - ((event.clientY - corner.top - box.y) / box.h) * (axis.max - axis.min) };
    return index;
  };
  const unchoose = followChoice(
    plot,
    range,
    under,
    () => chosen,
    (index) => {
      choose(index, true);
    },
  );

  const unpick =
    selection &&
    followPicks(
      plot,
      range,
      under,
      (index, event) => {
        choose(index, true);
        pickKeys(selection.model, state() === "ready" ? recordsAt(index) : [], event);
      },
      () => {
        selection.model.clear();
      },
      true,
    );
  const unlisten = selection?.model.listen(() => {
    showSelection();
    show();
  });
  if (selection !== undefined) {
    element.toggleAttribute("data-select", true);
    // A screen reader tells the keys that select the chosen time.
    range.setAttribute("aria-keyshortcuts", PICK_KEYS);
  }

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
      // The slider and the choice stay at their time. New data can have more times before them.
      const stop = Number(range.value), here = lines.times[stop], turn = turnOf(lines.times, stop);
      const kept = chosen === undefined ? undefined : here;
      data = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      faults = checkLine(data, look);
      lines = lineSet(data, look);
      names = lineNames(lines, words);
      format = lineFormat(lines, look.format);
      spots = spotsOf();
      let index = here === undefined ? -1 : lines.times.indexOf(here);
      for (let left = turn; index >= 0 && left > 0 && lines.times[index + 1] === here; left -= 1) index += 1;
      chosen = kept === undefined || index < 0 || state() !== "ready" ? undefined : index;
      render("data", () => {
        drawFrame();
        range.value = String(Math.max(0, index));
        draw();
        return facts();
      });
    },
    time: () => (chosen === undefined ? undefined : lines.times[chosen]),
    setTime(time): void {
      const nearest = time === undefined ? undefined : nearestAt(lines.times, time);
      const same = nearest !== undefined && chosen !== undefined && lines.times[nearest] === lines.times[chosen];
      choose(same ? chosen : nearest, false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unchoose();
      unpick?.();
      unlisten?.();
      element.remove();
    },
  };
}

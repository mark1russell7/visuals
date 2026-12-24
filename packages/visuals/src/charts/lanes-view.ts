import type { Rect } from "@mark1russell7/layout-contract";
import { KEY_LINE, TEXT_GAP, TICK_GAP, chartElements, followChoice, followSize, hasFocus, leftForWidths, setAttribute as set, textBox, thinEvery, type ChartAttributes, type TextSpan } from "./dom.ts";
import { pixel as fmt, type ChartTick } from "./frame.ts";
import { LANES_INSET, LANES_WORDS, checkLanes, laneBarState, laneBarText, laneBarTexts, laneOver, lanesBarAt, lanesBases, lanesFormat, lanesHeads, lanesPicture, lanesText, type LaneBar, type LaneBarPicture, type LaneBarTexts, type Lanes, type LanesBases, type LanesFault, type LanesFormat, type LanesPicture, type LanesTexts, type LanesWords } from "./lanes-model.ts";
import { linkMarks } from "./linked-marks.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** This function tells if two texts of one line touch: the space between them is less than `TEXT_GAP`. It is here, so that a view with no such texts does not load it. */
const textsTouch = (a: TextSpan, b: TextSpan): boolean => a.x < b.x + b.width + TEXT_GAP && a.x + a.width > b.x - TEXT_GAP;

/** The parts of the look of lanes that change with the data. */
export interface LanesLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the numbers: the ticks, the heads of the lanes, the readout and the text for a screen reader. */
  readonly format?: LanesFormat | undefined;
}

/** The options of the view of lanes. */
export interface LanesOptions extends LanesLook {
  /** The name of the chart for a person who does not see it, for example "The memory of the host in the last hour". */
  readonly label: string;
  /** The first data of the chart. */
  readonly lanes: Lanes;
  /** The words of the chart. The default is `LANES_WORDS`. */
  readonly words?: Partial<LanesWords> | undefined;
  /**
   * This function starts after a person chooses a bar with a pointer or a key, or leaves the chart.
   * The index is the index of the bar in `lanesBars`, and `id` is the id of the bar. A page shows the details of that bar.
   */
  readonly onBar?: ((index: number | undefined, id: string | undefined) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A bar with a selected record keeps its color, and each other one has less color.
   * A click, or Enter or Space on the chosen one, selects its records. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<LaneBar> | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
}

/** The view of lanes in a page. It has a legend, the picture with one plot for each lane, and a readout of the chosen bar. */
export interface LanesView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  lanes(): Lanes;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault. */
  faults(): readonly LanesFault[];
  /**
   * This function sets new data, and optionally a new look. A part of the look that it does not get stays.
   *
   * A bar can have the same `id` in the data before and after. It then keeps its element, its place in the lane and the choice of a person.
   * The chosen bar of the slider is thus the same bar at a different index. A chosen bar that is not in the new data is not chosen any more.
   * The view changes only the parts that are different, so a page can use this function for each step of live data.
   */
  setLanes(lanes: Lanes, look?: LanesLook): void;
  /** This function gives the index of the chosen bar, or `undefined` when the chart shows no bar. */
  bar(): number | undefined;
  /** This function sets the chosen bar from the page, by its index or by its id. It does not start `onBar`. */
  setBar(bar: number | string | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The distance between two lines of a hatch, in CSS pixels. */
const HATCH = 6;

/** The space between the plot of a lane and its head, in CSS pixels. */
const HEAD_GAP = 12;

/** The space between a bar and the bar next to it, in CSS pixels. The surface shows in this space, so two bars of one color stay two bars. */
const BAR_GAP = 2;

/** The box of the sign of a part in a legend. */
const KEY: Rect = { x: 0, y: 0, w: 16, h: 10 };

/** The box of a bar in the sign of a part. */
const KEY_BAR: Rect = { x: 1, y: 1, w: 14, h: 8 };

/** The count of the colors of the groups. Each pattern has this count of groups. */
const COLORS = 3;

/** This function gives the path of a hatch in a box: diagonal lines at one distance. The lines of two boxes are on one grid. */
function hatch(box: Rect): string {
  let d = "";
  for (let at = HATCH - ((box.x + box.y) % HATCH); at < box.w + box.h; at += HATCH) {
    d += `M${fmt(box.x + Math.max(0, at - box.h))} ${fmt(box.y + Math.min(at, box.h))}L${fmt(box.x + Math.min(at, box.w))} ${fmt(box.y + Math.max(0, at - box.w))}`;
  }
  return d;
}

/** This function gives the path of stripes in a box. They go down to the right, and the lines of a hatch go up. They start at the box, so they move with a bar. */
function stripes(box: Rect): string {
  if (box.h <= 0) return "";
  let d = "";
  for (let at = HATCH / 2; at < box.w + box.h; at += HATCH) {
    d += `M${fmt(box.x + Math.max(0, at - box.h))} ${fmt(box.y + Math.max(0, box.h - at))}L${fmt(box.x + Math.min(at, box.w))} ${fmt(box.y + Math.min(box.h, box.h + box.w - at))}`;
  }
  return d;
}

/** This function gives the path of dots in a box: rows of short lines, and the style sheet makes a dot from each. A box that is too small has no dot. */
function dots(box: Rect): string {
  if (box.w < HATCH || box.h <= 0) return "";
  const rows = Math.max(1, Math.floor(box.h / HATCH));
  let d = "";
  for (let at = 0; at < rows; at += 1) d += `M${fmt(box.x + HATCH / 2)} ${fmt(box.y + box.h / 2 + (at - (rows - 1) / 2) * HATCH)}H${fmt(box.x + box.w - 1)}`;
  return d;
}

/** This function gives the path of the pattern of a group in a box. The first groups are full, so they have no path. */
const patternOf = (group: number, box: Rect): string => (group < COLORS ? "" : group < COLORS * 2 ? stripes(box) : dots(box));

/** This function gives the number of the color of a group. The style sheet has the colors 1 to 3. */
const colorOf = (group: number): number => (group % COLORS) + 1;

/** One part of a mark: the name of its element, the name of its class and its attributes. */
interface Part {
  readonly tag: "rect" | "path";
  readonly name: string;
  readonly attributes: ChartAttributes;
}

/** The mark of a bar, and the element of each of its parts by the class of the part. */
interface Mark {
  readonly element: SVGGElement;
  readonly parts: Map<string, SVGElement>;
}

/** This function gives the parts of the mark of a bar, from the back to the front. */
function partsOf(bar: LaneBarPicture): readonly Part[] {
  const from = bar.box.x + BAR_GAP / 2;
  const to = Math.max(from + 1, bar.box.x + bar.box.w - BAR_GAP / 2);
  // A thin bar has its floor width after its end. So a bar that ended, or a bar with no state, is solid to `to` and has no ghost.
  const split = bar.state === "done" || bar.state === undefined ? to : Math.max(from, Math.min(to, bar.ghost));
  const y = bar.box.y + BAR_GAP / 2;
  const h = Math.max(1, bar.box.h - BAR_GAP);
  const series = { "data-series": colorOf(bar.group) };
  const parts: Part[] = [];
  const rect = (name: string, box: Rect, more: ChartAttributes = {}): void => {
    parts.push({ tag: "rect", name, attributes: { x: fmt(box.x), y: fmt(box.y), width: fmt(box.w), height: fmt(box.h), rx: 2, ...series, ...more } });
  };
  /** The boxes with the full color, and the boxes with less color. A pattern has a different color on each. */
  const full: Rect[] = [];
  const light: Rect[] = [];
  const solid = { x: from, y, w: split - from, h };
  if (solid.w >= 0.5) {
    if (bar.used === undefined) {
      rect("visuals-lanes-bar", solid);
      full.push(solid);
    } else {
      const part = bar.box.h > 0 ? (bar.used.h / bar.box.h) * h : h;
      rect("visuals-lanes-bar", solid, { "data-held": "" });
      if (part > 0) rect("visuals-lanes-used", { ...solid, y: y + h - part, h: part });
      full.push({ ...solid, y: y + h - part, h: part });
      light.push({ ...solid, h: h - part });
    }
  }
  const ghost = { x: split, y, w: to - split, h };
  if (ghost.w >= 0.5) {
    rect("visuals-lanes-ghost", ghost);
    light.push(ghost);
  }
  const pattern = (name: string, boxes: readonly Rect[]): void => {
    const d = boxes.map((box) => patternOf(bar.group, box)).join("");
    if (d !== "") parts.push({ tag: "path", name, attributes: { d, "data-pattern": bar.group < COLORS * 2 ? "stripes" : "dots", ...series } });
  };
  pattern("visuals-lanes-pattern", full);
  pattern("visuals-lanes-pattern-light", light);
  return parts;
}

/** This function gives the part of its line that a text of a tick has. */
const spanOf = (tick: ChartTick, width: number): TextSpan => ({ x: tick.at - (tick.align === "start" ? 0 : tick.align === "end" ? width : width / 2), width });

/**
 * This function makes the view of lanes in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each lane has its own plot and its own axis of the sizes, and all lanes have one axis of the time.
 * A bar is solid for the time that is past, and a ghost for the time after the present. A planned bar is a ghost.
 * A pointer chooses the bar below it, and the readout shows that bar.
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the bars.
 * The view writes no inline style and no inline script.
 *
 * The elements of the picture stay for new data. The view sets only the attributes that change, so a chart with live data does little work.
 */
export function createLanes(container: HTMLElement, options: LanesOptions): LanesView {
  const page = container.ownerDocument;
  const { make, shape, text, sign } = chartElements(page);
  const words: LanesWords = { ...LANES_WORDS, ...options.words };
  const log = omissionLog("lanes", options.logger, CHART_FAULT_MESSAGE);
  let lanes = options.lanes;
  let look: LanesLook = { label: options.label, format: options.format };
  let faults = checkLanes(lanes);
  /** The bases of the bars with an id. They come from the data before, so a bar keeps its place. */
  let bases: LanesBases | undefined;
  /** The bars of the chart with the index of their lane, in the sequence of their indexes. Data with a fault has no bar. */
  let bars: readonly { readonly bar: LaneBar; readonly lane: number }[] = [];
  let format: LanesTexts = lanesFormat({ lanes: [] });
  let picture: LanesPicture | undefined;
  /** The mark of each bar of the picture: by the id of the bar, or by its index when it has no id. */
  const marks = new Map<string, Mark>();
  /** The width of each text of an axis that the view measured. A new size and a new font remove them. */
  const widths = new Map<string, number>();
  /** The space for the texts of the axes of the sizes. The view measures the texts after it draws them. */
  let left = LANES_INSET.left;
  let chosen: number | undefined;

  /** The sign of a bar, of a ghost or of a bar with a used part. A sign with no group has the color of no group. */
  const barSign = (kind: "bar" | "ghost" | "used", group: number | undefined): SVGSVGElement => {
    const series = { rx: 2, "data-series": group === undefined ? 0 : colorOf(group) };
    const box = { x: KEY_BAR.x, y: KEY_BAR.y, width: KEY_BAR.w, height: KEY_BAR.h };
    const d = group === undefined || kind === "used" ? "" : patternOf(group, KEY_BAR);
    return sign(
      shape("rect", `visuals-lanes-${kind === "ghost" ? "ghost" : "bar"}`, { ...box, ...series, ...(kind === "used" ? { "data-held": "" } : {}) }),
      ...(kind === "used" ? [shape("rect", "visuals-lanes-used", { ...box, y: 5, height: 4, ...series })] : []),
      ...(d === "" ? [] : [shape("path", `visuals-lanes-pattern${kind === "ghost" ? "-light" : ""}`, { d, "data-pattern": (group ?? 0) < COLORS * 2 ? "stripes" : "dots", "data-series": series["data-series"] })]),
    );
  };

  const element = make("div", "visuals-chart visuals-lanes");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-lanes-plot");
  const range = make("input", "visuals-lanes-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-lanes-picture", { "aria-hidden": "true", focusable: "false" });
  /** The layers of the picture, from the back to the front. They stay for each data. */
  const back = shape("g", "visuals-lanes-back");
  const grid = shape("path", "visuals-chart-grid");
  const ticks = shape("g", "visuals-lanes-ticks");
  const over = shape("path", "visuals-lanes-over");
  const barLayer = shape("g", "visuals-lanes-marks");
  const zero = shape("path", "visuals-chart-zero");
  // The line of the capacity is on top of the bars, so a person sees the bars that go above it.
  const capacity = shape("path", "visuals-lanes-capacity");
  const markerLine = shape("path", "visuals-lanes-marker");
  const nowLine = shape("path", "visuals-lanes-now");
  const front = shape("g", "visuals-lanes-front");
  /** This function gives a list of elements in a layer that has the count of a picture. It makes or removes only the difference. */
  const listIn = <T extends SVGElement>(layer: SVGElement, create: () => T): ((count: number) => readonly T[]) => {
    const items: T[] = [];
    return (count) => {
      while (items.length > count) items.pop()?.remove();
      while (items.length < count) {
        const item = create();
        items.push(item);
        layer.append(item);
      }
      return items;
    };
  };
  const strongText = (): SVGTextElement => {
    const item = text("", {});
    item.classList.add("visuals-lanes-at");
    return item;
  };
  const futures = listIn(back, () => shape("rect", "visuals-lanes-future"));
  const heads = listIn(back, () => shape("text", "visuals-lanes-head"));
  const values = listIn(ticks, () => text("", {}));
  const steps = listIn(ticks, () => text("", {}));
  const names = listIn(front, strongText);
  const message = make("p", "visuals-lanes-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-lanes-summary");
  const readout = make("p", "visuals-lanes-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, summary, readout);

  /** This function gives the index of the bar below a pointer. */
  const under = (event: MouseEvent): number | undefined => {
    const box = svg.getBoundingClientRect();
    return picture === undefined ? undefined : lanesBarAt(picture, { x: event.clientX - box.left, y: event.clientY - box.top });
  };
  /** The link of the bars to the shared selection of the page. */
  const links = linkMarks(options.selection, {
    element,
    picture: svg,
    plot,
    range,
    rows: () => bars.map(({ bar }) => bar),
    marks: () => bars.map((_, index) => marks.get(keyOf(index))?.element),
    under,
    choose: (index) => {
      choose(index, true);
    },
    draw: () => {
      show();
    },
  });

  /** The state of the data: lanes with a fault and a chart with no lane have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : lanes.lanes.length === 0 ? "empty" : "ready");
  /** This function records each render with a span and the metrics of the render. The marks are the bars that the chart draws. */
  const render = renderTelemetry("lanes", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: bars.length });

  /** This function sets the attributes of an element, and the text of a text. An attribute with the same value stays. */
  function put(target: SVGElement, attributes: ChartAttributes, content?: string): void {
    for (const [name, value] of Object.entries(attributes)) set(target, name, String(value));
    if (content !== undefined && target.textContent !== content) target.textContent = content;
  }

  /** This function gives the width of a text of an axis. It measures each text one time. A picture that is not in view has no measure. */
  function widthOf(content: string, strong = false): number {
    const key = `${strong ? "strong" : "plain"} ${content}`;
    const known = widths.get(key);
    if (known !== undefined) return known;
    const item = strong ? strongText() : text("", {});
    item.textContent = content;
    ticks.append(item);
    const width = textBox(item)?.width ?? 0;
    item.remove();
    if (width > 0) widths.set(key, width);
    return width;
  }

  /** The sign of the parts that the legend shows. */
  let legendKey = "";

  /** This function shows the legend. Data with the same parts keeps the legend of the data before. */
  function drawLegend(ready: boolean): void {
    const groups = lanes.groups ?? [];
    const many = groups.length > 1;
    // A bar that did not end has a ghost. In a chart with groups, the sign of a ghost has the color of no group.
    const parts = {
      ghost: bars.some(({ bar }) => (laneBarState(bar, lanes.now) ?? "done") !== "done"),
      used: bars.some(({ bar }) => bar.used !== undefined),
      capacity: ready && lanes.lanes.some((lane) => lane.capacity !== undefined || (lane.capacitySteps ?? []).length > 0),
      over: ready && lanes.lanes.some((lane) => laneOver(lane).length > 0),
    };
    const key = JSON.stringify([groups, parts]);
    if (key === legendKey) return;
    legendKey = key;
    const entry = (part: SVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    legend.replaceChildren(
      ...(many ? groups.map((name, at) => entry(barSign("bar", at), name)) : []),
      ...(parts.used ? [entry(barSign("used", many ? undefined : 0), words.used)] : []),
      ...(parts.ghost ? [entry(barSign("ghost", many ? undefined : 0), words.planned)] : []),
      ...(parts.capacity ? [entry(sign(shape("path", "visuals-lanes-capacity", { d: KEY_LINE })), words.capacity)] : []),
      ...(parts.over ? [entry(sign(shape("path", "visuals-lanes-over", { d: hatch(KEY) })), words.over)] : []),
    );
  }

  /**
   * This function shows the parts of the chart that do not change with its size.
   * They are the name, the legend, the slider, the message and the text of the chart.
   */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    bars = ready ? lanes.lanes.flatMap((lane, at) => lane.bars.map((bar) => ({ bar, lane: at }))) : [];
    links.read();
    bases = ready ? lanesBases(lanes, bases) : undefined;
    format = lanesFormat(ready ? lanes : { lanes: [] }, look.format);
    set(element, "data-state", now);
    set(element, "data-lanes", String(lanes.lanes.length));
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    drawLegend(ready);
    range.max = String(Math.max(0, bars.length - 1));
    range.disabled = bars.length === 0;
    if (!(Number(range.value) < bars.length)) range.value = "0";
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    const told = ready ? lanesText(lanes, look.format, words) : "";
    if (summary.textContent !== told) summary.textContent = told;
    // A draw with the same faults as the draw before it gives no record.
    void log(look.label ?? "", faults);
  }

  /** This function draws the mark of each bar of a picture. A bar with an id keeps its element at each index. */
  function paintBars(next: LanesPicture): void {
    const old = new Set(marks.keys());
    for (const bar of next.bars) {
      const key = keyOf(bar.index);
      old.delete(key);
      let mark = marks.get(key);
      if (mark === undefined) {
        mark = { element: shape("g", "visuals-lanes-mark"), parts: new Map() };
        marks.set(key, mark);
        barLayer.append(mark.element);
      }
      const parts = partsOf(bar);
      const same = parts.length === mark.parts.size && parts.every((part) => mark.parts.has(part.name));
      const elements = parts.map((part) => mark.parts.get(part.name) ?? shape(part.tag, part.name));
      parts.forEach((part, at) => {
        const target = elements[at];
        if (target === undefined) return;
        put(target, part.attributes);
        if (!("data-held" in part.attributes)) target.removeAttribute("data-held");
      });
      if (same) continue;
      mark.parts.clear();
      parts.forEach((part, at) => {
        const target = elements[at];
        if (target !== undefined) mark.parts.set(part.name, target);
      });
      mark.element.replaceChildren(...elements);
    }
    for (const key of old) {
      marks.get(key)?.element.remove();
      marks.delete(key);
    }
  }

  /** The name of the mark of a bar: its id, or its index when it has no id. */
  function keyOf(index: number): string {
    const id = bars[index]?.bar.id;
    return id === undefined ? `at ${String(index)}` : `id ${id}`;
  }

  /** This function puts the parts of a picture in the page. */
  function paint(next: LanesPicture): void {
    const told = lanesHeads(lanes, look.format, words);
    const last = next.lanes[next.lanes.length - 1]?.plot ?? { x: 0, y: 0, w: 0, h: 0 };
    const now = next.now;
    let lines = "";
    let zeros = "";
    let overs = "";
    let limits = "";
    let nows = "";
    let named = "";
    const shades = futures(now === undefined ? 0 : next.lanes.length);
    const titles = heads(next.lanes.length);
    const sizes = values(next.lanes.reduce((count, lane) => count + lane.yTicks.length, 0));
    let at = 0;
    next.lanes.forEach((lane, index) => {
      const box = lane.plot;
      const across = (y: number): string => `M${fmt(box.x)} ${fmt(y)}H${fmt(box.x + box.w)}`;
      const down = (x: number): string => `M${fmt(x)} ${fmt(box.y)}V${fmt(box.y + box.h)}`;
      for (const tick of lane.yTicks) {
        lines += across(tick.at);
        const item = sizes[at++];
        if (item !== undefined) put(item, { x: fmt(box.x - TICK_GAP), y: fmt(tick.at), dy: "0.32em", "text-anchor": "end" }, tick.text);
      }
      zeros += across(box.y + box.h);
      for (const part of lane.over) overs += hatch(part);
      if (lane.limit.length > 0) limits += `M${lane.limit.map((point) => `${fmt(point.x)} ${fmt(point.y)}`).join("L")}`;
      for (const marker of next.markers) named += down(marker.at);
      const shade = shades[index];
      if (now !== undefined && shade !== undefined) {
        // The time after the present has a different surface.
        put(shade, { x: fmt(now.at), y: fmt(box.y), width: fmt(box.x + box.w - now.at), height: fmt(box.h) });
        nows += down(now.at);
      }
      const title = titles[index];
      if (title !== undefined) put(title, { x: 0, y: fmt(box.y - HEAD_GAP) }, told[index] ?? "");
    });
    for (const [path, d] of [[grid, lines], [zero, zeros], [over, overs], [capacity, limits], [markerLine, named], [nowLine, nows]] as const) set(path, "d", d);
    paintBars(next);

    // The text at the line of the present stays. Then each marker gets a text that touches no such text, and then the axis gets its texts.
    const taken: { readonly tick: ChartTick; readonly span: TextSpan }[] = [];
    for (const tick of [...(now === undefined ? [] : [{ ...now, text: words.now }]), ...next.markers]) {
      const span = spanOf(tick, widthOf(tick.text, true));
      if (span.width === 0 || !taken.some((other) => textsTouch(span, other.span))) taken.push({ tick, span });
    }
    const spans = next.xTicks.map((tick) => spanOf(tick, widthOf(tick.text)));
    const every = thinEvery(spans);
    const kept = next.xTicks.filter((_, index) => {
      const span = spans[index];
      return index % every === 0 && (span === undefined || span.width === 0 || !taken.some((other) => other.span.width > 0 && textsTouch(span, other.span)));
    });
    const line = { y: fmt(last.y + last.h + TICK_GAP), dy: "0.8em" };
    const place = (items: readonly SVGTextElement[], shown: readonly ChartTick[]): void => {
      shown.forEach((tick, index) => {
        const item = items[index];
        if (item !== undefined) put(item, { ...line, x: fmt(tick.at), "text-anchor": tick.align }, tick.text);
      });
    };
    place(steps(kept.length), kept);
    const strong = taken.map((item) => item.tick);
    place(names(strong.length), strong);
  }

  /** This function draws the picture for the size of the plot. A plot with no size has no picture. */
  function draw(): void {
    const size = { width: plot.clientWidth, height: plot.clientHeight };
    if (state() !== "ready" || size.width <= 0 || size.height <= 0) {
      picture = undefined;
      svg.replaceChildren();
      show();
      return;
    }
    if (back.parentNode !== svg) svg.replaceChildren(back, grid, ticks, over, barLayer, zero, capacity, markerLine, nowLine, front);
    const drawn = (): LanesPicture => lanesPicture(lanes, size, { inset: { left }, format: look.format, bases });
    let next = drawn();
    // The texts of the axes of the sizes get the space that they need. A picture that is not in view has no measure.
    const need = leftForWidths(
      next.lanes.flatMap((lane) => lane.yTicks.map((tick) => widthOf(tick.text))),
      left,
    );
    if (need !== left) {
      left = need;
      next = drawn();
    }
    picture = next;
    paint(next);
    show();
  }

  /** The texts and the look of the bar that the readout shows. */
  let readoutKey = "";

  /** This function shows the chosen bar: its mark in the picture, the readout, and the text of the slider. */
  function show(): void {
    const textsOf = (index: number | undefined): LaneBarTexts | undefined => {
      const item = index === undefined ? undefined : bars[index];
      return item === undefined ? undefined : laneBarTexts(lanes, item.lane, item.bar, format, words);
    };
    const stop = Number(range.value);
    const here = textsOf(stop);
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : links.text(laneBarText(here, words), stop));
    links.show();
    const on = chosen === undefined ? undefined : keyOf(chosen);
    for (const [key, mark] of marks) mark.element.toggleAttribute("data-on", key === on);
    const bar = chosen === undefined ? undefined : bars[chosen]?.bar;
    const told = textsOf(chosen);
    const key = JSON.stringify([told, bar?.planned, bar?.group, lanes.lanes.length > 1]);
    if (key === readoutKey) return;
    readoutKey = key;
    if (bar === undefined || told === undefined) {
      readout.replaceChildren();
      return;
    }
    const name = make("span", "visuals-lanes-name");
    name.append(barSign(bar.planned === true ? "ghost" : "bar", bar.group ?? 0), words.item(told.name, told.size));
    // A chart with one lane does not tell the lane of a bar.
    const facts = [told.used === undefined ? undefined : words.usedPart(told.used), words.span(told.start, told.end), told.state, told.group, lanes.lanes.length > 1 ? told.lane : undefined].flatMap((value) => {
      if (value === undefined) return [];
      const fact = make("span", "visuals-lanes-fact");
      fact.textContent = value;
      return [fact];
    });
    readout.replaceChildren(name, ...facts);
  }

  /** This function gives the index of the bar with an id. */
  const indexOf = (id: string): number | undefined => {
    const index = bars.findIndex(({ bar }) => bar.id === id);
    return index < 0 ? undefined : index;
  };

  /** This function sets the chosen bar. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < bars.length ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onBar?.(next, next === undefined ? undefined : bars[next]?.bar.id);
  }

  const unchoose = followChoice(
    plot,
    range,
    // The bar of a slider with the focus stays when the pointer is on no bar.
    (event) => under(event) ?? (hasFocus(range) ? chosen : undefined),
    () => chosen,
    (index) => {
      choose(index, true);
    },
  );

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
    () => picture?.size,
    () => {
      render("size", () => {
        // A font that loads later changes the width of a text.
        widths.clear();
        draw();
        return facts();
      });
    },
  );

  return {
    element,
    lanes: () => lanes,
    faults: () => faults,
    setLanes(next, nextLook): void {
      lanes = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      faults = checkLanes(lanes);
      const id = bars[Number(range.value)]?.bar.id;
      render("data", () => {
        drawFrame();
        // A bar with an id stays the bar of the slider, and the chosen bar, at its new index.
        const index = id === undefined ? undefined : indexOf(id);
        if (index !== undefined) range.value = String(index);
        if (chosen !== undefined) chosen = id !== undefined ? index : chosen < bars.length ? chosen : undefined;
        draw();
        return facts();
      });
    },
    bar: () => chosen,
    setBar(bar): void {
      choose(typeof bar === "string" ? indexOf(bar) : bar, false);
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

import type { Rect } from "@mark1russell7/layout-contract";
import { KEY_LINE, TEXT_GAP, TICK_GAP, chartElements, followChoice, followSize, hasFocus, leftFor, setAttribute as set, textBox, thinTexts } from "./dom.ts";
import { pixel as fmt } from "./frame.ts";
import { LANES_INSET, LANES_WORDS, checkLanes, laneBarState, laneBarText, laneOver, lanesBarAt, lanesBars, lanesHeads, lanesPicture, lanesText, type LaneBar, type LaneBarTexts, type Lanes, type LanesFault, type LanesFormat, type LanesPicture, type LanesWords } from "./lanes-model.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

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
   * The index is the index of the bar in `lanesBars`. A page shows the details of that bar.
   */
  readonly onBar?: ((index: number | undefined) => void) | undefined;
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
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setLanes(lanes: Lanes, look?: LanesLook): void;
  /** This function gives the index of the chosen bar, or `undefined` when the chart shows no bar. */
  bar(): number | undefined;
  /** This function sets the chosen bar from the page. It does not start `onBar`. */
  setBar(index: number | undefined): void;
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

/** This function gives the path of a hatch in a box: diagonal lines at one distance. The lines of two boxes are on one grid. */
function hatch(box: Rect): string {
  let d = "";
  for (let at = HATCH - ((box.x + box.y) % HATCH); at < box.w + box.h; at += HATCH) {
    d += `M${fmt(box.x + Math.max(0, at - box.h))} ${fmt(box.y + Math.min(at, box.h))}L${fmt(box.x + Math.min(at, box.w))} ${fmt(box.y + Math.max(0, at - box.w))}`;
  }
  return d;
}

/** The texts of a picture that the view measures after it draws them. */
interface Drawn {
  /** The texts of the axes of the sizes. */
  readonly values: readonly SVGTextElement[];
  /** The texts of the axis of the time. */
  readonly steps: readonly SVGTextElement[];
  /** The text at the line of the present. */
  readonly now: SVGTextElement | undefined;
}

/**
 * This function makes the view of lanes in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each lane has its own plot and its own axis of the sizes, and all lanes have one axis of the time.
 * A bar is solid for the time that is past, and a ghost for the time after the present. A planned bar is a ghost.
 * A pointer chooses the bar below it, and the readout shows that bar.
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the bars.
 * The view writes no inline style and no inline script.
 */
export function createLanes(container: HTMLElement, options: LanesOptions): LanesView {
  const page = container.ownerDocument;
  const { make, shape, text, sign } = chartElements(page);
  const words: LanesWords = { ...LANES_WORDS, ...options.words };
  const log = omissionLog("lanes", options.logger, CHART_FAULT_MESSAGE);
  let lanes = options.lanes;
  let look: LanesLook = { label: options.label, format: options.format };
  let faults = checkLanes(lanes);
  /** The bars of the chart and their texts, in the sequence of their indexes. Data with a fault has no bar. */
  let bars: readonly LaneBar[] = [];
  let texts: readonly LaneBarTexts[] = [];
  let picture: LanesPicture | undefined;
  /** The mark of each bar of the picture, by the index of the bar. */
  let marks = new Map<number, SVGGElement>();
  /** The space for the texts of the axes of the sizes. The view measures the texts after it draws them. */
  let left = LANES_INSET.left;
  let chosen: number | undefined;

  /** The sign of a bar or of a ghost. The series 0 is the sign of a part of each group. */
  const barSign = (name: "bar" | "ghost", series: number): SVGSVGElement => sign(shape("rect", `visuals-lanes-${name}`, { x: 1, y: 1, width: 14, height: 8, rx: 2, "data-series": series }));

  const element = make("div", "visuals-chart visuals-lanes");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-lanes-plot");
  const range = make("input", "visuals-lanes-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-lanes-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-lanes-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-lanes-summary");
  const readout = make("p", "visuals-lanes-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, summary, readout);

  /** The state of the data: lanes with a fault and a chart with no lane have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : lanes.lanes.length === 0 ? "empty" : "ready");
  /** This function records each render with a span and the metrics of the render. The marks are the bars that the chart draws. */
  const render = renderTelemetry("lanes", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: bars.length });

  /**
   * This function shows the parts of the chart that do not change with its size.
   * They are the name, the legend, the slider, the message and the text of the chart.
   */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    const groups = lanes.groups ?? [];
    bars = ready ? lanes.lanes.flatMap((lane) => lane.bars) : [];
    texts = ready ? lanesBars(lanes, look.format, words) : [];
    const entry = (part: SVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    set(element, "data-state", now);
    set(element, "data-lanes", String(lanes.lanes.length));
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    legend.replaceChildren(
      ...(groups.length > 1 ? groups.map((name, at) => entry(barSign("bar", at + 1), name)) : []),
      // A bar that did not end has a ghost. In a chart with groups, the sign of a ghost has the color of no group.
      ...(bars.some((bar) => (laneBarState(bar, lanes.now) ?? "done") !== "done") ? [entry(barSign("ghost", groups.length > 1 ? 0 : 1), words.planned)] : []),
      ...(ready && lanes.lanes.some((lane) => lane.capacity !== undefined) ? [entry(sign(shape("path", "visuals-lanes-capacity", { d: KEY_LINE })), words.capacity)] : []),
      ...(ready && lanes.lanes.some((lane) => laneOver(lane).length > 0) ? [entry(sign(shape("path", "visuals-lanes-over", { d: hatch(KEY) })), words.over)] : []),
    );
    range.max = String(Math.max(0, bars.length - 1));
    range.disabled = bars.length === 0;
    if (!(Number(range.value) < bars.length)) range.value = "0";
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = ready ? lanesText(lanes, look.format, words) : "";
    // A draw with the same faults as the draw before it gives no record.
    void log(look.label ?? "", faults);
  }

  /** This function puts the parts of a picture in the page, and gives the texts that the view measures. */
  function paint(next: LanesPicture): Drawn {
    const heads = lanesHeads(lanes, look.format, words);
    const last = next.lanes[next.lanes.length - 1]?.plot ?? { x: 0, y: 0, w: 0, h: 0 };
    const below = { y: fmt(last.y + last.h + TICK_GAP), dy: "0.8em" };
    const values: SVGTextElement[] = [];
    const back: SVGElement[] = [];
    let grid = "";
    let zero = "";
    let over = "";
    let capacity = "";
    let line = "";
    next.lanes.forEach((lane, at) => {
      const box = lane.plot;
      const across = (y: number): string => `M${fmt(box.x)} ${fmt(y)}H${fmt(box.x + box.w)}`;
      for (const tick of lane.yTicks) {
        grid += across(tick.at);
        values.push(text(tick.text, { x: fmt(box.x - TICK_GAP), y: fmt(tick.at), dy: "0.32em", "text-anchor": "end" }));
      }
      zero += across(box.y + box.h);
      for (const part of lane.over) over += hatch(part);
      if (lane.capacity !== undefined) capacity += across(lane.capacity);
      if (next.now !== undefined) {
        // The time after the present has a different surface.
        back.push(shape("rect", "visuals-lanes-future", { x: fmt(next.now.at), y: fmt(box.y), width: fmt(box.x + box.w - next.now.at), height: fmt(box.h) }));
        line += `M${fmt(next.now.at)} ${fmt(box.y)}V${fmt(box.y + box.h)}`;
      }
      const head = shape("text", "visuals-lanes-head", { x: 0, y: fmt(box.y - HEAD_GAP) });
      head.textContent = heads[at] ?? "";
      back.push(head);
    });

    marks = new Map();
    for (const bar of next.bars) {
      const from = bar.box.x + BAR_GAP / 2;
      const to = Math.max(from + 1, bar.box.x + bar.box.w - BAR_GAP / 2);
      // A thin bar has its floor width after its end. So a bar that ended, or a bar with no state, is solid to `to` and has no ghost.
      const split = bar.state === "done" || bar.state === undefined ? to : Math.max(from, Math.min(to, bar.ghost));
      const part = (name: string, start: number, end: number): readonly SVGElement[] =>
        end - start < 0.5 ? [] : [shape("rect", `visuals-lanes-${name}`, { x: fmt(start), y: fmt(bar.box.y + BAR_GAP / 2), width: fmt(end - start), height: fmt(Math.max(1, bar.box.h - BAR_GAP)), rx: 2, "data-series": bar.group + 1 })];
      const mark = shape("g", "visuals-lanes-mark");
      mark.append(...part("bar", from, split), ...part("ghost", split, to));
      marks.set(bar.index, mark);
    }

    const steps = next.xTicks.map((tick) => text(tick.text, { ...below, x: fmt(tick.at), "text-anchor": tick.align }));
    const now = next.now === undefined ? undefined : text(words.now, { ...below, x: fmt(next.now.at), "text-anchor": next.now.align });
    now?.classList.add("visuals-lanes-at");
    svg.replaceChildren(
      ...back,
      shape("path", "visuals-chart-grid", { d: grid }),
      ...values,
      ...steps,
      shape("path", "visuals-lanes-over", { d: over }),
      ...marks.values(),
      shape("path", "visuals-chart-zero", { d: zero }),
      // The line of the capacity is on top of the bars, so a person sees the bars that go above it.
      shape("path", "visuals-lanes-capacity", { d: capacity }),
      shape("path", "visuals-lanes-now", { d: line }),
      ...(now === undefined ? [] : [now]),
    );
    return { values, steps, now };
  }

  /** This function draws the picture for the size of the plot. A plot with no size has no picture. */
  function draw(): void {
    const size = { width: plot.clientWidth, height: plot.clientHeight };
    if (state() !== "ready" || size.width <= 0 || size.height <= 0) {
      picture = undefined;
      marks = new Map();
      svg.replaceChildren();
      show();
      return;
    }
    const drawn = (): LanesPicture => lanesPicture(lanes, size, { inset: { left }, format: look.format });
    picture = drawn();
    let made = paint(picture);
    // The texts of the axes of the sizes get the space that they need. A picture that is not in view has no measure.
    const need = leftFor(made.values, left);
    if (need !== left) {
      left = need;
      picture = drawn();
      made = paint(picture);
    }
    thinTexts(made.steps);
    // The text at the line of the present stays. A text of the axis that touches it goes.
    const now = made.now === undefined ? undefined : textBox(made.now);
    if (now !== undefined && now.width > 0) {
      for (const step of made.steps) {
        const box = step.isConnected ? textBox(step) : undefined;
        if (box !== undefined && box.x < now.x + now.width + TEXT_GAP && box.x + box.width > now.x - TEXT_GAP) step.remove();
      }
    }
    show();
  }

  /** This function shows the chosen bar: its mark in the picture, the readout, and the text of the slider. */
  function show(): void {
    const here = texts[Number(range.value)];
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : laneBarText(here, words));
    for (const [index, mark] of marks) mark.toggleAttribute("data-on", index === chosen);
    const bar = chosen === undefined ? undefined : bars[chosen];
    const told = chosen === undefined ? undefined : texts[chosen];
    if (bar === undefined || told === undefined) {
      readout.replaceChildren();
      return;
    }
    const name = make("span", "visuals-lanes-name");
    name.append(barSign(bar.planned === true ? "ghost" : "bar", (bar.group ?? 0) + 1), words.item(told.name, told.size));
    // A chart with one lane does not tell the lane of a bar.
    const facts = [words.span(told.start, told.end), told.state, told.group, lanes.lanes.length > 1 ? told.lane : undefined].flatMap((value) => {
      if (value === undefined) return [];
      const fact = make("span", "visuals-lanes-fact");
      fact.textContent = value;
      return [fact];
    });
    readout.replaceChildren(name, ...facts);
  }

  /** This function sets the chosen bar. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < bars.length ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onBar?.(next);
  }

  const unchoose = followChoice(
    plot,
    range,
    (event) => {
      const box = svg.getBoundingClientRect();
      const under = picture === undefined ? undefined : lanesBarAt(picture, { x: event.clientX - box.left, y: event.clientY - box.top });
      // The bar of a slider with the focus stays when the pointer is on no bar.
      return under ?? (hasFocus(range) ? chosen : undefined);
    },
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
      render("data", () => {
        drawFrame();
        if (chosen !== undefined && chosen >= bars.length) chosen = undefined;
        draw();
        return facts();
      });
    },
    bar: () => chosen,
    setBar(index): void {
      choose(index, false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unchoose();
      element.remove();
    },
  };
}

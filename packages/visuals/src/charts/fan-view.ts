import type { Point } from "@mark1russell7/layout-contract";
import type { AxisRule } from "./axis.ts";
import { KEY_LINE, TICK_GAP, chartElements, followChoice, followSize, leftFor, setAttribute as set, thinTexts } from "./dom.ts";
import { FAN_INSET, FAN_WORDS, checkFan, fanFormat, fanLinePicture, fanNames, fanPicture, fanPlace, fanReadout, fanStepAt, fanText, type Fan, type FanFault, type FanFormat, type FanPicture, type FanWords } from "./fan-model.ts";
import { pixel as fmt } from "./frame.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/**
 * The parts of the look of a fan that change with its data.
 * The rules of the axis of the values are `floor` and `whole`: a count has the floor 0 and whole ticks.
 */
export interface FanLook extends AxisRule {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the numbers: the ticks, the readout and the text for a screen reader. */
  readonly format?: FanFormat | undefined;
  /** With `true`, the axis of the values has the value 0. The default is `false`. */
  readonly zero?: boolean | undefined;
}

/** The options of the view of a fan. */
export interface FanOptions extends FanLook {
  /** The name of the chart for a person who does not see it, for example "The length of the queue in the next 30 minutes". */
  readonly label: string;
  /** The first data of the chart. */
  readonly fan: Fan;
  /** The words of the chart. The default is `FAN_WORDS`. */
  readonly words?: Partial<FanWords> | undefined;
  /**
   * This function starts after a person chooses a step with a pointer or a key, or leaves the chart.
   * A page gives the index to `setStep` of a second chart. Then the two charts show one step.
   */
  readonly onStep?: ((index: number | undefined) => void) | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
}

/** The view of a fan in a page. It has a legend, the picture with a line at the chosen step, and a readout of that step. */
export interface FanView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  fan(): Fan;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault. */
  faults(): readonly FanFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setFan(fan: Fan, look?: FanLook): void;
  /**
   * This function sets the points of one line of the chart: `line` is its index in `lines` of the fan.
   * Use it for a line that grows while a person looks at the chart. The result is the result of `setFan` with these points.
   * The view draws only the lines again when the two axes stay. An index with no line changes nothing.
   */
  setLine(line: number, points: readonly Point[]): void;
  /** This function gives the index of the chosen step, or `undefined` when the chart shows no step. */
  step(): number | undefined;
  /** This function sets the chosen step from the page. It does not start `onStep`. */
  setStep(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The radius of the dot of a line at the chosen step, in CSS pixels. */
const DOT = 4;

/**
 * This function makes the view of a fan in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The picture has the width of its container, and it draws again when the width changes. The texts keep their size.
 * A pointer chooses the nearest step, and the readout shows the values at that step.
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the steps.
 * The view writes no inline style and no inline script.
 */
export function createFan(container: HTMLElement, options: FanOptions): FanView {
  const page = container.ownerDocument;
  const { make, shape, text, sign } = chartElements(page);
  const words: FanWords = { ...FAN_WORDS, ...options.words };
  const log = omissionLog("fan", options.logger, CHART_FAULT_MESSAGE);
  let fan = options.fan;
  // The options have each part of the first look.
  let look: FanLook = options;
  let faults = checkFan(fan);
  let format = fanFormat(fan, look.format);
  let picture: FanPicture | undefined;
  /** The space for the texts of the axis of the values. The view measures the texts after it draws them. */
  let left = FAN_INSET.left;
  let chosen: number | undefined;

  const middleSign = (): SVGSVGElement => sign(shape("path", "visuals-fan-middle", { d: KEY_LINE }));
  // The bands are on top of each other in the picture, so a narrow band has the color of each band around it too.
  const bandSign = (band: number, count: number): SVGSVGElement => sign(...Array.from({ length: count - band }, () => shape("rect", "visuals-fan-band", { x: 0, y: 1, width: 16, height: 8, rx: 2 })));
  const lineSign = (line: number): SVGSVGElement => sign(shape("path", "visuals-fan-line", { d: KEY_LINE, "data-series": line + 2 }));

  const element = make("div", "visuals-chart visuals-fan");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-fan-plot");
  const range = make("input", "visuals-fan-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-fan-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-fan-message");
  plot.append(range, svg, message);
  const readout = make("p", "visuals-fan-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, readout);

  /** The state of the data: a fan with a fault and a fan with no step have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : fan.steps.length === 0 ? "empty" : "ready");

  /** This function shows the parts of the chart that do not change with its size: the name, the legend, the slider and the message. */
  function drawFrame(): void {
    const now = state();
    const names = fanNames(fan, words);
    const entry = (part: SVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    legend.replaceChildren(...(now === "ready" ? [entry(middleSign(), names.middle), ...names.bands.map((name, at) => entry(bandSign(at, names.bands.length), name)), ...names.lines.map((name, at) => entry(lineSign(at), name))] : []));
    range.max = String(Math.max(0, fan.steps.length - 1));
    range.disabled = now !== "ready";
    if (!(Number(range.value) < fan.steps.length)) range.value = "0";
    message.hidden = now === "ready";
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    // A draw with the same faults as the draw before it gives no record.
    void log(look.label ?? "", faults);
  }

  /** The line and the dots of the chosen step. The style sheet shows them only with the attribute `data-on`. */
  const cross = shape("g", "visuals-fan-cross");

  /** This function puts the parts of a picture in the page, and gives the texts of the two axes. */
  function paint(next: FanPicture): { readonly values: readonly SVGTextElement[]; readonly steps: readonly SVGTextElement[] } {
    const box = next.plot;
    const right = fmt(box.x + box.w);
    const values = next.yTicks.map((tick) => text(tick.text, { x: fmt(box.x - TICK_GAP), y: fmt(tick.at), dy: "0.32em", "text-anchor": "end" }));
    const steps = next.xTicks.map((tick) => text(tick.text, { x: fmt(tick.at), y: fmt(box.y + box.h + TICK_GAP), dy: "0.8em", "text-anchor": tick.align }));
    svg.replaceChildren(
      shape("path", "visuals-chart-grid", { d: next.yTicks.map((tick) => `M${fmt(box.x)} ${fmt(tick.at)}H${right}`).join("") }),
      ...(next.zero === undefined ? [] : [shape("path", "visuals-chart-zero", { d: `M${fmt(box.x)} ${fmt(next.zero)}H${right}` })]),
      ...values,
      ...steps,
      // The widest band is first, so each narrower band is on top of it.
      ...next.bands.map((d, band) => shape("path", "visuals-fan-band", { d, "data-band": band })).reverse(),
      shape("path", "visuals-fan-middle", { d: next.middle }),
      // A line has the color of the surface around it. Thus a person sees the line on the bands.
      ...next.lines.flatMap((d, line) => [shape("path", "visuals-fan-halo", { d }), shape("path", "visuals-fan-line", { d, "data-series": line + 2 })]),
      cross,
    );
    return { values, steps };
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
    const drawn = (): FanPicture => fanPicture(fan, size, { ...look, inset: { left } });
    picture = drawn();
    let texts = paint(picture);
    // The texts of the axis of the values get the space that they need. A picture that is not in view has no measure.
    const need = leftFor(texts.values, left);
    if (need !== left) {
      left = need;
      picture = drawn();
      texts = paint(picture);
    }
    thinTexts(texts.steps);
    show();
  }

  /** This function shows the chosen step: the line and the dots in the picture, the readout, and the text of the slider. */
  function show(): void {
    const ready = state() === "ready";
    const here = ready ? fanReadout(fan, Number(range.value)) : undefined;
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : fanText(fan, here, format, words));
    const values = ready && chosen !== undefined ? fanReadout(fan, chosen) : undefined;
    if (values === undefined) {
      cross.removeAttribute("data-on");
      cross.replaceChildren();
      readout.replaceChildren();
      return;
    }
    const names = fanNames(fan, words);
    const item = (part: SVGElement, name: string, value: string): HTMLSpanElement => {
      const number = make("span", "visuals-fan-value");
      number.textContent = value;
      const span = make("span", "visuals-fan-item");
      span.append(part, `${name} `, number);
      return span;
    };
    const at = make("span", "visuals-fan-at");
    at.textContent = format.x(values.x);
    readout.replaceChildren(
      at,
      item(middleSign(), names.middle, format.y(values.middle)),
      ...values.bands.map((band, index) => item(bandSign(index, values.bands.length), names.bands[index] ?? "", words.span(format.y(band.from), format.y(band.to)))),
      ...values.lines.flatMap((value, line) => (value === undefined ? [] : [item(lineSign(line), names.lines[line] ?? "", format.y(value))])),
    );
    const drawn = picture;
    if (drawn === undefined) return;
    const box = drawn.plot;
    const dot = (value: number, series: number): SVGCircleElement => {
      const place = fanPlace(drawn, { x: values.x, y: value });
      return shape("circle", "visuals-fan-dot", { cx: fmt(place.x), cy: fmt(place.y), r: DOT, "data-series": series });
    };
    cross.replaceChildren(
      shape("path", "visuals-fan-rule", { d: `M${fmt(drawn.steps[values.index] ?? box.x)} ${fmt(box.y)}V${fmt(box.y + box.h)}` }),
      dot(values.middle, 1),
      ...values.lines.flatMap((value, line) => (value === undefined ? [] : [dot(value, line + 2)])),
    );
    cross.setAttribute("data-on", "");
  }

  /** This function sets the chosen step. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < fan.steps.length && state() === "ready" ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onStep?.(next);
  }

  const unchoose = followChoice(
    plot,
    range,
    (event) => (picture === undefined ? undefined : fanStepAt(picture, event.clientX - svg.getBoundingClientRect().left)),
    () => chosen,
    (index) => {
      choose(index, true);
    },
  );

  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("fan", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: fan.steps.length });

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

  // This function sets new data. With `lines`, only the lines of the data changed.
  function update(next: Fan, nextLook: FanLook | undefined, lines: boolean): void {
    render("data", () => {
      apply(next, nextLook, lines);
      return facts();
    });
  }

  function apply(next: Fan, nextLook: FanLook | undefined, lines: boolean): void {
    fan = next;
    if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
    faults = checkFan(fan);
    format = fanFormat(fan, look.format);
    if (chosen !== undefined && (chosen >= fan.steps.length || faults.length > 0)) chosen = undefined;
    // The picture keeps its other parts when the two axes stay. Then the legend, the ticks and the bands are the same elements.
    const drawn = lines && picture !== undefined && faults.length === 0 ? fanLinePicture(picture, fan, look) : undefined;
    if (drawn === undefined) {
      drawFrame();
      draw();
      return;
    }
    picture = drawn;
    svg.querySelectorAll(".visuals-fan-halo,.visuals-fan-line").forEach((path, index) => {
      // Each line has two paths: its halo, then the line.
      set(path, "d", drawn.lines[index >> 1] ?? "");
    });
    show();
  }

  return {
    element,
    fan: () => fan,
    faults: () => faults,
    setFan(next, nextLook): void {
      update(next, nextLook, false);
    },
    setLine(at, points): void {
      const lines = fan.lines ?? [];
      if (lines[at] !== undefined) update({ ...fan, lines: lines.map((line, index) => (index === at ? { ...line, points } : line)) }, undefined, true);
    },
    step: () => chosen,
    setStep(index): void {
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

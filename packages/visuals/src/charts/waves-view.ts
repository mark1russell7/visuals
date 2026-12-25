import { chartElements, followChoice, followSize, setAttribute as set } from "./dom.ts";
import { pixel, type ChartSize } from "./frame.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";
import { WAVE_DOT, waveShapes } from "./waves-draw.ts";
import {
  WAVES_WORDS,
  checkWaves,
  waveAt,
  waveLevel,
  wavePicture,
  waveValueText,
  wavesOrder,
  wavesSpan,
  wavesText,
  wavesTimeText,
  wavesTimes,
  type WaveFormat,
  type WaveLevel,
  type WavePicture,
  type WaveSpan,
  type Waves,
  type WavesFault,
  type WavesWords,
} from "./waves-model.ts";

/** The parts of the look of the waves that change with the data. */
export interface WavesLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the values. The default is `waveValueText`. */
  readonly format?: WaveFormat | undefined;
  /** With `true`, the cards have the worst signal first. The default keeps the order of the data, so a card does not move when its level changes. */
  readonly worstFirst?: boolean | undefined;
}

/** The options of the view of the waves. */
export interface WavesOptions extends WavesLook {
  /** The name of the chart for a person who does not see it, for example "The state of each machine". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: Waves;
  /** The words of the chart. The default is `WAVES_WORDS`. */
  readonly words?: Partial<WavesWords> | undefined;
  /** This function starts after a person chooses a time with a pointer or a key, or leaves the chart. */
  readonly onTime?: ((time: number | undefined) => void) | undefined;
  /** The logger of the page. It gets a warning for data with a fault. */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of the waves in a page. It has a legend, a grid of cards with one shared time, and a readout of the chosen time. */
export interface WavesView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): Waves;
  /** This function gives the faults of the data. The chart shows no wave of data with a fault. */
  faults(): readonly WavesFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setData(data: Waves, look?: WavesLook): void;
  /** This function gives the chosen time, or `undefined` when each card shows its last value. */
  time(): number | undefined;
  /** This function sets the chosen time from the page, so two charts share one time. The chart shows the nearest time of its data. It does not start `onTime`. */
  setTime(time: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The parts of one card in the page. */
interface CardParts {
  /** The index of the signal of the card. */
  readonly signal: number;
  readonly card: HTMLElement;
  readonly value: HTMLElement;
  readonly state: HTMLElement;
  /** The box that has the width of the picture. */
  readonly strip: HTMLElement;
  readonly svg: SVGSVGElement;
  /** The line of the chosen time, and the dot of the wave at that time. */
  readonly line: SVGPathElement;
  readonly dot: SVGCircleElement;
  picture: WavePicture | undefined;
}

/** The height of the picture of a wave in a card, in CSS pixels. */
const WAVE_HEIGHT = 44;

/** The free space at each side of the picture of a wave in a card, in CSS pixels. The dot of the last value stays in the picture. */
const WAVE_PAD = 4;

/** The signs of the levels, from the worst to the best. A shape tells each level too, so a person who sees no color can read the state. */
const SIGNS: Readonly<Record<WaveLevel, string>> = {
  over: "M8 0.5L13.5 9.5H2.5Z",
  near: "M8 0.5L13 5L8 9.5L3 5Z",
  ok: "M4 5a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
  unknown: "M3 5H13",
};

/** This function gives the index of the time that is nearest to a time. The list increases and is not empty. */
function nearestTime(times: readonly number[], time: number): number {
  let low = 0;
  let high = times.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle]! < time) low = middle + 1;
    else high = middle;
  }
  return low > 0 && time - times[low - 1]! < times[low]! - time ? low - 1 : low;
}

/**
 * This function makes the view of the waves in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each signal has a card with its name, its value and the sign and the name of its level. Below them is its wave with the bands of its limit.
 * The waves share one span of time, so the same place in two cards is the same time.
 *
 * A pointer chooses the nearest time in all the cards together. Each card then shows the value and the level that the signal had at that time.
 * A signal with no point near that time has no reading there. The key `Escape` goes back to the last values.
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the times.
 * The view writes no inline style and no inline script.
 */
export function createWaves(container: HTMLElement, options: WavesOptions): WavesView {
  const { make, shape, sign } = chartElements(container.ownerDocument);
  const words: WavesWords = { ...WAVES_WORDS, ...options.words, level: { ...WAVES_WORDS.level, ...options.words?.level } };
  const logFaults = omissionLog("waves", options.logger, CHART_FAULT_MESSAGE);
  let data = options.data;
  let look: WavesLook = { label: options.label, format: options.format, worstFirst: options.worstFirst };
  let faults = checkWaves(data);
  let parts: CardParts[] = [];
  let times: readonly number[] = [];
  let span: WaveSpan = { from: 0, to: 0 };
  let timeText: (time: number) => string = String;
  /** The size of the plot after the last picture. The plot gets a new picture when its size changes. */
  let drawn: ChartSize | undefined;
  /** The index of the chosen time in `times`. */
  let chosen: number | undefined;

  const element = make("div", "visuals-chart visuals-waves");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-waves-plot");
  const range = make("input", "visuals-waves-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const grid = make("div", "visuals-waves-grid");
  const message = make("p", "visuals-waves-message");
  plot.append(range, grid, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-waves-summary");
  const readout = make("p", "visuals-waves-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, summary, readout);

  const format = (): WaveFormat => look.format ?? waveValueText;
  /** The state of the data: data with a fault and data with no signal have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : data.signals.length === 0 ? "empty" : "ready");
  const levelSign = (level: WaveLevel): SVGSVGElement => sign(shape("path", "visuals-waves-sign", { d: SIGNS[level], "data-level": level }));

  /** This function makes the card of a signal, with no value and no picture. */
  function makeCard(signal: number): CardParts {
    const card = make("div", "visuals-waves-card");
    // The text of the chart has each value. A screen reader does not read the cards again.
    card.setAttribute("aria-hidden", "true");
    const head = make("p", "visuals-waves-head");
    const name = make("span", "visuals-waves-name");
    name.textContent = data.signals[signal]!.name;
    const value = make("span", "visuals-waves-value");
    head.append(name, value);
    const strip = make("div", "visuals-waves-strip");
    const svg = shape("svg", "visuals-wave", { "aria-hidden": "true", focusable: "false" });
    strip.append(svg);
    const told = make("p", "visuals-waves-state");
    card.append(head, strip, told);
    return { signal, card, value, state: told, strip, svg, line: shape("path", "visuals-waves-cursor"), dot: shape("circle", "visuals-waves-now", { r: WAVE_DOT + 1 }), picture: undefined };
  }

  /** This function shows the parts of the chart that do not change with its size. They are the name, the legend, the slider, the message, the cards and the text. */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    times = ready ? wavesTimes(data) : [];
    span = ready ? wavesSpan(data) : { from: 0, to: 0 };
    timeText = ready ? wavesTimeText(data) : String;
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    const order = !ready ? [] : look.worstFirst === true ? wavesOrder(data.signals) : data.signals.map((_signal, index) => index);
    const limits = ready && data.signals.some((signal) => signal.limit !== undefined);
    legend.replaceChildren(
      ...(limits ? (["over", "near", "ok"] as const) : []).map((level) => {
        const item = make("li", "visuals-chart-entry");
        item.append(levelSign(level), words.level[level]);
        return item;
      }),
    );
    parts = order.map(makeCard);
    grid.replaceChildren(...parts.map((part) => part.card));
    grid.hidden = !ready;
    range.max = String(Math.max(0, times.length - 1));
    range.disabled = times.length === 0;
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = ready ? wavesText(data, format(), words) : "";
    void logFaults(look.label ?? "", faults);
  }

  /** This function draws the wave of each card for the width of its box. A card with no width has no picture. */
  function draw(): void {
    // The function reads each width before it writes, so the page computes its layout one time.
    const widths = parts.map((part) => part.strip.clientWidth);
    parts.forEach((part, at) => {
      const width = widths[at] ?? 0;
      set(part.svg, "width", String(width));
      set(part.svg, "height", String(WAVE_HEIGHT));
      set(part.svg, "viewBox", `0 0 ${String(width)} ${String(WAVE_HEIGHT)}`);
      if (width <= 0) {
        part.picture = undefined;
        part.svg.replaceChildren();
        return;
      }
      const box = { width, height: WAVE_HEIGHT, pad: WAVE_PAD };
      part.picture = wavePicture(data.signals[part.signal]!, box, span);
      part.svg.replaceChildren(...waveShapes(shape, part.picture, box), part.line, part.dot);
    });
    drawn = { width: plot.clientWidth, height: plot.clientHeight };
    show();
  }

  /** This function shows the values at the chosen time, or the last values with no chosen time. */
  function show(): void {
    const time = chosen === undefined ? undefined : times[chosen];
    const told: string[] = [];
    for (const part of parts) {
      const signal = data.signals[part.signal]!;
      const at = time === undefined ? signal.points.length - 1 : waveAt(signal.points, time);
      const point = at === undefined ? undefined : signal.points[at];
      const level = waveLevel(point?.value, signal.limit);
      const value = point === undefined ? words.level.unknown : format()(point.value, signal);
      const name = level === "ok" && signal.limit === undefined ? words.free : words.level[level];
      part.value.textContent = point === undefined ? "" : value;
      set(part.card, "data-level", level);
      set(part.svg, "data-level", level);
      part.state.replaceChildren(levelSign(level), name);
      told.push(words.item(signal.name, value));
      const place = time === undefined || at === undefined ? undefined : part.picture?.dots[at];
      part.dot.toggleAttribute("data-on", place !== undefined);
      if (place !== undefined) {
        set(part.dot, "cx", pixel(place.x));
        set(part.dot, "cy", pixel(place.y));
      }
      const line = time === undefined || part.picture === undefined ? undefined : placeOf(time, part.strip.clientWidth);
      part.line.toggleAttribute("data-on", line !== undefined);
      if (line !== undefined) set(part.line, "d", `M${pixel(line)} 0V${String(WAVE_HEIGHT)}`);
    }
    const here = times[Number(range.value)];
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : time === undefined ? timeText(here) : [timeText(time), ...told].join(". "));
    if (time === undefined) readout.replaceChildren();
    else {
      const when = make("span", "visuals-waves-chosen");
      when.textContent = timeText(time);
      readout.replaceChildren(when);
    }
  }

  /** This function gives the place of a time in a card, in CSS pixels from the left. */
  function placeOf(time: number, width: number): number {
    const free = Math.max(width - 2 * WAVE_PAD, 0);
    return WAVE_PAD + (span.to > span.from ? (time - span.from) / (span.to - span.from) : 1) * free;
  }

  /** This function gives the index of the time below a pointer. In the space between two cards, the chosen time stays. */
  function under(event: MouseEvent): number | undefined {
    for (const part of parts) {
      const box = part.card.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX >= box.right || event.clientY < box.top || event.clientY >= box.bottom) continue;
      const strip = part.strip.getBoundingClientRect();
      const free = strip.right - strip.left - 2 * WAVE_PAD;
      if (times.length === 0 || !(free > 0)) return undefined;
      const share = Math.min(Math.max((event.clientX - strip.left - WAVE_PAD) / free, 0), 1);
      return nearestTime(times, span.from + share * (span.to - span.from));
    }
    return chosen;
  }

  /** This function sets the chosen time. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < times.length ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    // With no chosen time, the slider goes back to the last value, as the cards.
    range.value = String(next ?? Math.max(0, times.length - 1));
    show();
    if (tell) options.onTime?.(next === undefined ? undefined : times[next]);
  }

  const unchoose = followChoice(
    plot,
    range,
    under,
    () => chosen,
    (index) => {
      choose(index, true);
    },
  );

  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("waves", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.signals.length });

  container.append(element);
  render("create", () => {
    drawFrame();
    range.value = range.max;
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
      const time = chosen === undefined ? undefined : times[chosen];
      data = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      render("data", () => {
        faults = checkWaves(data);
        drawFrame();
        // New values of a live signal move the index of a time. The chart keeps the time that a person reads.
        chosen = time === undefined || times.length === 0 ? undefined : nearestTime(times, time);
        range.value = chosen === undefined ? range.max : String(chosen);
        draw();
        return facts();
      });
    },
    time: () => (chosen === undefined ? undefined : times[chosen]),
    setTime(time): void {
      choose(time === undefined || times.length === 0 ? undefined : nearestTime(times, time), false);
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

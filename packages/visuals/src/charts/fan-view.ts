import { FAN_INSET, FAN_WORDS, checkFan, fanFormat, fanNames, fanPicture, fanPlace, fanReadout, fanStepAt, fanText, type Fan, type FanFault, type FanFormat, type FanPicture, type FanWords } from "./fan.ts";

/** The parts of the look of a fan that change with its data. */
export interface FanLook {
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
  /** This function gives the index of the chosen step, or `undefined` when the chart shows no step. */
  step(): number | undefined;
  /** This function sets the chosen step from the page. It does not start `onStep`. */
  setStep(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

const SVG = "http://www.w3.org/2000/svg";

/** The box of the sign of a part in the legend and in the readout, and the line of a sign. */
const KEY_BOX = "0 0 16 10";
const KEY_LINE = "M1 5H15";

/** The radius of the dot of a line at the chosen step, in CSS pixels. */
const DOT = 4;

/** The space between the plot and a text of an axis, in CSS pixels. */
const TICK_GAP = 6;

/** The smallest space between two texts of the axis of the steps, in CSS pixels. */
const TEXT_GAP = 8;

/** This function gives the text of one number for an attribute, with one decimal. */
const fmt = (value: number): string => String(Math.round(value * 10) / 10);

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
  const view = page.defaultView;
  const words: FanWords = { ...FAN_WORDS, ...options.words };
  let fan = options.fan;
  let look: FanLook = { label: options.label, format: options.format, zero: options.zero };
  let faults = checkFan(fan);
  let format = fanFormat(fan, look.format);
  let picture: FanPicture | undefined;
  /** The space for the texts of the axis of the values. The view measures the texts after it draws them. */
  let left = FAN_INSET.left;
  let chosen: number | undefined;
  let disposed = false;

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string): HTMLElementTagNameMap[K] => {
    const element = page.createElement(tag);
    element.className = name;
    return element;
  };
  const shape = <K extends keyof SVGElementTagNameMap>(tag: K, name: string, attributes: Readonly<Record<string, string | number>> = {}): SVGElementTagNameMap[K] => {
    const element = page.createElementNS(SVG, tag);
    element.setAttribute("class", name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  };
  const text = (content: string, attributes: Readonly<Record<string, string | number>>): SVGTextElement => {
    const element = shape("text", "visuals-chart-tick", attributes);
    element.textContent = content;
    return element;
  };
  /** The sign of a part is a small picture with the classes of the part. Thus the sign has the look of the part in each theme. */
  const sign = (...parts: SVGElement[]): SVGSVGElement => {
    const element = shape("svg", "visuals-chart-key", { viewBox: KEY_BOX, "aria-hidden": "true", focusable: "false" });
    element.append(...parts);
    return element;
  };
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

  /** This function sets an attribute only when its value changes. */
  const set = (target: Element, name: string, value: string): void => {
    if (target.getAttribute(name) !== value) target.setAttribute(name, value);
  };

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

  /**
   * This function removes the texts of the axis of the steps that touch the text before them.
   * It keeps the first text and each text at an equal count after it, so the texts that stay have equal distances.
   */
  function thin(texts: readonly SVGTextElement[]): void {
    const boxes = texts.map((item) => (typeof item.getBBox === "function" ? item.getBBox() : undefined));
    const clear = (every: number): boolean => {
      let end = -Infinity;
      for (let at = 0; at < boxes.length; at += every) {
        const box = boxes[at];
        // A picture that is not in view has no measure.
        if (box === undefined || box.width === 0) return true;
        if (box.x < end + TEXT_GAP) return false;
        end = box.x + box.width;
      }
      return true;
    };
    let every = 1;
    while (every < texts.length && !clear(every)) every += 1;
    texts.forEach((item, at) => {
      if (at % every !== 0) item.remove();
    });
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
    const drawn = (): FanPicture => fanPicture(fan, size, { inset: { left }, format: look.format, zero: look.zero });
    picture = drawn();
    let texts = paint(picture);
    // The texts of the axis of the values get the space that they need. A picture that is not in view has no measure.
    const widest = Math.max(0, ...texts.values.map((value) => (typeof value.getBBox === "function" ? value.getBBox().width : 0)));
    const need = Math.ceil(widest) + TICK_GAP + 2;
    if (widest > 0 && need !== left) {
      left = need;
      picture = drawn();
      texts = paint(picture);
    }
    thin(texts.steps);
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

  const stepUnder = (event: PointerEvent): number | undefined => (picture === undefined ? undefined : fanStepAt(picture, event.clientX - svg.getBoundingClientRect().left));
  const onMove = (event: PointerEvent): void => {
    choose(stepUnder(event), true);
  };
  const onDown = (event: PointerEvent): void => {
    choose(stepUnder(event), true);
    // The arrow keys then continue from the step of the pointer.
    if (!range.disabled) range.focus({ preventScroll: true });
  };
  const onLeave = (event: PointerEvent): void => {
    // A touch has no pointer that stays, so its step stays. The step of a slider with the focus stays too.
    if (event.pointerType === "mouse" && page.activeElement !== range) choose(undefined, true);
  };
  const onInput = (): void => {
    choose(Number(range.value), true);
  };
  const onFocus = (): void => {
    if (chosen === undefined) choose(Number(range.value), true);
  };
  const onBlur = (): void => {
    choose(undefined, true);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") choose(undefined, true);
  };
  plot.addEventListener("pointermove", onMove);
  plot.addEventListener("pointerdown", onDown);
  plot.addEventListener("pointerleave", onLeave);
  range.addEventListener("input", onInput);
  range.addEventListener("focus", onFocus);
  range.addEventListener("blur", onBlur);
  range.addEventListener("keydown", onKey);

  range.value = "0";
  container.append(element);
  drawFrame();
  draw();

  // The picture has the width of its container. A new width gives new ticks, and the texts keep their size.
  const observer =
    typeof view?.ResizeObserver === "function"
      ? new view.ResizeObserver(() => {
          if (!disposed && (plot.clientWidth !== picture?.size.width || plot.clientHeight !== picture?.size.height)) draw();
        })
      : undefined;
  observer?.observe(plot);
  // A font that loads later changes the widths of the texts of the axis.
  void page.fonts?.ready.then(() => {
    if (!disposed) draw();
  });

  return {
    element,
    fan: () => fan,
    faults: () => faults,
    setFan(next, nextLook): void {
      fan = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      faults = checkFan(fan);
      format = fanFormat(fan, look.format);
      if (chosen !== undefined && (chosen >= fan.steps.length || faults.length > 0)) chosen = undefined;
      drawFrame();
      draw();
    },
    step: () => chosen,
    setStep(index): void {
      choose(index, false);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      plot.removeEventListener("pointermove", onMove);
      plot.removeEventListener("pointerdown", onDown);
      plot.removeEventListener("pointerleave", onLeave);
      range.removeEventListener("input", onInput);
      range.removeEventListener("focus", onFocus);
      range.removeEventListener("blur", onBlur);
      range.removeEventListener("keydown", onKey);
      element.remove();
    },
  };
}

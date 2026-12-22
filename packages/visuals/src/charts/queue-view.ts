import { chartElements, followChoice, followSize, hasFocus, setAttribute as set, textBox } from "./dom.ts";
import { pixel as fmt } from "./frame.ts";
import { QUEUE_MEASURES, QUEUE_WORDS, checkQueue, queueAges, queueFormat, queueItemAt, queueItemText, queueItems, queuePicture, queueText, type Queue, type QueueFault, type QueueFormat, type QueueItemTexts, type QueuePicture, type QueueWords } from "./queue-model.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** The parts of the look of a queue that change with the data. */
export interface QueueLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the numbers: the labels of the chips, the readout, the legend and the text for a screen reader. */
  readonly format?: QueueFormat | undefined;
}

/** The options of the view of a queue. */
export interface QueueOptions extends QueueLook {
  /** The name of the chart for a person who does not see it, for example "The jobs that wait for memory". */
  readonly label: string;
  /** The first data of the chart. */
  readonly queue: Queue;
  /** The words of the chart. The default is `QUEUE_WORDS`. */
  readonly words?: Partial<QueueWords> | undefined;
  /**
   * This function starts after a person chooses an item with a pointer or a key, or leaves the chart.
   * The index is the index of the item in the queue. A page shows the details of that item.
   */
  readonly onItem?: ((index: number | undefined) => void) | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
}

/** The view of a queue in a page. It has a legend, the picture of the chips, and a readout of the chosen item. */
export interface QueueView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  queue(): Queue;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault. */
  faults(): readonly QueueFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setQueue(queue: Queue, look?: QueueLook): void;
  /** This function gives the index of the chosen item, or `undefined` when the chart shows no item. */
  item(): number | undefined;
  /** This function sets the chosen item from the page. It does not start `onItem`. */
  setItem(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The space at each side of the label of a chip, in CSS pixels. A label that does not fit in its chip goes. */
const LABEL_PAD = 3;

/**
 * This function makes the view of a queue in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each item is a chip, in the order of service from the head of the queue. The area of a chip grows with the size of its item.
 * Below each chip, an aging bar fills with the wait of its item. An aged item has a full bar of the color of an alert.
 * A queue with levels has a head at the start of each run of a level. The items that have no space are one text at the end.
 * A pointer chooses the chip below it, and the readout shows that item.
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the items.
 * The view writes no inline style and no inline script.
 */
export function createQueue(container: HTMLElement, options: QueueOptions): QueueView {
  const page = container.ownerDocument;
  const { make, shape, sign } = chartElements(page);
  const words: QueueWords = { ...QUEUE_WORDS, ...options.words };
  const log = omissionLog("queue", options.logger, CHART_FAULT_MESSAGE);
  let queue = options.queue;
  let look: QueueLook = { label: options.label, format: options.format };
  let faults = checkQueue(queue);
  /** The texts of the items, in the sequence of their indexes. Data with a fault has no item. */
  let texts: readonly QueueItemTexts[] = [];
  let picture: QueuePicture | undefined;
  /** The mark of each chip of the picture, by the index of its item. */
  let marks = new Map<number, SVGGElement>();
  let chosen: number | undefined;

  /** The sign of a chip of a group. */
  const chipSign = (series: number): SVGSVGElement => sign(shape("rect", "visuals-queue-chip", { x: 1, y: 1, width: 14, height: 8, rx: 2, "data-series": series }));
  /** The sign of an aging bar: a track with a full part. */
  const barSign = (aged: boolean): SVGSVGElement => {
    const age = shape("rect", "visuals-queue-age", { x: 1, y: 3.5, width: aged ? 14 : 9, height: 3 });
    age.toggleAttribute("data-aged", aged);
    return sign(shape("rect", "visuals-queue-track", { x: 1, y: 3.5, width: 14, height: 3 }), age);
  };

  const element = make("div", "visuals-chart visuals-queue");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-queue-plot");
  const range = make("input", "visuals-queue-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-queue-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-queue-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-queue-summary");
  const readout = make("p", "visuals-queue-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, summary, readout);

  /** The state of the data: a queue with a fault and a queue with no item have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : queue.items.length === 0 ? "empty" : "ready");

  /**
   * This function shows the parts of the chart that do not change with its size.
   * They are the name, the legend, the slider, the message and the text of the chart.
   */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    const groups = queue.groups ?? [];
    texts = ready ? queueItems(queue, look.format, words) : [];
    const entry = (part: SVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    const aging = queue.aging;
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    legend.replaceChildren(
      ...(ready && groups.length > 1 ? groups.map((name, at) => entry(chipSign(at + 1), name)) : []),
      ...(ready ? [entry(barSign(false), words.bar(aging === undefined ? undefined : queueFormat(queue, look.format).wait(aging)))] : []),
      ...(ready && queueAges(queue).some((age) => age.aged) ? [entry(barSign(true), words.aged)] : []),
    );
    range.max = String(Math.max(0, texts.length - 1));
    range.disabled = texts.length === 0;
    if (!(Number(range.value) < texts.length)) range.value = "0";
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = ready ? queueText(queue, look.format, words) : "";
    // A draw with the same faults as the draw before it gives no record.
    void log(look.label ?? "", faults);
  }

  /** This function puts the parts of a picture in the page, and gives the labels of the chips. */
  function paint(next: QueuePicture): readonly (readonly [SVGTextElement, number])[] {
    const { height, head } = QUEUE_MEASURES;
    const labels: (readonly [SVGTextElement, number])[] = [];
    marks = new Map();
    for (const chip of next.chips) {
      const mark = shape("g", "visuals-queue-mark");
      mark.toggleAttribute("data-aged", chip.aged);
      const box = (name: string, part: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, more: Readonly<Record<string, string | number>> = {}): SVGRectElement =>
        shape("rect", name, { x: fmt(part.x), y: fmt(part.y), width: fmt(part.w), height: fmt(part.h), ...more });
      mark.append(box("visuals-queue-chip", chip.box, { rx: 3, "data-series": chip.group + 1 }), box("visuals-queue-track", chip.track));
      if (chip.age.w >= 0.5) {
        const age = box("visuals-queue-age", chip.age);
        age.toggleAttribute("data-aged", chip.aged);
        mark.append(age);
      }
      const size = texts[chip.index]?.size;
      if (size !== undefined) {
        const label = shape("text", "visuals-queue-label", { x: fmt(chip.box.x + chip.box.w / 2), y: fmt(chip.box.y + height / 2), dy: "0.35em", "text-anchor": "middle" });
        label.textContent = size;
        mark.append(label);
        labels.push([label, chip.box.w]);
      }
      marks.set(chip.index, mark);
    }
    const heads = next.heads.map((part) => {
      const line = shape("text", "visuals-queue-head", { x: fmt(part.at.x), y: fmt(part.at.y + head / 2), dy: "0.35em" });
      line.textContent = words.level(queue.levels?.[part.level] ?? "", part.count);
      return line;
    });
    const more = next.more === undefined ? undefined : shape("text", "visuals-queue-more", { x: fmt(next.more.at.x), y: fmt(next.more.at.y + height / 2), dy: "0.35em" });
    if (more !== undefined) more.textContent = words.more(next.more?.count ?? 0);
    svg.replaceChildren(...heads, ...marks.values(), ...(more === undefined ? [] : [more]));
    return labels;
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
    picture = queuePicture(queue, size);
    // A label that is wider than its chip goes. A picture that is not in view has no measure, and its labels stay.
    for (const [label, width] of paint(picture)) {
      const box = textBox(label);
      if (box !== undefined && box.width > 0 && box.width + 2 * LABEL_PAD > width) label.remove();
    }
    show();
  }

  /** This function shows the chosen item: its mark in the picture, the readout, and the text of the slider. */
  function show(): void {
    const here = texts[Number(range.value)];
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : queueItemText(here, words));
    for (const [index, mark] of marks) mark.toggleAttribute("data-on", index === chosen);
    const item = chosen === undefined ? undefined : queue.items[chosen];
    const told = chosen === undefined ? undefined : texts[chosen];
    if (item === undefined || told === undefined) {
      readout.replaceChildren();
      return;
    }
    const name = make("span", "visuals-queue-name");
    name.append(chipSign((item.group ?? 0) + 1), told.size === undefined ? told.name : words.item(told.name, told.size));
    const facts = [told.rank, words.wait(told.wait), told.state, told.level, told.group].flatMap((value) => {
      if (value === undefined) return [];
      const fact = make("span", "visuals-queue-fact");
      fact.textContent = value;
      return [fact];
    });
    readout.replaceChildren(name, ...facts);
  }

  /** This function sets the chosen item. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < texts.length ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onItem?.(next);
  }

  const unchoose = followChoice(
    plot,
    range,
    (event) => {
      const box = svg.getBoundingClientRect();
      const under = picture === undefined ? undefined : queueItemAt(picture, { x: event.clientX - box.left, y: event.clientY - box.top });
      // The item of a slider with the focus stays when the pointer is on no chip.
      return under ?? (hasFocus(range) ? chosen : undefined);
    },
    () => chosen,
    (index) => {
      choose(index, true);
    },
  );

  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("queue", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: queue.items.length });

  range.value = "0";
  container.append(element);
  render("create", () => {
    drawFrame();
    draw();
    return facts();
  });

  // The picture has the width of its container. A new width puts the chips in new rows, and the chips keep their size.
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
    queue: () => queue,
    faults: () => faults,
    setQueue(next, nextLook): void {
      queue = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      render("data", () => {
        faults = checkQueue(queue);
        drawFrame();
        if (chosen !== undefined && chosen >= texts.length) chosen = undefined;
        draw();
        return facts();
      });
    },
    item: () => chosen,
    setItem(index): void {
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

import { chartElements, followChoice, followSize, hasFocus, setAttribute as set } from "./dom.ts";
import { FLOW_WORDS, checkFlow, flowBandAt, flowBandPath, flowFormat, flowLinkTexts, flowModel, flowText, type FlowData, type FlowFault, type FlowLink, type FlowModel, type FlowOptions, type FlowWords } from "./flow-model.ts";
import { pixel as fmt } from "./frame.ts";
import { linkMarks, tableSelection } from "./linked-marks.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import { createShapeTable, type ShapeTableView } from "./shape-table-view.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";
import { estimateWidth, shorterText } from "../text-fit.ts";

/** The parts of the look of a flow that change with the data. */
export interface FlowLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** This function gives the text of an amount, for example "$1.2M". With no function, a text has the decimals that the amounts need. */
  readonly format?: ((amount: number) => string) | undefined;
}

/** The options of the view of a flow. */
export interface FlowViewOptions extends FlowLook {
  /** The name of the chart for a person who does not see it, for example "The budget by source and use". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: FlowData;
  /** The words of the chart. The default is `FLOW_WORDS`. */
  readonly words?: Partial<FlowWords> | undefined;
  /** The options of the model: the width of a node, the space between two nodes and the passes against crossings. The view gives the size. */
  readonly model?: Omit<FlowOptions, "size"> | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * The count of the marks is the count of the links. With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
  /**
   * This function starts after a person chooses a band with a pointer or a key, or leaves the chart.
   * The index is the index of the link in the data. A page shows the details of that link.
   */
  readonly onLink?: ((index: number | undefined) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A band with a selected record keeps its color, and each other one has less color.
   * A click, or Enter or Space on the chosen one, selects its records. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<FlowLink> | undefined;
}

/** The view of a flow in a page. It has the picture, a readout of the chosen band, and the table of the links when the picture cannot draw. */
export interface FlowView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): FlowData;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault, and it shows the table of the links. */
  faults(): readonly FlowFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setData(data: FlowData, look?: FlowLook): void;
  /** This function gives the index of the chosen link, or `undefined` when the chart shows no link. */
  link(): number | undefined;
  /** This function sets the chosen link from the page. It does not start `onLink`. */
  setLink(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The space between a node and its name, in CSS pixels. */
const NAME_GAP = 6;

/**
 * This function cuts the name of a node until the name and its amount end inside the picture. The amount stays whole.
 * A page with no layout gives no width of a text, so the function then estimates it.
 */
function fitName(element: SVGTextElement, name: string, amount: SVGTSpanElement, room: number): void {
  const width = (candidate: string): number => {
    element.replaceChildren(candidate, amount);
    return element.getComputedTextLength?.() || estimateWidth(`${candidate}${amount.textContent ?? ""}`);
  };
  element.replaceChildren(shorterText(name, room, width), amount);
}

/**
 * This function makes the view of a flow in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each amount is a band from its source to its target, and the height of a node is its amount. A pointer chooses the band below it.
 * The readout names the source, the target and the amount of the chosen band.
 *
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the links.
 * Data with a fault, for example a loop, has no picture. The chart then shows the fault and the table of the links, and it logs a warning.
 * The view writes no inline style and no inline script.
 */
export function createFlow(container: HTMLElement, options: FlowViewOptions): FlowView {
  const { make, shape } = chartElements(container.ownerDocument);
  const words: FlowWords = { ...FLOW_WORDS, ...options.words };
  const log = omissionLog("flow", options.logger, CHART_FAULT_MESSAGE);
  let data = options.data;
  let look: FlowLook = { label: options.label, format: options.format };
  let faults = checkFlow(data);
  let texts: readonly string[] = [];
  let model: FlowModel | undefined;
  let marks: SVGPathElement[] = [];
  let table: ShapeTableView | undefined;
  let chosen: number | undefined;

  const element = make("div", "visuals-chart visuals-flow");
  element.setAttribute("role", "group");
  const plot = make("div", "visuals-flow-plot");
  const range = make("input", "visuals-flow-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-flow-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-flow-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-flow-summary");
  const readout = make("p", "visuals-flow-readout");
  // The slider has the same text as the readout. A screen reader says it one time.
  readout.setAttribute("aria-hidden", "true");
  const fallback = make("div", "visuals-flow-table");
  element.append(plot, summary, readout, fallback);

  /** This function gives the index of the band below a pointer. */
  const under = (event: MouseEvent): number | undefined => {
    const box = svg.getBoundingClientRect();
    return model === undefined ? undefined : flowBandAt(model, { x: event.clientX - box.left, y: event.clientY - box.top });
  };
  const { selection } = options;
  /** The link of the bands to the shared selection of the page. */
  const links = linkMarks(selection, {
    element,
    picture: svg,
    plot,
    range,
    rows: () => (state() === "ready" ? data.links : []),
    marks: () => marks,
    under,
    choose: (index) => {
      choose(index, true);
    },
    draw: () => {
      show();
    },
  });

  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : data.links.length === 0 ? "empty" : "ready");
  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("flow", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.links.length });

  /** This function shows the parts of the chart that do not change with its size: the name, the slider, the message and the table. */
  function drawFrame(): void {
    const now = state();
    texts = now === "ready" ? flowLinkTexts(data, look.format, words) : [];
    links.read();
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    range.max = String(Math.max(0, texts.length - 1));
    range.disabled = texts.length === 0;
    if (!(Number(range.value) < texts.length)) range.value = "0";
    message.hidden = now === "ready";
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    // The table of the links is the fallback of a chart with no picture. A person who does not see the colors gets the same numbers.
    if (now === "fault") {
      if (table === undefined) table = createShapeTable(fallback, { shape: "flow", data, label: look.label ?? "", selection: tableSelection(selection, () => data.links) });
      else table.setData(data, { label: look.label });
    } else {
      table?.dispose();
      table = undefined;
    }
    fallback.hidden = table === undefined;
    void log(look.label ?? "", faults);
  }

  /** This function draws the picture for the size of the plot. A plot with no size has no picture. */
  function draw(): void {
    const size = { width: plot.clientWidth, height: plot.clientHeight };
    const made = state() === "ready" && size.width > 0 && size.height > 0 ? flowModel(data, { ...options.model, size }) : undefined;
    model = made?.tag === "ok" ? made.value : undefined;
    marks = [];
    if (model === undefined) {
      svg.replaceChildren();
      summary.textContent = "";
      show();
      return;
    }
    const text = flowFormat(data, look.format);
    const last = model.columns.length - 1;
    marks = model.bands.map((band) => shape("path", "visuals-flow-band", { d: flowBandPath(band), "data-series": ((model?.nodes[band.source]?.column ?? 0) % 3) + 1 }));
    const nodes = model.nodes.map(({ box }) => shape("rect", "visuals-flow-node", { x: fmt(box.x), y: fmt(box.y), width: fmt(box.w), height: fmt(Math.max(1, box.h)) }));
    const { width } = model.size;
    const names = model.nodes.map((node) => {
      const end = node.column === last && last > 0;
      const x = end ? node.box.x - NAME_GAP : node.box.x + node.box.w + NAME_GAP;
      const element = shape("text", "visuals-flow-name", { x: fmt(x), y: fmt(node.box.y + node.box.h / 2), dy: "0.32em", "text-anchor": end ? "end" : "start" });
      const amount = shape("tspan", "visuals-flow-amount");
      amount.textContent = ` ${text(node.value)}`;
      // A name in the last column ends at its node, and each other name starts after its node.
      return { element, name: node.name, amount, room: end ? x : width - x };
    });
    svg.replaceChildren(...marks, ...nodes, ...names.map(({ element }) => element));
    // A browser gives the width of a text only when the text is in the page.
    for (const { element, name, amount, room } of names) fitName(element, name, amount, room);
    summary.textContent = flowText(model, text, words);
    show();
  }

  /** This function shows the chosen band: its mark in the picture, the readout, and the text of the slider. */
  function show(): void {
    const at = Number(range.value);
    set(range, "aria-valuetext", links.text(texts[at] ?? message.textContent ?? "", at));
    marks.forEach((mark, index) => {
      mark.toggleAttribute("data-on", index === chosen);
    });
    links.show();
    readout.textContent = chosen === undefined ? "" : (texts[chosen] ?? "");
  }

  /** This function sets the chosen band. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < texts.length ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onLink?.(next);
  }

  const unchoose = followChoice(
    plot,
    range,
    // The band of a slider with the focus stays when the pointer is on no band.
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
  // A new size of the plot gives a new picture, and a render with the cause `size`.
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
      data = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      faults = checkFlow(data);
      render("data", () => {
        drawFrame();
        if (chosen !== undefined && chosen >= texts.length) chosen = undefined;
        draw();
        return facts();
      });
    },
    link: () => chosen,
    setLink(index): void {
      choose(index, false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unchoose();
      links.stop();
      table?.dispose();
      element.remove();
    },
  };
}

import { chartElements, setAttribute as set } from "./dom.ts";
import { FIT_SIGNS, FIT_TONES, type FitChip } from "./fit-chip.ts";
import { pixel as fmt } from "./frame.ts";
import { GRAPH_SIGN_SPACE, graphPicture, graphPictureFaults, type GraphDirection, type GraphFault, type GraphInput, type GraphLayoutOptions, type GraphPicture, type GraphPoint } from "./graph-model.ts";
import { linkMarks, tableSelection } from "./linked-marks.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import type { ChartOmission } from "./parts.ts";
import type { ChartSelection } from "./selection.ts";
import { createShapeTable, type ShapeTableView } from "./shape-table-view.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** The words of the graph view. A page in a different language gives its own words. */
export interface GraphWords {
  /** The message of a graph with no node. */
  readonly empty: string;
  /** The message of data that the view cannot draw. The view shows the table of the data below it. */
  readonly fault: (message: string) => string;
  /** The text of the chart for a screen reader. */
  readonly summary: (nodes: number, edges: number, shape: GraphInput["shape"]) => string;
  /** The readout of the chosen node: its label, and the count of its edges in and out. In a tree, the edge in is the edge from the parent. */
  readonly node: (label: string, into: number, out: number, shape: GraphInput["shape"]) => string;
  /** The text of a state in the readout and in the summary, after the text of the node or of the chart. `nodes` is the count of the nodes with the state. */
  readonly state: (word: string, nodes?: number) => string;
}

/** This function gives a count with the word in the singular or the plural. */
const count = (amount: number, one: string, many: string): string => `${String(amount)} ${amount === 1 ? one : many}`;

/** The English words of the graph view. */
export const GRAPH_WORDS: GraphWords = {
  empty: "The data has no node.",
  fault: (message) => `The view cannot draw the data, so it shows the table. ${message}`,
  summary: (nodes, edges, shape) => (shape === "tree" ? `A tree of ${count(nodes, "node", "nodes")}.` : `A graph of ${count(nodes, "node", "nodes")} and ${count(edges, "edge", "edges")}.`),
  node: (label, into, out, shape) =>
    shape === "tree" ? `${label}: ${into === 0 ? "a root" : "1 parent"}, ${count(out, "child", "children")}` : `${label}: ${count(into, "edge", "edges")} in, ${count(out, "edge", "edges")} out`,
  state: (word, nodes) => (nodes === undefined ? word : `${word}: ${String(nodes)}`),
};

/** The parts of the look of the graph view that change with the data. */
export interface GraphLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The direction of the edges. The default is `down`. */
  readonly direction?: GraphDirection | undefined;
}

/** The options of the graph view. */
export interface GraphOptions extends GraphLook {
  /** The name of the chart for a person who does not see it, for example "The services of the system". */
  readonly label: string;
  /** The first data of the chart: data of the shape `graph` or `tree`. */
  readonly input: GraphInput;
  /** The router of the edges. `graphRoutes` of `./charts/graph-routes` gives the router of `@mark1russell7/highways`. With no router, the edges get the router `avoid` of `ireko`. */
  readonly router?: GraphLayoutOptions["router"];
  /** The words of the chart. The default is `GRAPH_WORDS`. */
  readonly words?: Partial<GraphWords> | undefined;
  /** The logger of the warnings: the parts that the chart does not draw, the findings of the layout and the faults of the data. */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * The count of the marks of a render is the count of the boxes and the routes. With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
  /** This function starts after a person chooses a node with a pointer or a key. The index is the index of the row of the node in the data. */
  readonly onNode?: ((index: number | undefined) => void) | undefined;
  /**
   * The selection that the chart shares with other viewers. A node with a selected record keeps its color, and each other one has less color.
   * A click, or Enter or Space on the chosen one, selects its records. With Shift, it adds them. Escape clears the selection.
   */
  readonly selection?: ChartSelection<GraphRow> | undefined;
}

/** One row of the nodes of a graph or of a tree. */
export type GraphRow = GraphInput["data"]["nodes"][number];

/** The view of a graph or a tree in a page. It has the boxes and the edges, a readout of the chosen node, and the table of data with a fault. */
export interface GraphView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  input(): GraphInput;
  /** This function gives the faults of the data. The chart draws no picture of data with a fault, and it shows the table. */
  faults(): readonly GraphFault[];
  /** This function gives the picture that the chart draws, or `undefined` for data with a fault. */
  picture(): GraphPicture | undefined;
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setInput(input: GraphInput, look?: GraphLook): void;
  /** This function gives the index of the row of the chosen node, or `undefined`. */
  node(): number | undefined;
  /** This function sets the chosen node from the page. It does not start `onNode`. */
  setNode(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The length of an arrow head, in CSS pixels. */
const ARROW = 8;

/** The size of the sign of a state, in CSS pixels. The path of a sign is in a square of this size. */
const SIGN = 12;

/** The corner radius of a box, in CSS pixels. */
const CORNER = 4;

/** This function gives the path of a route. */
const routePath = (points: readonly GraphPoint[]): string => points.map((point, at) => `${at === 0 ? "M" : "L"}${fmt(point.x)} ${fmt(point.y)}`).join("");

/** This function gives the path of the arrow head at the end of a route. The point of the arrow is on the side of the target box. */
function arrowPath(points: readonly GraphPoint[]): string {
  const end = points[points.length - 1];
  // The direction of the arrow comes from the last point that is not at the end.
  const from = [...points].reverse().find((point) => end !== undefined && (point.x !== end.x || point.y !== end.y));
  if (end === undefined || from === undefined) return "";
  const length = Math.hypot(end.x - from.x, end.y - from.y);
  const ux = (end.x - from.x) / length;
  const uy = (end.y - from.y) / length;
  const bx = end.x - ux * ARROW;
  const by = end.y - uy * ARROW;
  const half = ARROW / 2;
  return `M${fmt(end.x)} ${fmt(end.y)}L${fmt(bx - uy * half)} ${fmt(by + ux * half)}L${fmt(bx + uy * half)} ${fmt(by - ux * half)}Z`;
}

/**
 * This function makes the graph view in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each node is a box with its label. Each edge is a route from the side of its source box to the side of its target box.
 * The layout comes from `ireko` and the routes come from the router of the options, so the view has no layout of its own.
 *
 * A node with a state has the sign of its tone in its box. The legend gives the word of each sign, so the color is not the only source.
 *
 * A pointer or the slider chooses a node, and the readout shows it. The edges of the chosen node have more color.
 * Data that the view cannot draw shows its table, so a person sees each node and each edge.
 * The view writes no inline style and no inline script.
 */
export function createGraph(container: HTMLElement, options: GraphOptions): GraphView {
  const page = container.ownerDocument;
  const { make, shape } = chartElements(page);
  const words: GraphWords = { ...GRAPH_WORDS, ...options.words };
  const log = omissionLog("graph", options.logger);
  const render = renderTelemetry("graph", options.telemetry);
  let input = options.input;
  let look: GraphLook = { label: options.label, direction: options.direction };
  let faults: readonly GraphFault[] = [];
  let picture: GraphPicture | undefined;
  let chosen: number | undefined;
  /** The mark of each node and of each edge, by the index of its row. */
  let nodeMarks = new Map<number, SVGGElement>();
  let edgeMarks: { readonly mark: SVGGElement; readonly source: number; readonly target: number }[] = [];
  let table: ShapeTableView | undefined;

  const element = make("div", "visuals-chart visuals-graph");
  element.setAttribute("role", "group");
  const plot = make("div", "visuals-graph-plot");
  const range = make("input", "visuals-graph-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-graph-picture", { "aria-hidden": "true", focusable: "false" });
  plot.append(range, svg);
  const message = make("p", "visuals-graph-message");
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-graph-summary");
  const readout = make("p", "visuals-graph-readout");
  // The slider has the same text as the readout. A screen reader says it one time.
  readout.setAttribute("aria-hidden", "true");
  const fallback = make("div", "visuals-graph-table");
  /** The legend: the sign and the word of each state of the nodes. */
  const legend = make("ul", "visuals-chart-legend visuals-graph-legend");
  element.append(legend, plot, message, summary, readout, fallback);

  const { selection } = options;
  /** The link of the nodes to the shared selection of the page. The slider has the sequence of the nodes of the picture. */
  const links = linkMarks(selection, {
    element,
    picture: svg,
    plot,
    range,
    rows: () => (picture === undefined ? [] : input.data.nodes),
    marks: () => input.data.nodes.map((_, index) => nodeMarks.get(index)),
    under: (event) => {
      const path = event.composedPath();
      const place = (picture?.nodes ?? []).findIndex(({ index }) => path.some((target) => target === nodeMarks.get(index)));
      return place < 0 ? undefined : place;
    },
    rowAt: (place) => picture?.nodes[place]?.index,
    choose: (index) => {
      choose(index);
    },
    draw: () => {
      showChoice();
    },
  });

  /** This function gives the text of the readout of a node. */
  function nodeText(index: number): string {
    const node = picture?.nodes.find((item) => item.index === index);
    if (node === undefined) return "";
    const into = picture?.edges.filter((edge) => edge.target === index).length ?? 0;
    const out = picture?.edges.filter((edge) => edge.source === index).length ?? 0;
    const text = words.node(node.label, into, out, input.shape);
    return node.state === undefined ? text : `${text}. ${words.state(node.state.word)}`;
  }

  /** This function gives the sign of a state: its path, with its tone. */
  function signOf({ tone }: FitChip): SVGPathElement {
    return shape("path", "visuals-graph-sign", { d: FIT_SIGNS[tone], "data-tone": tone });
  }

  /** This function draws the legend, and gives the text of the counts of the states. Each state is one time in it, from the best tone to `unknown`. */
  function paintLegend(next: GraphPicture | undefined): string {
    const states = new Map<string, { readonly chip: FitChip; nodes: number }>();
    for (const { state } of next?.nodes ?? []) {
      if (state === undefined) continue;
      const key = `${state.tone} ${state.word}`;
      const known = states.get(key);
      if (known === undefined) states.set(key, { chip: state, nodes: 1 });
      else known.nodes += 1;
    }
    const all = [...states.values()].sort((a, b) => FIT_TONES.indexOf(a.chip.tone) - FIT_TONES.indexOf(b.chip.tone));
    legend.hidden = all.length === 0;
    legend.replaceChildren(
      ...all.map(({ chip }) => {
        const entry = make("li", "visuals-chart-entry");
        const key = shape("svg", "visuals-graph-key", { viewBox: `0 0 ${String(SIGN)} ${String(SIGN)}`, "aria-hidden": "true", focusable: "false" });
        key.append(signOf(chip));
        const word = make("span", "visuals-graph-state");
        word.textContent = chip.word;
        entry.append(key, word);
        return entry;
      }),
    );
    return all.map(({ chip, nodes }) => `${words.state(chip.word, nodes)}.`).join(" ");
  }

  /** This function shows the chosen node: its readout, the value of the slider, and the color of its marks. */
  function showChoice(): void {
    const nodes = picture?.nodes ?? [];
    const at = nodes.findIndex((node) => node.index === chosen);
    for (const [index, mark] of nodeMarks) set(mark, "data-chosen", String(index === chosen));
    for (const { mark, source, target } of edgeMarks) set(mark, "data-near", String(chosen !== undefined && (source === chosen || target === chosen)));
    if (at >= 0) range.value = String(at);
    const text = chosen === undefined ? "" : nodeText(chosen);
    readout.textContent = text;
    set(range, "aria-valuetext", text === "" ? (look.label ?? "") : links.text(text, chosen));
    links.show();
  }

  /** This function chooses a node, and starts `onNode` when the choice changes. */
  function choose(index: number | undefined): void {
    if (index === chosen) return;
    chosen = index;
    showChoice();
    options.onNode?.(index);
  }

  /** This function draws the picture: one mark for each edge, then one mark for each node, so a box is in front of the routes. */
  function paint(next: GraphPicture): void {
    const tree = next.shape === "tree";
    edgeMarks = next.edges.map((edge) => {
      const mark = shape("g", "visuals-graph-edge", { "data-index": edge.index });
      mark.append(shape("path", "visuals-graph-route", { d: routePath(edge.points) }));
      if (!tree) mark.append(shape("path", "visuals-graph-arrow", { d: arrowPath(edge.points) }));
      return { mark, source: edge.source, target: edge.target };
    });
    nodeMarks = new Map();
    for (const node of next.nodes) {
      const { box } = node;
      const mark = shape("g", "visuals-graph-node", { "data-index": node.index });
      const label = shape("text", "visuals-graph-label", { x: fmt(box.x + (box.w + (node.state === undefined ? 0 : GRAPH_SIGN_SPACE)) / 2), y: fmt(box.y + box.h / 2), dy: "0.32em", "text-anchor": "middle" });
      label.textContent = node.text;
      mark.append(shape("rect", "visuals-graph-box", { x: fmt(box.x), y: fmt(box.y), width: fmt(box.w), height: fmt(box.h), rx: CORNER }), label);
      if (node.state !== undefined) {
        const sign = signOf(node.state);
        set(sign, "transform", `translate(${fmt(box.x + (GRAPH_SIGN_SPACE - SIGN / 2) / 2)} ${fmt(box.y + (box.h - SIGN) / 2)})`);
        mark.append(sign);
      }
      mark.addEventListener("click", () => {
        choose(node.index);
      });
      nodeMarks.set(node.index, mark);
    }
    set(svg, "viewBox", `0 0 ${fmt(next.width)} ${fmt(next.height)}`);
    set(svg, "width", fmt(next.width));
    set(svg, "height", fmt(next.height));
    svg.replaceChildren(...edgeMarks.map(({ mark }) => mark), ...nodeMarks.values());
  }

  /** This function makes the picture of the data, draws it, and logs each part that it does not draw. It gives the facts of the render. */
  function draw(): ChartRenderFacts {
    const made = graphPicture(input, { router: options.router, direction: look.direction });
    faults = made.faults;
    picture = made.picture;
    links.read();
    const empty = picture !== undefined && picture.nodes.length === 0;
    const state = picture === undefined ? "fault" : empty ? "empty" : "ready";
    set(element, "data-state", state);
    set(element, "data-shape", input.shape);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    message.hidden = state === "ready";
    message.textContent = state === "fault" ? words.fault(faults[0]?.message ?? "") : state === "empty" ? words.empty : "";
    plot.hidden = state !== "ready";
    readout.hidden = state !== "ready";
    const nodes = picture?.nodes ?? [];
    range.max = String(Math.max(0, nodes.length - 1));
    range.disabled = nodes.length === 0;
    if (chosen !== undefined && !nodes.some((node) => node.index === chosen)) chosen = undefined;
    const states = paintLegend(state === "ready" ? picture : undefined);
    const text = picture === undefined ? "" : words.summary(nodes.length, picture.edges.length, input.shape);
    summary.textContent = states === "" ? text : `${text} ${states}`;
    if (picture === undefined) {
      svg.replaceChildren();
      nodeMarks = new Map();
      edgeMarks = [];
    } else paint(picture);
    // Data with a fault shows its table: the view of each shape that does not need a picture.
    if (state === "fault") {
      if (table === undefined) table = createShapeTable(fallback, { shape: input.shape, data: input.data, label: look.label ?? "", selection: tableSelection(selection, () => input.data.nodes, "nodes") });
      else table.setData(input.data, { shape: input.shape, label: look.label ?? "" });
    } else {
      table?.dispose();
      table = undefined;
    }
    fallback.hidden = table === undefined;
    showChoice();
    const records: ChartOmission[] = [
      ...faults.map((fault) => ({ part: fault.part === "" ? "data" : fault.part, message: fault.message })),
      ...(picture?.omissions ?? []),
      ...(picture === undefined ? [] : graphPictureFaults(picture, input.data.nodes.length).map((fault) => ({ part: `picture.${fault.code}`, message: fault.message }))),
    ];
    void log(look.label ?? "", records);
    return { state, marks: picture === undefined ? 0 : picture.nodes.length + picture.edges.length };
  }

  range.addEventListener("input", () => {
    choose(picture?.nodes[Number(range.value)]?.index);
  });

  container.append(element);
  render("create", draw);
  let on = true;

  return {
    element,
    input: () => input,
    faults: () => faults,
    picture: () => picture,
    setInput(next, nextLook): void {
      input = next;
      look = { label: nextLook?.label ?? look.label, direction: nextLook?.direction ?? look.direction };
      render("data", draw);
    },
    node: () => chosen,
    setNode(index): void {
      chosen = picture?.nodes.some((node) => node.index === index) === true ? index : undefined;
      showChoice();
    },
    dispose(): void {
      if (!on) return;
      on = false;
      links.stop();
      table?.dispose();
      element.remove();
    },
  };
}

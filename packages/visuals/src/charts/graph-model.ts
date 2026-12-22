/**
 * The model of the graph view: the boxes and the routed edges of the data of the shapes `graph` and `tree`.
 *
 * The layout comes from `ireko`, and the routes come from a graph router, for example the router of `./charts/graph-routes`.
 * This module has no layout of its own. It gives the data to `ireko`, and it reads the boxes and the routes back.
 * It has no DOM, so a test examines each picture in Node.
 */
import { fitText, layout, type EdgeSpec, type GraphRouter, type NodeSpec } from "ireko";
import type { Rect } from "@mark1russell7/layout-contract";
import { isRecord } from "@mark1russell7/optional/read";
import { fitChipOf, type FitChip, type FitTone } from "./fit-chip.ts";
import type { ChartOmission } from "./parts.ts";

/** The two shapes of the graph view. */
export type GraphShape = "graph" | "tree";

/** The id of a node: a text or a finite number. Two ids with the same text are the same id. */
export type GraphKey = string | number;

/** The state of a node, for example of a job of a task graph. A node with no word and no tone has no sign. */
export interface GraphNodeState {
  /** The word of the state, for example "done" or "blocked". With no word, the state has the word of its tone. */
  readonly state?: string | null | undefined;
  /** The tone of the state in the status palette. Each tone has its own sign. With no tone, the state has the sign of `unknown`. */
  readonly tone?: FitTone | null | undefined;
}

/** A node of the shape `graph`. */
export interface GraphNodeRow extends GraphNodeState {
  readonly id: GraphKey;
  /** The text of the box. With no label, the box shows the id. */
  readonly label?: string | null | undefined;
}

/** An edge of the shape `graph`, from its source node to its target node. */
export interface GraphEdgeRow {
  readonly source: GraphKey;
  readonly target: GraphKey;
  readonly weight?: number | null | undefined;
}

/** The data of the shape `graph`. */
export interface GraphData {
  readonly nodes: readonly GraphNodeRow[];
  readonly edges: readonly GraphEdgeRow[];
}

/** A node of the shape `tree`. A node with no parent is a root. */
export interface TreeNodeRow extends GraphNodeState {
  readonly id: GraphKey;
  readonly parent?: GraphKey | null | undefined;
  readonly label?: string | null | undefined;
  readonly value?: number | null | undefined;
}

/** The data of the shape `tree`. */
export interface TreeData {
  readonly nodes: readonly TreeNodeRow[];
}

/** The data of the graph view: one of the two shapes. */
export type GraphInput = { readonly shape: "graph"; readonly data: GraphData } | { readonly shape: "tree"; readonly data: TreeData };

/**
 * These are the codes of the faults of the data. Data with a fault has no picture, and the view shows its table.
 *
 * - `data`: the data is not a record, or a part is not an array of records.
 * - `id`: a node has no id of the kind key.
 * - `duplicate`: two nodes have the same id.
 * - `end`: an edge names a node that the data does not have.
 * - `parent`: the parent of a node of a tree is not a node of the data.
 * - `cycle`: the chain of the parents of a node of a tree comes back to the node.
 * - `limit`: the data has more nodes than `GRAPH_NODE_LIMIT`.
 * - `layout`: the layout engine gives an error.
 */
export const GRAPH_FAULT_CODES = ["data", "id", "duplicate", "end", "parent", "cycle", "limit", "layout"] as const;

/** A code of a fault of the data of the graph view. */
export type GraphFaultCode = (typeof GRAPH_FAULT_CODES)[number];

/** One fault of the data of the graph view. */
export interface GraphFault {
  readonly code: GraphFaultCode;
  /** The part of the data with the fault, for example `edges[2].target`. */
  readonly part: string;
  /** The fault in plain words. */
  readonly message: string;
}

/** The largest count of nodes that the view draws. A larger graph shows as a table. */
export const GRAPH_NODE_LIMIT = 400;

/** The largest count of characters of the text in a box. A longer label ends with an ellipsis, and the table and the readout show all of it. */
export const GRAPH_TEXT_LIMIT = 32;

/** The space around the picture, in CSS pixels. The arrow heads and the outlines stay in it. */
export const GRAPH_INSET = 8;

/** The size of the font of the text in a box, in CSS pixels. The style sheet uses the same size. */
export const GRAPH_FONT_SIZE = 13;

/** The distance in CSS pixels that `graphPictureFaults` accepts between an end of an edge and the side of its box. */
export const GRAPH_END_TOLERANCE = 0.5;

/** The directions of the graph view: the edges go down, or to the right. */
export type GraphDirection = "down" | "right";

/** The options of the layout of the graph view. */
export interface GraphLayoutOptions {
  /**
   * The router of the edges: it routes all the edges together, around the boxes.
   * `graphRoutes` of `./charts/graph-routes` gives the router of `@mark1russell7/highways`.
   * With no router, the edges get the router `avoid` of `ireko`.
   */
  readonly router?: GraphRouter | undefined;
  /** The direction of the edges. The default is `down`. */
  readonly direction?: GraphDirection | undefined;
}

/** A point of the picture, in CSS pixels. The y axis points down. */
export interface GraphPoint {
  readonly x: number;
  readonly y: number;
}

/** The box of one node in the picture. */
export interface GraphNodePicture {
  /** The index of the row of the node in the data. */
  readonly index: number;
  /** The id of the node as text. */
  readonly key: string;
  /** The label of the node, or its id. */
  readonly label: string;
  /** The text in the box: the label, cut at `GRAPH_TEXT_LIMIT` characters. */
  readonly text: string;
  readonly box: Rect;
  /** The state of the node: its word and its tone. A node with no state has no value here. */
  readonly state?: FitChip | undefined;
}

/** The route of one edge in the picture. */
export interface GraphEdgePicture {
  /**
   * The index of the row of the edge in the data. In a tree, it is the index of the row of the child node.
   */
  readonly index: number;
  /** The index of the row of the source node. In a tree, it is the parent. */
  readonly source: number;
  /** The index of the row of the target node. In a tree, it is the child. */
  readonly target: number;
  /** The points of the route, from the side of the source box to the side of the target box. */
  readonly points: readonly GraphPoint[];
}

/** The picture of the graph view: the boxes, the routes and the size of the picture. */
export interface GraphPicture {
  readonly shape: GraphShape;
  readonly nodes: readonly GraphNodePicture[];
  readonly edges: readonly GraphEdgePicture[];
  readonly width: number;
  readonly height: number;
  /** The parts of the data that the picture does not draw, and the findings of the layout engine. The view logs them. */
  readonly omissions: readonly ChartOmission[];
}

/**
 * These are the codes of the faults of a picture:
 *
 * - `box`: a node of the data has no box, or a box has no finite position and size.
 * - `overlap`: two boxes overlap.
 * - `end`: an edge does not start on the side of its source box, or does not end on the side of its target box.
 */
export const GRAPH_PICTURE_FAULT_CODES = ["box", "overlap", "end"] as const;

/** A code of a fault of a picture. */
export type GraphPictureFaultCode = (typeof GRAPH_PICTURE_FAULT_CODES)[number];

/** One fault of a picture of the graph view. */
export interface GraphPictureFault {
  readonly code: GraphPictureFaultCode;
  /** The fault in plain words, with the ids of the nodes. */
  readonly message: string;
}

/** The id of the hidden container of the layout. The id of each node starts with `n`, so no node has this id. */
const ROOT = "root";

/** The id of a node in the layout. */
const nodeId = (index: number): string => `n${String(index)}`;

/** The id of an edge in the layout. */
const edgeId = (index: number): string => `e${String(index)}`;

/** This function gives the index in an id of the layout, or -1. */
const indexOf = (id: string): number => (/^[ne]\d+$/.test(id) ? Number(id.slice(1)) : -1);

/** This function gives the id of a node as text, or `undefined` for a value that is not a key. */
function keyText(value: unknown): string | undefined {
  if (typeof value === "string") return value.trim() === "" ? undefined : value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

/** This function gives the label of a node: its label, or its id. */
const labelOf = (row: { readonly label?: unknown }, key: string): string => (typeof row.label === "string" && row.label.trim() !== "" ? row.label : key);

/** This function cuts a text at `GRAPH_TEXT_LIMIT` characters, with an ellipsis. */
const cut = (text: string): string => {
  const characters = [...text];
  return characters.length > GRAPH_TEXT_LIMIT ? `${characters.slice(0, GRAPH_TEXT_LIMIT - 1).join("")}…` : text;
};

/** A node of the data after the check: its id as text and its label. */
interface CheckedNode {
  readonly key: string;
  readonly label: string;
  readonly state?: FitChip | undefined;
  /** The parts of the state that are not correct. The box shows the state all the same. */
  readonly omissions?: readonly ChartOmission[];
}

/** This function gives the state of a node. A row with no word and no tone has no state. */
function stateOf(row: Readonly<Record<string, unknown>>): Pick<CheckedNode, "state" | "omissions"> {
  const { state, tone } = row;
  const word = typeof state === "string" ? state.trim() : "";
  if (word === "" && (tone === undefined || tone === null)) return {};
  // The check of the chip examines the tone, so a tone that the palette does not have gives the tone `unknown`.
  const { chip, faults } = fitChipOf({ word, tone: (tone ?? "unknown") as FitTone });
  return { state: chip, omissions: faults.filter((fault) => fault.part === "tone") };
}

/** The data after the check: the nodes, and each link between two nodes by their indexes. */
interface Checked {
  readonly nodes: readonly CheckedNode[];
  /** The links: the edges of a graph, or the parent of each node of a tree. `index` is the index of the row of the edge or of the child. */
  readonly links: readonly { readonly index: number; readonly source: number; readonly target: number }[];
  readonly faults: readonly GraphFault[];
}

/** This function checks the nodes of the data, and gives the index of each id. */
function checkNodes(rows: unknown, faults: GraphFault[]): { readonly nodes: CheckedNode[]; readonly at: Map<string, number> } {
  const nodes: CheckedNode[] = [];
  const at = new Map<string, number>();
  if (!Array.isArray(rows)) {
    faults.push({ code: "data", part: "nodes", message: "The part nodes is not an array of nodes." });
    return { nodes, at };
  }
  if (rows.length > GRAPH_NODE_LIMIT) {
    faults.push({ code: "limit", part: "nodes", message: `The data has ${String(rows.length)} nodes. The view draws ${String(GRAPH_NODE_LIMIT)} nodes or fewer.` });
  }
  rows.forEach((row: unknown, index) => {
    const part = `nodes[${String(index)}]`;
    if (!isRecord(row)) {
      faults.push({ code: "data", part, message: `The node ${part} is not a record.` });
      nodes.push({ key: "", label: "" });
      return;
    }
    const key = keyText(row["id"]);
    if (key === undefined) {
      faults.push({ code: "id", part: `${part}.id`, message: `The node ${part} has no id. An id is a text or a finite number.` });
      nodes.push({ key: "", label: "" });
      return;
    }
    if (at.has(key)) faults.push({ code: "duplicate", part: `${part}.id`, message: `Two nodes have the id ${key}.` });
    else at.set(key, index);
    nodes.push({ key, label: labelOf(row, key), ...stateOf(row) });
  });
  return { nodes, at };
}

/** This function checks the data of the shape `graph`. */
function checkGraphData(data: unknown): Checked {
  const faults: GraphFault[] = [];
  if (!isRecord(data)) return { nodes: [], links: [], faults: [{ code: "data", part: "", message: "The data is not a record." }] };
  const { nodes, at } = checkNodes(data["nodes"], faults);
  const links: { index: number; source: number; target: number }[] = [];
  const edges = data["edges"];
  if (!Array.isArray(edges)) {
    faults.push({ code: "data", part: "edges", message: "The part edges is not an array of edges." });
    return { nodes, links, faults };
  }
  edges.forEach((row: unknown, index) => {
    const part = `edges[${String(index)}]`;
    if (!isRecord(row)) {
      faults.push({ code: "data", part, message: `The edge ${part} is not a record.` });
      return;
    }
    const ends = (["source", "target"] as const).map((end) => {
      const key = keyText(row[end]);
      const node = key === undefined ? undefined : at.get(key);
      if (node === undefined) faults.push({ code: "end", part: `${part}.${end}`, message: `The ${end} of the edge ${part} is not a node of the data: ${String(row[end])}.` });
      return node;
    });
    const [source, target] = ends;
    if (source !== undefined && target !== undefined) links.push({ index, source, target });
  });
  return { nodes, links, faults };
}

/** This function checks the data of the shape `tree`. */
function checkTreeData(data: unknown): Checked {
  const faults: GraphFault[] = [];
  if (!isRecord(data)) return { nodes: [], links: [], faults: [{ code: "data", part: "", message: "The data is not a record." }] };
  const rows = data["nodes"];
  const { nodes, at } = checkNodes(rows, faults);
  const links: { index: number; source: number; target: number }[] = [];
  if (!Array.isArray(rows)) return { nodes, links, faults };
  const parents: (number | undefined)[] = rows.map(() => undefined);
  rows.forEach((row: unknown, index) => {
    if (!isRecord(row) || row["parent"] === undefined || row["parent"] === null) return;
    const key = keyText(row["parent"]);
    const parent = key === undefined ? undefined : at.get(key);
    const part = `nodes[${String(index)}].parent`;
    if (parent === undefined) faults.push({ code: "parent", part, message: `The parent of the node ${nodes[index]?.key ?? ""} is not a node of the data: ${String(row["parent"])}.` });
    else {
      parents[index] = parent;
      links.push({ index, source: parent, target: index });
    }
  });
  // Each chain of parents ends at a root. A chain that comes back to a node of the chain is a cycle.
  const state: ("open" | "done" | undefined)[] = parents.map(() => undefined);
  parents.forEach((_, start) => {
    const chain: number[] = [];
    let node: number | undefined = start;
    while (node !== undefined && state[node] === undefined) {
      state[node] = "open";
      chain.push(node);
      node = parents[node];
    }
    if (node !== undefined && state[node] === "open") {
      faults.push({ code: "cycle", part: `nodes[${String(node)}].parent`, message: `The chain of the parents of the node ${nodes[node]?.key ?? ""} comes back to it.` });
    }
    for (const done of chain) state[done] = "done";
  });
  return { nodes, links, faults };
}

/** This function checks the data of the graph view. Data with a fault has no picture. */
export function checkGraph(input: GraphInput): readonly GraphFault[] {
  return (input.shape === "graph" ? checkGraphData(input.data) : checkTreeData(input.data)).faults;
}

/** The function that gives the size of a box from its text. */
const measure = fitText({ fontSize: GRAPH_FONT_SIZE });

/** The width that the sign of a state takes in a box, in CSS pixels: the sign and the space after it. */
export const GRAPH_SIGN_SPACE = 18;

/** This function gives the input of the layout engine for the data. */
function layoutInput(shape: GraphShape, checked: Checked, direction: GraphDirection): { readonly root: NodeSpec; readonly edges: readonly EdgeSpec[] } {
  const side = direction === "right" ? "right" : "bottom";
  const leaf = (index: number): NodeSpec => ({ id: nodeId(index), label: cut(checked.nodes[index]?.label ?? "") });
  if (shape === "graph") {
    return {
      root: { id: ROOT, mode: "nested", layout: { type: "layers", side }, children: checked.nodes.map((_, index) => leaf(index)) },
      edges: checked.links.filter((link) => link.source !== link.target).map((link) => ({ id: edgeId(link.index), source: nodeId(link.source), target: nodeId(link.target) })),
    };
  }
  const children = checked.nodes.map((): number[] => []);
  const hasParent = checked.nodes.map(() => false);
  for (const link of checked.links) {
    children[link.source]?.push(link.target);
    hasParent[link.target] = true;
  }
  // The builder uses a stack, so a deep tree does not use the stack of the program.
  const specs: NodeSpec[] = [];
  const order: number[] = [];
  const stack = checked.nodes.map((_, index) => index).filter((index) => !hasParent[index]);
  const roots = [...stack];
  while (stack.length > 0) {
    const index = stack.pop()!;
    order.push(index);
    stack.push(...(children[index] ?? []));
  }
  for (const index of order.reverse()) {
    const kids = children[index] ?? [];
    specs[index] = kids.length === 0 ? leaf(index) : { ...leaf(index), layout: { type: "tree", side }, children: kids.map((kid) => specs[kid]!) };
  }
  const trees = roots.map((index) => specs[index]!);
  return { root: { id: ROOT, mode: "nested", layout: { type: "grid", columns: trees.length, align: "start" }, children: trees }, edges: [] };
}

/** This function gives the picture of data with no fault. The layout comes from `ireko`, and the routes from the router of the options. */
function picture(shape: GraphShape, checked: Checked, options: GraphLayoutOptions): { readonly picture: GraphPicture | undefined; readonly faults: readonly GraphFault[] } {
  const omissions: ChartOmission[] = [];
  for (const link of checked.links) {
    if (shape === "graph" && link.source === link.target) {
      omissions.push({ part: `edges[${String(link.index)}]`, message: `The view does not draw the edge from the node ${checked.nodes[link.source]?.key ?? ""} to itself.` });
    }
  }
  checked.nodes.forEach((node, index) => {
    for (const { part, message } of node.omissions ?? []) omissions.push({ part: `nodes[${String(index)}].${part}`, message });
  });
  /** This function gives the size of a box: the size of its text, and the space of the sign of its state. */
  const sizeOf = (node: NodeSpec): ReturnType<typeof measure> => {
    const size = measure(node);
    return size === undefined || checked.nodes[indexOf(node.id)]?.state === undefined ? size : { ...size, width: size.width + GRAPH_SIGN_SPACE };
  };
  const result = layout(layoutInput(shape, checked, options.direction ?? "down"), {
    router: "avoid",
    treeEdges: "linked",
    measure: (node) => (node.id === ROOT ? undefined : sizeOf(node)),
    ...(options.router === undefined ? {} : { graphRouter: options.router }),
  });
  const errors = result.issues.filter((issue) => issue.severity === "error");
  if (errors.length > 0) return { picture: undefined, faults: errors.map((issue) => ({ code: "layout", part: issue.node ?? issue.edge ?? "", message: issue.message })) };
  for (const issue of result.issues) omissions.push({ part: `layout.${issue.code}`, message: issue.message });

  const boxes = result.nodes.filter((node) => node.id !== ROOT);
  const routes = result.edges.filter((edge) => edge.source !== ROOT && edge.target !== ROOT);
  const xs = [...boxes.flatMap((node) => [node.x, node.x + node.width]), ...routes.flatMap((edge) => edge.points.map((point) => point.x))];
  const ys = [...boxes.flatMap((node) => [node.y, node.y + node.height]), ...routes.flatMap((edge) => edge.points.map((point) => point.y))];
  const left = (xs.length === 0 ? 0 : Math.min(...xs)) - GRAPH_INSET;
  const top = (ys.length === 0 ? 0 : Math.min(...ys)) - GRAPH_INSET;
  const right = (xs.length === 0 ? 0 : Math.max(...xs)) + GRAPH_INSET;
  const bottom = (ys.length === 0 ? 0 : Math.max(...ys)) + GRAPH_INSET;
  const nodes = boxes
    .map((node): GraphNodePicture => {
      const index = indexOf(node.id);
      const row: CheckedNode = checked.nodes[index] ?? { key: "", label: "" };
      return { index, key: row.key, label: row.label, text: node.label, box: { x: node.x - left, y: node.y - top, w: node.width, h: node.height }, ...(row.state === undefined ? {} : { state: row.state }) };
    })
    .sort((a, b) => a.index - b.index);
  const edges = routes
    .map((edge): GraphEdgePicture => {
      const source = indexOf(edge.source);
      const target = indexOf(edge.target);
      return {
        index: shape === "graph" ? indexOf(edge.id) : target,
        source,
        target,
        points: edge.points.map((point) => ({ x: point.x - left, y: point.y - top })),
      };
    })
    .sort((a, b) => a.index - b.index);
  return { picture: { shape, nodes, edges, width: right - left, height: bottom - top, omissions }, faults: [] };
}

/**
 * This function gives the picture of the data, or the faults of the data.
 * The layout comes from `ireko`: the strategy `layers` for a graph, and the strategy `tree` for each tree.
 * The routes come from `options.router`, or from the router `avoid` of `ireko`.
 * Data with a fault has no picture.
 */
export function graphPicture(input: GraphInput, options: GraphLayoutOptions = {}): { readonly picture: GraphPicture | undefined; readonly faults: readonly GraphFault[] } {
  const checked = input.shape === "graph" ? checkGraphData(input.data) : checkTreeData(input.data);
  if (checked.faults.length > 0) return { picture: undefined, faults: checked.faults };
  return picture(input.shape, checked, options);
}

/** This function tells if two boxes overlap by more than the tolerance on both axes. Two boxes that only touch do not overlap. */
const overlap = (a: Rect, b: Rect): boolean =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > GRAPH_END_TOLERANCE && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > GRAPH_END_TOLERANCE;

/** This function gives the distance from a point to the sides of a box. A point on a side has the distance 0. */
function sideDistance(point: GraphPoint | undefined, box: Rect): number {
  if (point === undefined) return Number.POSITIVE_INFINITY;
  const dx = Math.max(box.x - point.x, 0, point.x - box.x - box.w);
  const dy = Math.max(box.y - point.y, 0, point.y - box.y - box.h);
  if (dx > 0 || dy > 0) return Math.hypot(dx, dy);
  return Math.min(point.x - box.x, box.x + box.w - point.x, point.y - box.y, box.y + box.h - point.y);
}

/** This function tells if a box has a finite position and a positive finite size. */
const finiteBox = (box: Rect): boolean => [box.x, box.y, box.w, box.h].every(Number.isFinite) && box.w > 0 && box.h > 0;

/**
 * This function gives the faults of a picture. A fault is a node with no box, two boxes that overlap, or an edge that does not end on its two boxes.
 * `nodes` is the count of the nodes of the data. A correct picture has no fault. The tests and the view use this function.
 */
export function graphPictureFaults(picture: GraphPicture, nodes: number): readonly GraphPictureFault[] {
  const faults: GraphPictureFault[] = [];
  const box = new Map<number, GraphNodePicture>();
  for (const node of picture.nodes) {
    if (!finiteBox(node.box)) faults.push({ code: "box", message: `The box of the node ${node.key} has no finite position and size.` });
    box.set(node.index, node);
  }
  for (let index = 0; index < nodes; index += 1) if (!box.has(index)) faults.push({ code: "box", message: `The node nodes[${String(index)}] has no box.` });
  picture.nodes.forEach((a, at) => {
    for (const b of picture.nodes.slice(at + 1)) if (overlap(a.box, b.box)) faults.push({ code: "overlap", message: `The boxes of the nodes ${a.key} and ${b.key} overlap.` });
  });
  for (const edge of picture.edges) {
    const source = box.get(edge.source);
    const target = box.get(edge.target);
    const name = `${source?.key ?? String(edge.source)} → ${target?.key ?? String(edge.target)}`;
    if (edge.points.length < 2 || source === undefined || sideDistance(edge.points[0], source.box) > GRAPH_END_TOLERANCE) {
      faults.push({ code: "end", message: `The edge ${name} does not start on the side of its source box.` });
    }
    if (edge.points.length < 2 || target === undefined || sideDistance(edge.points[edge.points.length - 1], target.box) > GRAPH_END_TOLERANCE) {
      faults.push({ code: "end", message: `The edge ${name} does not end on the side of its target box.` });
    }
  }
  return faults;
}

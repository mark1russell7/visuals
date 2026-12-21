import { stronglyConnectedComponents } from "@mark1russell7/collections/graph";
import type { Result } from "@mark1russell7/optional";
import type { Point, Rect } from "@mark1russell7/layout-contract";
import { niceAxis, valueText } from "./axis.ts";
import { plotOf, type ChartInset, type ChartSize } from "./frame.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One amount that goes from a source to a target, for example the money of a budget from a tax to a school. */
export interface FlowLink {
  readonly source: string;
  readonly target: string;
  /** The amount. It is 0 or more. */
  readonly amount: number;
}

/** Data of the shape `flow` of the registry of splay: amounts that go from a source to a target. */
export interface FlowData {
  readonly links: readonly FlowLink[];
}

/**
 * These are the codes of the faults of a flow:
 * - `number`: an amount is not a finite number.
 * - `amount`: an amount is less than 0.
 * - `name`: a source or a target has no name.
 * - `cycle`: the links make a loop, so an amount comes back to a node. A link from a node to the same node is a loop.
 */
export const FLOW_FAULT_CODES: readonly ["number", "amount", "name", "cycle"] = ["number", "amount", "name", "cycle"];

/** A code of a fault of a flow. */
export type FlowFaultCode = (typeof FLOW_FAULT_CODES)[number];

/** One fault of a flow. */
export interface FlowFault {
  readonly code: FlowFaultCode;
  /** The part of the data with the fault, for example `links[3].amount`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** This function gives the names of the nodes of a flow, in the sequence of their first use. A link gives its source, then its target. */
export function flowNames(data: FlowData): readonly string[] {
  const names = new Set<string>();
  for (const link of data.links) names.add(link.source).add(link.target);
  return [...names];
}

/**
 * This function gives the faults of a flow. Data with no fault gives an empty list.
 * It examines the values that the types do not hold: finite amounts of 0 or more, names, and loops.
 * The search for loops ends for each data: it uses the strongly connected components of `@mark1russell7/collections`.
 */
export function checkFlow(data: FlowData): readonly FlowFault[] {
  const faults: FlowFault[] = [];
  const next = new Map<string, string[]>();
  data.links.forEach((link, at) => {
    const part = `links[${String(at)}]`;
    if (!Number.isFinite(link.amount)) faults.push({ code: "number", part: `${part}.amount`, message: `${part}.amount is not a finite number: ${String(link.amount)}` });
    else if (link.amount < 0) faults.push({ code: "amount", part: `${part}.amount`, message: `${part}.amount is less than 0: ${String(link.amount)}` });
    for (const end of ["source", "target"] as const) {
      if (typeof link[end] !== "string" || link[end].trim() === "") faults.push({ code: "name", part: `${part}.${end}`, message: `${part}.${end} is empty` });
    }
    if (link.source === link.target) faults.push({ code: "cycle", part, message: `${part} goes from ${link.source} to the same node` });
    const list = next.get(link.source);
    if (list === undefined) next.set(link.source, [link.target]);
    else list.push(link.target);
  });
  for (const loop of stronglyConnectedComponents(flowNames(data), (name) => next.get(name) ?? [])) {
    if (loop.length < 2) continue;
    const at = data.links.findIndex((link) => loop.includes(link.source) && loop.includes(link.target));
    faults.push({ code: "cycle", part: `links[${String(at)}]`, message: `the links make a loop through ${loop.join(", ")}` });
  }
  return faults;
}

/** One node of the model of a flow: a source, a target, or a node between them. */
export interface FlowNode {
  readonly name: string;
  /** The index of the column of the node. The sources are in the column 0. */
  readonly column: number;
  /** The sum of the amounts that come in. */
  readonly in: number;
  /** The sum of the amounts that go out. */
  readonly out: number;
  /** The amount of the node: the larger of `in` and `out`. The height of the node is this amount times `scale`. */
  readonly value: number;
  /** The box of the node, in CSS pixels. */
  readonly box: Rect;
}

/** One band of the model of a flow: a link between two nodes. Its width is its amount times `scale`. */
export interface FlowBand {
  /** The index of the link in the data. */
  readonly index: number;
  /** The index of the node of the source in `nodes`. */
  readonly source: number;
  /** The index of the node of the target in `nodes`. */
  readonly target: number;
  readonly amount: number;
  /** The width of the band, in CSS pixels. */
  readonly width: number;
  /** The `x` of the start of the band: the right side of its source. */
  readonly x0: number;
  /** The `x` of the end of the band: the left side of its target. */
  readonly x1: number;
  /** The `y` of the top of the band at its source. */
  readonly y0: number;
  /** The `y` of the top of the band at its target. */
  readonly y1: number;
}

/** The model of a flow: the columns of nodes, and the bands between them. The origin is the top left corner, and `y` goes down. */
export interface FlowModel {
  readonly size: ChartSize;
  /** The nodes, in the sequence of `flowNames`. */
  readonly nodes: readonly FlowNode[];
  /** The indexes of the nodes of each column, from the top to the bottom. */
  readonly columns: readonly (readonly number[])[];
  /** The bands, in the sequence of the links of the data. */
  readonly bands: readonly FlowBand[];
  /** The CSS pixels for one unit of an amount. Each node and each band has this scale. */
  readonly scale: number;
  /** The count of the pairs of bands that cross between two columns. A band across more than one column counts in each pair of columns. */
  readonly crossings: number;
}

/** The default space around the plot of a flow. The names of the nodes are in the plot. */
export const FLOW_INSET: ChartInset = { top: 8, right: 4, bottom: 8, left: 4 };

/** The default width of a node, in CSS pixels. */
export const FLOW_NODE_WIDTH = 12;

/** The default space between two nodes of one column, in CSS pixels. */
export const FLOW_GAP = 12;

/** The options of the model of a flow. */
export interface FlowOptions {
  /** The size of the picture, in CSS pixels. The default is 640 by 320. */
  readonly size?: ChartSize | undefined;
  /** The space around the plot. The default is `FLOW_INSET`. */
  readonly inset?: Partial<ChartInset> | undefined;
  /** The width of a node. The default is `FLOW_NODE_WIDTH`. */
  readonly nodeWidth?: number | undefined;
  /** The space between two nodes of one column. The default is `FLOW_GAP`. A column with too many nodes gets less space. */
  readonly gap?: number | undefined;
  /** The count of the passes that change the sequence of the nodes to remove crossings. The default is 4. With 0, the nodes keep the sequence of `flowNames`. */
  readonly sweeps?: number | undefined;
}

/** The default size of the picture of a flow. */
const SIZE: ChartSize = { width: 640, height: 320 };

/** One item of a column for the sequence of the nodes: a node, or a point of a band that goes across the column. */
interface Item {
  /** The index of the node, or -1 for a point of a band. */
  readonly node: number;
  /** The items of the column before, with the amount of each band. */
  readonly back: { readonly item: Item; readonly amount: number }[];
  /** The items of the column after, with the amount of each band. */
  readonly ahead: { readonly item: Item; readonly amount: number }[];
}

/** This function gives the count of the pairs of bands that cross between each column and the column after it. */
function crossingsOf(layers: readonly (readonly Item[])[]): number {
  let count = 0;
  layers.forEach((layer, at) => {
    const after = layers[at + 1];
    if (after === undefined) return;
    const place = new Map(after.map((item, index) => [item, index]));
    const pairs = layer.flatMap((item, from) => item.ahead.map((one) => [from, place.get(one.item) ?? 0] as const));
    for (let a = 0; a < pairs.length; a += 1) {
      for (let b = a + 1; b < pairs.length; b += 1) {
        const [fa, ta] = pairs[a] ?? [0, 0];
        const [fb, tb] = pairs[b] ?? [0, 0];
        if ((fa - fb) * (ta - tb) < 0) count += 1;
      }
    }
  });
  return count;
}

/** This function sorts a column by the mean place of the items next to each item, with the amounts as weights. An item with no such item keeps its place. */
function sortBy(layer: readonly Item[], near: readonly Item[] | undefined, side: "back" | "ahead"): Item[] {
  const place = new Map((near ?? []).map((item, index) => [item, index]));
  const keys = layer.map((item, index) => {
    let sum = 0;
    let weight = 0;
    for (const { item: other, amount } of item[side]) {
      // A band of the amount 0 still pulls a little, so a node with only such bands has a place.
      const w = amount + 1e-9;
      sum += (place.get(other) ?? index) * w;
      weight += w;
    }
    return { item, key: weight === 0 ? index : sum / weight, index };
  });
  return keys.sort((a, b) => a.key - b.key || a.index - b.index).map(({ item }) => item);
}

/**
 * This function gives the model of a flow: the columns of the nodes, their heights, and the bands between them. The function needs no browser.
 *
 * A node is in the column after the longest path from a source. A node with no link out is in the last column.
 * The height of a node is the larger of the amounts that come in and go out. Each column has one scale.
 *
 * Passes sort each column by the mean place of the nodes next to each node. The model keeps the sequence with the fewest crossings.
 * The bands of a node go in the sequence of the nodes at their other ends. Thus two bands of one node do not cross at the node.
 *
 * Data with a fault gives an error with the faults, and no model. A loop is such a fault, so the function always ends.
 */
export function flowModel(data: FlowData, options: FlowOptions = {}): Result<FlowModel, readonly FlowFault[]> {
  const faults = checkFlow(data);
  if (faults.length > 0) return { tag: "err", error: faults };
  const size = options.size ?? SIZE;
  const names = flowNames(data);
  const id = new Map(names.map((name, at) => [name, at]));
  const ends = data.links.map((link) => ({ source: id.get(link.source) ?? 0, target: id.get(link.target) ?? 0, amount: link.amount }));
  const sums = names.map(() => ({ in: 0, out: 0 }));
  const next = names.map((): number[] => []);
  for (const end of ends) {
    (sums[end.source] ?? { out: 0 }).out += end.amount;
    (sums[end.target] ?? { in: 0 }).in += end.amount;
    next[end.source]?.push(end.target);
  }

  // The components come deepest first, so their reverse is a topological order. Data with no loop has one node in each component.
  const order = stronglyConnectedComponents(names.keys(), (node) => next[node] ?? [])
    .flat()
    .reverse();
  const column = names.map(() => 0);
  for (const node of order) for (const target of next[node] ?? []) column[target] = Math.max(column[target] ?? 0, (column[node] ?? 0) + 1);
  const last = Math.max(0, ...column);
  names.forEach((_, node) => {
    if ((next[node] ?? []).length === 0) column[node] = last;
  });

  // The columns of items: each node, and one point of a band in each column that the band goes across.
  const layers: Item[][] = Array.from({ length: last + 1 }, () => []);
  const items = names.map((_, node): Item => {
    const item: Item = { node, back: [], ahead: [] };
    layers[column[node] ?? 0]?.push(item);
    return item;
  });
  for (const end of ends) {
    let from = items[end.source];
    const to = items[end.target];
    if (from === undefined || to === undefined) continue;
    for (let at = (column[end.source] ?? 0) + 1; at <= (column[end.target] ?? 0); at += 1) {
      const item: Item = at === column[end.target] ? to : { node: -1, back: [], ahead: [] };
      if (item !== to) layers[at]?.push(item);
      from.ahead.push({ item, amount: end.amount });
      item.back.push({ item: from, amount: end.amount });
      from = item;
    }
  }

  let best = layers.map((layer) => [...layer]);
  let fewest = crossingsOf(best);
  let work = best;
  for (let sweep = 0; sweep < (options.sweeps ?? 4) && fewest > 0; sweep += 1) {
    const down = [...work];
    for (let at = 1; at < down.length; at += 1) down[at] = sortBy(down[at] ?? [], down[at - 1], "back");
    const up = [...down];
    for (let at = up.length - 2; at >= 0; at -= 1) up[at] = sortBy(up[at] ?? [], up[at + 1], "ahead");
    for (const pass of [down, up]) {
      const count = crossingsOf(pass);
      if (count < fewest) {
        fewest = count;
        best = pass.map((layer) => [...layer]);
      }
    }
    work = up;
  }
  const columns = best.map((layer) => layer.flatMap((item) => (item.node < 0 ? [] : [item.node])));

  const plot = plotOf(size, { ...FLOW_INSET, ...options.inset });
  const width = Math.min(options.nodeWidth ?? FLOW_NODE_WIDTH, plot.w / Math.max(1, last + 1));
  const most = Math.max(1, ...columns.map((list) => list.length));
  const gap = most > 1 ? Math.min(options.gap ?? FLOW_GAP, plot.h / 2 / (most - 1)) : 0;
  const value = (node: number): number => Math.max(sums[node]?.in ?? 0, sums[node]?.out ?? 0);
  const scales = columns.flatMap((list) => {
    const total = list.reduce((sum, node) => sum + value(node), 0);
    return total > 0 ? [(plot.h - gap * (list.length - 1)) / total] : [];
  });
  const scale = Math.max(0, Math.min(Infinity, ...scales));
  const k = Number.isFinite(scale) ? scale : 0;
  const step = last > 0 ? (plot.w - width) / last : 0;

  const boxes: Rect[] = names.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  columns.forEach((list, at) => {
    const total = list.reduce((sum, node) => sum + value(node) * k, 0) + gap * Math.max(0, list.length - 1);
    let y = plot.y + Math.max(0, (plot.h - total) / 2);
    for (const node of list) {
      boxes[node] = { x: plot.x + at * step, y, w: width, h: value(node) * k };
      y += value(node) * k + gap;
    }
  });
  const nodes = names.map((name, node): FlowNode => ({ name, column: column[node] ?? 0, in: sums[node]?.in ?? 0, out: sums[node]?.out ?? 0, value: value(node), box: boxes[node] ?? { x: 0, y: 0, w: 0, h: 0 } }));

  // The bands of a node go in the sequence of the middles of the nodes at their other ends, then in the sequence of the data.
  const middle = (node: number): number => (boxes[node]?.y ?? 0) + (boxes[node]?.h ?? 0) / 2;
  const tops = ends.map(() => ({ y0: 0, y1: 0 }));
  const stack = (side: "source" | "target"): void => {
    const other = side === "source" ? "target" : "source";
    const used = names.map((_, node) => boxes[node]?.y ?? 0);
    const sorted = ends.map((end, index) => ({ end, index })).sort((a, b) => middle(a.end[other]) - middle(b.end[other]) || a.index - b.index);
    for (const { end, index } of sorted) {
      const top = used[end[side]] ?? 0;
      (tops[index] ?? { y0: 0, y1: 0 })[side === "source" ? "y0" : "y1"] = top;
      used[end[side]] = top + end.amount * k;
    }
  };
  stack("source");
  stack("target");
  const bands = ends.map((end, index): FlowBand => {
    const from = boxes[end.source] ?? { x: 0, w: 0 };
    return { index, source: end.source, target: end.target, amount: end.amount, width: end.amount * k, x0: from.x + from.w, x1: boxes[end.target]?.x ?? 0, y0: tops[index]?.y0 ?? 0, y1: tops[index]?.y1 ?? 0 };
  });
  return { tag: "ok", value: { size, nodes, columns, bands, scale: k, crossings: fewest } };
}

/** This function gives the `y` of the top of a band at the part `t` of its way. `t` is 0 at the source and 1 at the target. */
const topAt = (band: FlowBand, t: number): number => band.y0 + (band.y1 - band.y0) * t * t * (3 - 2 * t);

/** This function gives the `x` of a band at the part `t` of its way. The curve of the band has its two control points at the middle of the way. */
const xAt = (band: FlowBand, t: number): number => band.x0 + (band.x1 - band.x0) * (1.5 * t * (1 - t) + t * t * t);

/** The least width of the path of a band, in CSS pixels, so a person sees a band of a small amount. */
const THIN = 1;

/** This function gives the path of a band: a curve from its source to its target, with its width. */
export function flowBandPath(band: FlowBand): string {
  const w = Math.max(THIN, band.width);
  const m = (band.x0 + band.x1) / 2;
  const n = (value: number): string => String(Math.round(value * 10) / 10);
  return `M${n(band.x0)} ${n(band.y0)}C${n(m)} ${n(band.y0)} ${n(m)} ${n(band.y1)} ${n(band.x1)} ${n(band.y1)}V${n(band.y1 + w)}C${n(m)} ${n(band.y1 + w)} ${n(m)} ${n(band.y0 + w)} ${n(band.x0)} ${n(band.y0 + w)}Z`;
}

/** The distance, in CSS pixels, at which a pointer near a band or a node finds it. A thin band is thus not too small for a finger. */
const SLACK = 3;

/**
 * This function gives the index of the band at a point of the picture, or `undefined` for a point with no band.
 * Where two bands overlap, the band with its middle nearest to the point wins.
 */
export function flowBandAt(model: FlowModel, point: Point): number | undefined {
  let found: number | undefined;
  let distance = Infinity;
  for (const band of model.bands) {
    if (point.x < band.x0 || point.x > band.x1 || band.x1 <= band.x0) continue;
    // The `x` of the curve grows with `t`, so a search by halves finds the `t` of the point.
    let lo = 0;
    let hi = 1;
    for (let pass = 0; pass < 24; pass += 1) {
      const t = (lo + hi) / 2;
      if (xAt(band, t) < point.x) lo = t;
      else hi = t;
    }
    const top = topAt(band, (lo + hi) / 2);
    const w = Math.max(THIN, band.width);
    const far = Math.abs(point.y - (top + w / 2)) - w / 2;
    if (far <= SLACK && far < distance) {
      distance = far;
      found = band.index;
    }
  }
  return found;
}

/** This function gives the index of the node at a point of the picture, or `undefined` for a point with no node. */
export function flowNodeAt(model: FlowModel, point: Point): number | undefined {
  const at = model.nodes.findIndex(({ box }) => point.x >= box.x - SLACK && point.x <= box.x + box.w + SLACK && point.y >= box.y - SLACK && point.y <= box.y + Math.max(THIN, box.h) + SLACK);
  return at < 0 ? undefined : at;
}

/** The words of a flow. A page in a different language gives its own words. */
export interface FlowWords extends ChartWords {
  /** This function gives the text of one link, from the texts of its source, its target and its amount. */
  readonly link: (source: string, target: string, amount: string) => string;
  /** This function gives the chart as one text, from the counts of the sources and of the targets and the text of the total. */
  readonly summary: (sources: number, targets: number, total: string) => string;
}

/** The English words of a flow. */
export const FLOW_WORDS: FlowWords = {
  ...CHART_WORDS,
  link: (source, target, amount) => `${source} to ${target}: ${amount}`,
  summary: (sources, targets, total) => `${total} goes from ${String(sources)} ${sources === 1 ? "source" : "sources"} to ${String(targets)} ${targets === 1 ? "target" : "targets"}.`,
};

/**
 * This function gives the function of the text of an amount. With no `format`, a text has the decimals that the amounts need.
 * The flow keeps no unit: a page gives a `format` for a unit, for example "$1.2M".
 */
export function flowFormat(data: FlowData, format?: (amount: number) => string): (amount: number) => string {
  if (format !== undefined) return format;
  const axis = niceAxis(0, Math.max(0, ...data.links.map((link) => (Number.isFinite(link.amount) ? link.amount : 0))));
  return (amount) => valueText(axis, amount);
}

/** This function gives the text of each link, for the readout, the slider and a screen reader. The index of a text is the index of its link. */
export function flowLinkTexts(data: FlowData, format?: (amount: number) => string, words: FlowWords = FLOW_WORDS): readonly string[] {
  const text = flowFormat(data, format);
  return data.links.map((link) => words.link(link.source, link.target, text(link.amount)));
}

/** This function gives the chart as one text, for a person who does not see it. The text has the counts of the sources and targets, and the total. */
export function flowText(model: FlowModel, format: (amount: number) => string, words: FlowWords = FLOW_WORDS): string {
  // A node with no link in is in the first column, and a node with no link out is in the last column.
  const sources = model.columns[0] ?? [];
  const total = sources.reduce((sum, node) => sum + (model.nodes[node]?.out ?? 0), 0);
  return words.summary(sources.length, model.columns[model.columns.length - 1]?.length ?? 0, format(total));
}

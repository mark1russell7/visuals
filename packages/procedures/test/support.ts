// The cases of the tests of the procedures. No entry of the package imports this file.

/** A text that no signal has: the telemetry has no text of the data of a chart. */
export const PRIVATE_TEXT = "Private name 7f3c";

const DAY = 86_400_000;

/** One case for each procedure: a good input, the counts that its span has, and an input that the procedure refuses. */
export interface ChartsCase {
  readonly name: "table" | "line" | "lanes" | "workLanes" | "fan" | "queue" | "rhythm" | "heat" | "rollout" | "dag" | "dagSpread" | "dots" | "edgeTower" | "flow" | "held" | "fit" | "terrain" | "waves" | "window" | "workGraph";
  readonly input: object;
  readonly counts: Readonly<Record<string, number>>;
  readonly refused: object;
  /** The value of the input that no signal has. The default is `PRIVATE_TEXT`. An input with no text has a private amount. */
  readonly secret?: string;
}

/** An amount that no signal has: the telemetry has no value of a held bar. */
export const PRIVATE_AMOUNT = 4321.987;

export const CASES: readonly ChartsCase[] = [
  {
    name: "rollout",
    input: { rollout: { policies: [{ id: "hold", name: PRIVATE_TEXT, delay: [1, 1], wait: [10, 30] }, { id: "fill", name: "Fill", delay: [5, 9], wait: [2, 2] }] }, weight: 1 },
    counts: { "visuals.charts.policies": 2, "visuals.charts.rows": 2, "visuals.charts.faults": 0 },
    refused: { rollout: { policies: [] } },
  },
  {
    name: "dag",
    input: { dag: { tasks: [{ id: "core", name: PRIVATE_TEXT }, { id: "ship", name: "Ship", deps: ["core"] }], finish: [{ workers: 1, p10: 2, p50: 3, p90: 4, critical: { core: 1, ship: 1 } }] } },
    counts: { "visuals.charts.tasks": 2, "visuals.charts.paths": 1, "visuals.charts.faults": 0 },
    refused: { dag: { tasks: [] } },
  },
  {
    name: "dagSpread",
    input: { workers: 2, runs: [{ end: 10, critical: ["core", "ship"] }, { end: 12, critical: ["core"] }, { end: null, critical: [PRIVATE_TEXT] }], bins: 4 },
    counts: { "visuals.charts.runs": 3, "visuals.charts.bins": 4 },
    refused: { workers: 0, runs: [] },
  },
  {
    name: "dots",
    input: { dots: { rows: [{ name: PRIVATE_TEXT, median: 3 }, { name: "Long", mark: 9 }], dots: [{ value: 2, label: PRIVATE_TEXT }, { value: 4, open: true }, { value: 8, row: 1 }] }, width: 640, floor: 0 },
    counts: { "visuals.charts.points": 3, "visuals.charts.rows": 3, "visuals.charts.faults": 0 },
    refused: { dots: { dots: [{ value: "two" }] } },
  },
  {
    name: "waves",
    input: { waves: { signals: [{ name: PRIVATE_TEXT, unit: "%", points: [{ time: 0, value: 20 }, { time: 1000, value: 95 }], limit: { near: 70, over: 90 }, zero: true }, { name: "Fan", points: [] }] }, size: { width: 120, height: 30 } },
    counts: { "visuals.charts.points": 2, "visuals.charts.rows": 2, "visuals.charts.faults": 0 },
    refused: { waves: { signals: [{ name: "Fan", points: [{ time: 0, value: "hot" }] }] } },
  },
  {
    name: "terrain",
    input: {
      terrain: { rows: [{ id: "a", label: PRIVATE_TEXT, limit: 4 }, { id: "b", label: "Build" }], columns: [{ id: 0, label: "14:00" }, { id: 1, label: "15:00" }], cells: [{ row: "a", column: 0, value: 3 }, { row: "a", column: 1, value: 5 }, { row: "b", column: 0, value: 2 }], unit: "GB" },
      colors: { steps: ["#123", "#456"], near: "#fa0", over: "#f00", plate: "#333", limit: "#fff" },
    },
    counts: { "visuals.charts.points": 3, "visuals.charts.rows": 2, "visuals.charts.faults": 0 },
    refused: { terrain: { rows: [], columns: [], cells: [{ row: "a", column: 0, value: "high" }] } },
  },
  {
    name: "workGraph",
    input: {
      data: { nodes: [{ id: "a", label: PRIVATE_TEXT }, { id: "b" }, { id: "c" }], edges: [{ source: "a", target: "b" }, { source: "b", target: "c" }] },
      colors: { block: "#123", route: "#456", text: "#fff" },
    },
    counts: { "visuals.charts.points": 5, "visuals.charts.rows": 3, "visuals.charts.faults": 0 },
    refused: { data: { nodes: [{ id: {} }], edges: [] } },
  },
  {
    name: "edgeTower",
    input: {
      data: { nodes: [{ id: "a", label: PRIVATE_TEXT, group: "Store" }, { id: "b", group: "Store" }, { id: "c" }], edges: [{ id: "e2", source: "c", target: "b" }, { id: "e1", source: "a", target: "c", color: "#123" }, { id: "e3", source: "a", target: "b" }] },
      open: ["Store~c"],
      colors: { glass: "#123", frame: "#456", place: "#789", run: "#abc", text: "#ffffff" },
    },
    counts: { "visuals.charts.points": 6, "visuals.charts.rows": 2, "visuals.charts.faults": 1 },
    refused: { data: { nodes: [{ id: {} }], edges: [] } },
  },
  {
    name: "flow",
    input: { data: { links: [{ source: PRIVATE_TEXT, target: "Budget", amount: 70 }, { source: "Fees", target: "Budget", amount: 30 }, { source: "Budget", target: "Schools", amount: 100 }] } },
    counts: { "visuals.charts.links": 3, "visuals.charts.nodes": 4, "visuals.charts.crossings": 0, "visuals.charts.faults": 0 },
    refused: { data: { links: [{ source: "Taxes", target: "Budget", amount: "70" }] } },
  },
  {
    name: "table",
    input: { shape: "graph", data: { nodes: [{ id: "web", label: PRIVATE_TEXT }, { id: "db" }], edges: [{ source: "web", target: "db", weight: 3 }] } },
    counts: { "visuals.charts.parts": 2, "visuals.charts.rows": 3, "visuals.charts.faults": 0 },
    refused: { data: {} },
  },
  {
    name: "lanes",
    input: { data: { spans: [{ lane: PRIVATE_TEXT, start: 0, end: DAY, label: PRIVATE_TEXT }, { lane: "Small room", start: DAY / 2, end: 2 * DAY }, { lane: PRIVATE_TEXT, start: DAY, end: 3 * DAY }] } },
    counts: { "visuals.charts.spans": 3, "visuals.charts.lanes": 2, "visuals.charts.rows": 3, "visuals.charts.faults": 0 },
    refused: { data: { spans: [{ lane: "Hall", start: "today", end: 1 }] } },
  },
  {
    name: "workLanes",
    input: {
      lanes: {
        lanes: [
          { name: PRIVATE_TEXT, capacity: 4, bars: [{ name: "Build", start: 0, end: 10, size: 3 }, { name: "Test", start: 5, end: 12, size: 2, planned: true, group: 1 }] },
          { name: "Disk", bars: [{ name: PRIVATE_TEXT, start: 2, end: 4 }] },
        ],
        groups: ["Now", "Next"],
        now: 3,
      },
      size: { width: 640, height: 300 },
    },
    counts: { "visuals.charts.lanes": 2, "visuals.charts.rows": 3, "visuals.charts.over": 1, "visuals.charts.faults": 0 },
    refused: { lanes: { lanes: [{ name: "Disk", bars: [{ name: "Build", start: 0, end: 1, weight: 2 }] }] } },
  },
  {
    name: "fan",
    input: {
      fan: { levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [1, 2, 3] }, { x: 1, values: [2, 4, 7] }], lines: [{ name: PRIVATE_TEXT, points: [{ x: 0, y: 2 }] }] },
      size: { width: 640, height: 300 },
    },
    counts: { "visuals.charts.points": 2, "visuals.charts.rows": 2, "visuals.charts.faults": 0 },
    refused: { fan: { levels: [0.5], steps: [{ x: 0, values: ["two"] }] } },
  },
  {
    name: "queue",
    input: { queue: { items: [{ name: PRIVATE_TEXT, wait: 40 }, { name: "Second", wait: 5, size: 3 }], aging: 30 }, size: { width: 640, height: 200 } },
    counts: { "visuals.charts.items": 2, "visuals.charts.rows": 2, "visuals.charts.faults": 0 },
    refused: { queue: { items: [{ name: "First", wait: "long" }] } },
  },
  {
    name: "rhythm",
    input: { rhythms: { parts: [{ name: PRIVATE_TEXT, beats: 3 }, { name: "Second", beats: 4 }], loop: 2 }, width: 640 },
    counts: { "visuals.charts.parts": 2, "visuals.charts.rows": 6, "visuals.charts.faults": 0 },
    refused: { rhythms: { parts: [{ name: "First", beats: "three" }] } },
  },
  {
    name: "heat",
    input: { data: { cells: [{ row: PRIVATE_TEXT, column: "Linux", value: 4 }, { row: PRIVATE_TEXT, column: "Windows", value: 9 }, { row: "Test", column: "Linux", value: 7 }] }, steps: 4 },
    counts: { "visuals.charts.items": 3, "visuals.charts.cells": 4, "visuals.charts.steps": 3, "visuals.charts.faults": 0 },
    refused: { data: { cells: [{ row: "Test", column: "Linux", value: "high" }] } },
  },
  {
    name: "held",
    input: { bars: [{ held: 2.1, need: 6, upTo: 4 }, { held: PRIVATE_AMOUNT, need: 12 }, { held: -1, need: 3 }] },
    counts: { "visuals.charts.bars": 3, "visuals.charts.short": 1, "visuals.charts.faults": 1 },
    refused: { bars: [{ held: "two", need: 6 }] },
    secret: String(PRIVATE_AMOUNT),
  },
  {
    name: "fit",
    input: { chips: [{ word: PRIVATE_TEXT, tone: "good" }, { word: "", tone: "warning" }, { word: "fits at idle", tone: "purple" }] },
    counts: { "visuals.charts.chips": 3, "visuals.charts.faults": 2 },
    refused: { chips: [{ word: "fits" }] },
  },
  {
    name: "window",
    input: { shape: "lanes", data: { spans: [{ lane: PRIVATE_TEXT, start: 0, end: DAY }, { lane: "Small room", start: 2 * DAY, end: 3 * DAY }] }, window: { from: 0, to: DAY } },
    counts: { "visuals.charts.rows": 2, "visuals.charts.kept": 1, "visuals.charts.faults": 0 },
    refused: { shape: "lanes", data: { spans: [] }, window: { from: "today", to: 1 } },
  },
  {
    name: "line",
    input: {
      data: { points: [{ series: PRIVATE_TEXT, time: 0, value: 3 }, { series: PRIVATE_TEXT, time: DAY, value: 5, lo: 4, hi: 6 }, { series: "Plan", time: DAY, value: 4 }] },
      references: [{ name: "Target", value: 4 }],
    },
    counts: { "visuals.charts.points": 3, "visuals.charts.rows": 2, "visuals.charts.faults": 0 },
    refused: { data: { points: [{ time: "today", value: 1 }] } },
  },
];

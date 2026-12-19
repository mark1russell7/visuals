// The cases of the tests of the procedures. No entry of the package imports this file.

/** A text that no signal has: the telemetry has no text of the data of a chart. */
export const PRIVATE_TEXT = "Private name 7f3c";

const DAY = 86_400_000;

/** One case for each procedure: a good input, the counts that its span has, and an input that the procedure refuses. */
export interface ChartsCase {
  readonly name: "table" | "line";
  readonly input: object;
  readonly counts: Readonly<Record<string, number>>;
  readonly refused: object;
}

export const CASES: readonly ChartsCase[] = [
  {
    name: "table",
    input: { shape: "graph", data: { nodes: [{ id: "web", label: PRIVATE_TEXT }, { id: "db" }], edges: [{ source: "web", target: "db", weight: 3 }] } },
    counts: { "visuals.charts.parts": 2, "visuals.charts.rows": 3, "visuals.charts.faults": 0 },
    refused: { data: {} },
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

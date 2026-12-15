/**
 * The component record of the line chart, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `time-series`. A row can have the fields `lo` and `hi` too: the ends of the band at its time.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const LINE_RECORD = {
  id: "chart.line",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Line chart",
  hint: "Values over time: one to three lines, the band around a line, and the difference of two lines.",
  icon: ["M4 4v16h16", "M7 15l4-5 4 3 5-7"],
  layer: "chart",
  order: 10,
  accepts: [{ shape: "time-series", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      zero: { type: "boolean", description: "With true, the axis of the values has the value 0." },
      floor: { type: "number", description: "The lowest value that the quantity can have, for example 0 for a count." },
      whole: { type: "boolean", description: "With true, each tick of the values is a whole number." },
      difference: {
        type: "array",
        items: { type: "string" },
        minItems: 2,
        maxItems: 2,
        uniqueItems: true,
        description: "The names of two series. The chart shows the first series minus the second series below the lines.",
      },
    },
  },
  actions: [
    {
      event: "pick",
      payload: { type: "object", additionalProperties: false, required: ["time"], properties: { time: { type: ["number", "null"] } } },
      says: "A person chose a time, in milliseconds, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/line.js", export: "mountLine" },
  fits: [
    { words: ["trend", "time", "history", "line"], weight: 3 },
    { words: ["forecast", "range", "band", "plan", "actual", "difference"], weight: 2 },
  ],
  preview: {
    props: { label: "The plan and the real progress", difference: ["Plan", "Actual"] },
    rows: {
      points: [
        { time: "2026-12-01", value: 10, series: "Plan", lo: 10, hi: 10 },
        { time: "2026-12-02", value: 20, series: "Plan", lo: 15, hi: 25 },
        { time: "2026-12-03", value: 30, series: "Plan", lo: 20, hi: 45 },
        { time: "2026-12-01", value: 10, series: "Actual" },
        { time: "2026-12-02", value: 16, series: "Actual" },
        { time: "2026-12-03", value: 24, series: "Actual" },
      ],
    },
  },
  tests: {
    fit: [{ props: {}, rows: { points: [{ time: "2026-12-01T10:00:00Z", value: 3 }] } }, { props: { zero: true, floor: 0, whole: true }, rows: { points: [{ time: 0, value: 1 }, { time: 60_000, value: 2 }] } }],
    misfit: [
      { props: {}, rows: { points: [{ time: "2026-12-01", value: "ten" }] }, field: "/rows/points/0/value" },
      { props: { difference: ["Plan"] }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/difference" },
      { props: { colour: "red" }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

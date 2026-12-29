/**
 * The component record of the line chart, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `time-series`. A row can have the fields `lo` and `hi` too: the ends of the band at its time.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const LINE_RECORD = {
  id: "chart.line",
  version: "1.4.0",
  kind: "chart",
  places: ["page"],
  title: "Line chart",
  hint: "Values over time: one to eight lines with a color, more lines in gray, lines with steps, the band around a line, the difference of two lines, dashed reference lines, and the titles of the axes.",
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
      references: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "value"],
          properties: {
            name: { type: "string", minLength: 1 },
            value: { type: "number" },
            alert: { type: "boolean", description: "With true, the line has the color of an alert." },
            tone: { enum: ["good", "warning", "serious", "critical"], description: "The tone of a line that is a level. It replaces the color of alert." },
          },
        },
        description: "The reference lines, for example a target and a limit. Each line is dashed, with its name at its end. A reference line is not a series.",
      },
      series: { type: "array", items: { type: "string", minLength: 1 }, maxItems: 8, uniqueItems: true, description: "The names of the series, in the sequence of their colors. A series keeps its color when a filter removes a different series." },
      dashed: { type: "array", items: { type: "string", minLength: 1 }, uniqueItems: true, description: "The names of the series with a dashed line, for example a plan." },
      muted: { type: "array", items: { type: "string", minLength: 1 }, uniqueItems: true, description: "The names of the series with a thin gray line. A chart has eight series with a color or fewer, and any count of muted series." },
      stepped: {
        anyOf: [{ type: "boolean" }, { type: "array", items: { type: "string", minLength: 1 }, uniqueItems: true }],
        description: "The names of the series with steps, or true for each series. The value of a point holds until the next point, for example a price.",
      },
      titles: {
        type: "object",
        additionalProperties: false,
        properties: { x: { type: "string", description: "The title of the axis of the times." }, y: { type: "string", description: "The title of the axis of the values." } },
        description: "The titles of the axes, with their units, for example Latency (ms). The table has them as its heads.",
      },
      times: {
        type: "object",
        additionalProperties: false,
        properties: { min: { type: "number" }, max: { type: "number" } },
        description: "The start and the end of the axis of the time, in milliseconds. A limit makes the axis longer, and it does not cut a point.",
      },
      values: {
        type: "object",
        additionalProperties: false,
        properties: { min: { type: "number" }, max: { type: "number" } },
        description: "The start and the end of the axis of the values. A limit makes the axis longer, and it does not cut a value.",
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
    { words: ["forecast", "range", "band", "plan", "actual", "difference", "target", "limit"], weight: 2 },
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
    fit: [
      { props: {}, rows: { points: [{ time: "2026-12-01T10:00:00Z", value: 3 }] } },
      { props: { zero: true, floor: 0, whole: true }, rows: { points: [{ time: 0, value: 1 }, { time: 60_000, value: 2 }] } },
      {
        props: { references: [{ name: "Target", value: 2 }, { name: "Limit", value: 4, alert: true }], dashed: ["Plan"], times: { max: 120_000 }, values: { max: 5 } },
        rows: { points: [{ time: 0, value: 1, series: "Plan" }, { time: 60_000, value: 2, series: "Plan" }, { time: 0, value: 1, series: "Actual" }] },
      },
      { props: { stepped: true, titles: { x: "Time (UTC)", y: "Price (USD)" } }, rows: { points: [{ time: 0, value: 10 }, { time: 60_000, value: 12 }] } },
      { props: { stepped: ["Price"] }, rows: { points: [{ time: 0, value: 10, series: "Price" }, { time: 60_000, value: 12, series: "Price" }] } },
      {
        props: { references: [{ name: "Slow", value: 3, tone: "warning" }], muted: ["Host 1"] },
        rows: { points: [{ time: 0, value: 1, series: "Host 1" }, { time: 0, value: 2, series: "Host 2" }] },
      },
    ],
    misfit: [
      { props: {}, rows: { points: [{ time: "2026-12-01", value: "ten" }] }, field: "/rows/points/0/value" },
      { props: { difference: ["Plan"] }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/difference" },
      { props: { colour: "red" }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/colour" },
      { props: { titles: { y: 5 } }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/titles/y" },
      { props: { references: [{ name: "Limit", value: "high" }] }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/references/0/value" },
      { props: { references: [{ name: "Slow", value: 3, tone: "red" }] }, rows: { points: [{ time: "2026-12-01", value: 1 }] }, field: "/props/references/0/tone" },
    ],
  },
} as const;

/**
 * The component record of the fan, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `time-series`. A series with the name `p10`, `p50` or `p90` is the quantile of that level.
 * Each other series is a line on top of the fan.
 *
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const FAN_RECORD = {
  id: "chart.fan",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Fan chart",
  hint: "A forecast of one quantity, with the ranges of its possible paths. Name the quantile series p10, p50 and p90.",
  icon: ["M4 4v16h16", "M5 13l6-2 9-6", "M11 11l9 7", "M5 13l6 0 9 1"],
  layer: "chart",
  order: 12,
  accepts: [{ shape: "time-series", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      zero: { type: "boolean", description: "With true, the axis of the values has the value 0." },
      floor: { type: "number", description: "The lowest value that the quantity can have. The axis does not start below it." },
      whole: { type: "boolean", description: "With true, each tick of the values is a whole number." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: { type: "object", additionalProperties: false, required: ["time"], properties: { time: { type: ["number", "null"] } } },
      says: "A person chose a time, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/fan.js", export: "mountFan" },
  fits: [
    { words: ["fan", "forecast", "quantile", "quantiles", "percentile", "percentiles", "uncertainty"], weight: 3 },
    { words: ["future", "predict", "prediction", "range", "p90", "outlook"], weight: 2 },
  ],
  preview: {
    props: { label: "The jobs in the queue", floor: 0, whole: true },
    rows: {
      points: [
        { time: "2026-12-05T09:00:00Z", value: 4, series: "p10" },
        { time: "2026-12-05T09:00:00Z", value: 4, series: "p50" },
        { time: "2026-12-05T09:00:00Z", value: 4, series: "p90" },
        { time: "2026-12-05T09:05:00Z", value: 2, series: "p10" },
        { time: "2026-12-05T09:05:00Z", value: 5, series: "p50" },
        { time: "2026-12-05T09:05:00Z", value: 8, series: "p90" },
        { time: "2026-12-05T09:00:00Z", value: 4, series: "Real" },
        { time: "2026-12-05T09:05:00Z", value: 6, series: "Real" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { points: [{ time: "2026-12-05", value: 1 }] } },
      { props: { label: "Jobs", zero: true, floor: 0, whole: true }, rows: { points: [{ time: 0, value: 1, series: "p50" }, { time: 60_000, value: 2, series: "p50" }, { time: 0, value: 1, series: "Real" }] } },
    ],
    misfit: [
      { props: {}, rows: { points: [{ time: 0, value: "many" }] }, field: "/rows/points/0/value" },
      { props: {}, rows: { points: [{ time: "soon", value: 1 }] }, field: "/rows/points/0/time" },
      { props: { floor: "0" }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/floor" },
      { props: { colour: "red" }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

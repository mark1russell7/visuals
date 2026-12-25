/**
 * The component record of the dot plot, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `distribution`: each value is one run. The fields `row`, `label`, `track`, `open`, `out` and `href` of a value are optional.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const DOTS_RECORD = {
  id: "chart.dots",
  version: "1.1.0",
  kind: "chart",
  places: ["page"],
  title: "Dot plot",
  hint: "One dot for each run, in rows on one axis. A row can have its median, a band and a mark.",
  icon: ["M3 19h18", "M6 8h.01", "M9 8h.01", "M15 8h.01", "M8 14h.01", "M13 14h.01", "M18 14h.01"],
  layer: "chart",
  order: 51,
  accepts: [{ shape: "distribution", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      unit: { type: "string", minLength: 1, description: "The unit of the values, for example s." },
      min: { type: "number", description: "The start of the axis. A start above the lowest value is not used." },
      max: { type: "number", description: "The end of the axis. An end below the highest value is not used." },
      rows: {
        type: "array",
        description: "The rows with a parameter, in the order of the picture. A row that only a run names comes after them.",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 1, description: "The name of the row. A run names it in its field row." },
            note: { type: "string", description: "A short text at the end of the name line." },
            median: { type: "number", description: "The median of the row." },
            low: { type: "number", description: "The low end of the band. A band needs the two ends." },
            high: { type: "number", description: "The high end of the band." },
            mark: { type: "number", description: "One value with a line." },
            tracks: { type: "integer", minimum: 1, maximum: 64, description: "The count of the lines of the row. Each run then has a track." },
          },
        },
      },
      words: {
        type: "object",
        description: "The names of the parts in the legend.",
        additionalProperties: false,
        properties: {
          dot: { type: "string", minLength: 1, description: "The name of a full dot." },
          open: { type: "string", minLength: 1, description: "The name of a ring." },
          out: { type: "string", minLength: 1, description: "The name of a run out of its band." },
          median: { type: "string", minLength: 1, description: "The name of the median." },
          band: { type: "string", minLength: 1, description: "The name of the band." },
          mark: { type: "string", minLength: 1, description: "The name of the mark." },
        },
      },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["index", "row", "value"],
        properties: { index: { type: ["integer", "null"], minimum: 0 }, row: { type: ["string", "null"] }, value: { type: ["number", "null"] } },
      },
      says: "A person chose a run, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/dots.js", export: "mountDots" },
  fits: [
    { words: ["runs", "dots", "distribution", "samples", "spread"], weight: 3 },
    { words: ["median", "repeats", "trials", "measured", "predicted"], weight: 2 },
  ],
  preview: {
    props: {
      label: "The time to find a failure, for each run",
      unit: "s",
      min: 0,
      rows: [
        { name: "Short time-out", note: "4 of 5", median: 1.8, low: 1.2, high: 2.4 },
        { name: "Long time-out", note: "4 of 4", median: 5.2, low: 4, high: 6, mark: 5 },
      ],
      words: { dot: "Found", open: "Not found", band: "Predicted" },
    },
    rows: {
      values: [
        { row: "Short time-out", label: "Run 1", value: 1.4 },
        { row: "Short time-out", label: "Run 2", value: 1.8 },
        { row: "Short time-out", label: "Run 3", value: 1.9 },
        { row: "Short time-out", label: "Run 4", value: 2.2 },
        { row: "Short time-out", label: "Run 5", value: 3.4, open: true },
        { row: "Long time-out", label: "Run 1", value: 4.6 },
        { row: "Long time-out", label: "Run 2", value: 5.1 },
        { row: "Long time-out", label: "Run 3", value: 5.3 },
        { row: "Long time-out", label: "Run 4", value: 6.8, out: true, href: "#run-4" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { values: [{ value: 3 }] } },
      { props: { rows: [{ name: "A", tracks: 2 }] }, rows: { values: [{ value: 1, row: "A", track: 0 }, { value: 2, row: "A", track: 1 }, { value: 2, row: "B" }] } },
    ],
    misfit: [
      { props: {}, rows: { values: [{ value: "slow" }] }, field: "/rows/values/0/value" },
      { props: { rows: [{ median: 1 }] }, rows: { values: [{ value: 1 }] }, field: "/props/rows/0/name" },
      { props: { rows: [{ name: "A", tracks: 0 }] }, rows: { values: [{ value: 1 }] }, field: "/props/rows/0/tracks" },
      { props: { min: "zero" }, rows: { values: [{ value: 1 }] }, field: "/props/min" },
      { props: { colour: "red" }, rows: { values: [{ value: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

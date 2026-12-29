/**
 * The component record of the bar chart, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `categories`. A row can have the field `series` too: the name of its series.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const BARS_RECORD = {
  id: "chart.bars",
  version: "1.3.0",
  kind: "chart",
  places: ["page"],
  title: "Bar chart",
  hint: "One value for each name, as a bar. The names are side by side, in groups or in stacks.",
  icon: ["M4 4v16h16", "M8 16v-5", "M12 16V7", "M16 16v-3"],
  layer: "chart",
  order: 20,
  accepts: [{ shape: "categories", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      stacked: { type: "boolean", description: "With true, the bars of one name are one on top of the other." },
      limit: { type: "integer", minimum: 2, description: "The largest count of names with a bar. One last bar has the sum of the other names. The default is 12." },
      sort: { enum: ["data", "value"], description: "The sequence of the names: the sequence of the data, or the largest value first." },
      direction: { enum: ["auto", "up", "flat"], description: "The direction of the bars. With auto, the bars go up when each column and its name fit. If not, they are flat." },
      whole: { type: "boolean", description: "With true, each tick of the values is a whole number." },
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
        description: "The reference lines across the bars, for example a target and a limit. Each line is dashed, with its name at its end.",
      },
      marked: { type: "string", minLength: 1, description: "The name of the marked bar. The other bars have less color." },
      notes: { type: "object", additionalProperties: { type: "string" }, description: "A note for each name. The readout, the table and the text for a screen reader show it." },
      values: {
        type: "object",
        additionalProperties: false,
        properties: { min: { type: "number" }, max: { type: "number" } },
        description: "The start and the end of the axis of the values. A limit makes the axis longer, and it does not cut a bar.",
      },
      titles: {
        type: "object",
        additionalProperties: false,
        properties: { x: { type: "string", description: "The title of the axis of the names." }, y: { type: "string", description: "The title of the axis of the values." } },
        description: "The titles of the axes, with their units, for example Latency (ms). The table has them as its heads.",
      },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["names", "series"],
        properties: { names: { type: ["array", "null"], items: { type: "string" } }, series: { type: ["string", "null"] } },
      },
      says: "A person chose a bar, or left the chart.",
    },
    {
      event: "select",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["names", "series"],
        properties: { names: { type: "array", items: { type: "string" } }, series: { type: ["string", "null"] } },
      },
      says: "A person selected a bar with a click, or with the key Enter or Space.",
    },
  ],
  module: { href: "/shared/visuals/charts/bars.js", export: "mountBars" },
  fits: [
    { words: ["compare", "bar", "category", "categories", "count"], weight: 3 },
    { words: ["largest", "most", "rank", "share", "group", "stack"], weight: 2 },
  ],
  preview: {
    props: { label: "The jobs of each step", whole: true },
    rows: {
      items: [
        { name: "Build", value: 12, series: "Linux" },
        { name: "Test", value: 30, series: "Linux" },
        { name: "Docs", value: 7, series: "Linux" },
        { name: "Build", value: 8, series: "Windows" },
        { name: "Test", value: 21, series: "Windows" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { items: [{ name: "Build", value: 3 }] } },
      { props: { stacked: true, limit: 5, sort: "value", direction: "flat", whole: true }, rows: { items: [{ name: "Build", value: 3, series: "Linux" }, { name: "Build", value: 4, series: "Windows" }] } },
      {
        props: { references: [{ name: "Target", value: 5 }, { name: "Limit", value: 8, alert: true }], marked: "Test", notes: { Test: "Two runs" }, values: { max: 10 } },
        rows: { items: [{ name: "Build", value: 3 }, { name: "Test", value: 6 }] },
      },
    ],
    misfit: [
      { props: {}, rows: { items: [{ name: "Build", value: "three" }] }, field: "/rows/items/0/value" },
      { props: { limit: 1 }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/limit" },
      { props: { direction: "down" }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/direction" },
      { props: { colour: "red" }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/colour" },
      { props: { notes: { Build: 3 } }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/notes/Build" },
    ],
  },
} as const;

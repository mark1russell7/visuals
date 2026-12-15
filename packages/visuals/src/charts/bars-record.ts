/**
 * The component record of the bar chart, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `categories`. A row can have the field `series` too: the name of its series.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const BARS_RECORD = {
  id: "chart.bars",
  version: "1.0.0",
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
      direction: { enum: ["auto", "up", "flat"], description: "The direction of the bars. With auto, the bars are flat on a narrow chart, and where a name does not fit." },
      whole: { type: "boolean", description: "With true, each tick of the values is a whole number." },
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
    ],
    misfit: [
      { props: {}, rows: { items: [{ name: "Build", value: "three" }] }, field: "/rows/items/0/value" },
      { props: { limit: 1 }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/limit" },
      { props: { direction: "down" }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/direction" },
      { props: { colour: "red" }, rows: { items: [{ name: "Build", value: 3 }] }, field: "/props/colour" },
    ],
  },
} as const;

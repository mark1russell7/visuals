/**
 * The component record of the heat map, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `matrix`: one value for each pair of a row and a column. A group by two columns of a table gives this shape.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const HEAT_RECORD = {
  id: "chart.heat",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Heat map",
  hint: "One value for each pair of a row and a column, as the color of a cell. A legend tells the range of each color.",
  icon: ["M4 4h16v16H4z", "M4 10h16", "M4 15h16", "M10 4v16", "M15 4v16"],
  layer: "chart",
  order: 30,
  accepts: [{ shape: "matrix", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      steps: { type: "integer", minimum: 2, maximum: 6, description: "The count of the steps of the color scale. The scale has this count or one more. The default is 5." },
      whole: { type: "boolean", description: "With true, the end of each step is a whole number." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["row", "column"],
        properties: { row: { type: ["string", "null"] }, column: { type: ["string", "null"] } },
      },
      says: "A person chose a cell, or left the chart.",
    },
    {
      event: "select",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["row", "column"],
        properties: { row: { type: "string" }, column: { type: "string" } },
      },
      says: "A person selected a cell with a click, or with the key Enter or Space.",
    },
  ],
  module: { href: "/shared/visuals/charts/heat.js", export: "mountHeat" },
  fits: [
    { words: ["heat", "matrix", "grid", "pair", "cross"], weight: 3 },
    { words: ["row", "column", "hour", "day", "density", "pattern"], weight: 2 },
  ],
  preview: {
    props: { label: "Jobs of each step on each system", whole: true },
    rows: {
      cells: [
        { row: "Build", column: "Linux", value: 42 },
        { row: "Build", column: "Windows", value: 21 },
        { row: "Test", column: "Linux", value: 64 },
        { row: "Test", column: "Windows", value: 33 },
        { row: "Docs", column: "Linux", value: 12 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { cells: [{ row: "Mon", column: "09:00", value: 3 }] } },
      { props: { label: "Jobs", steps: 3, whole: true }, rows: { cells: [{ row: "Mon", column: "09:00", value: 3 }, { row: "Tue", column: "09:00", value: 7 }] } },
    ],
    misfit: [
      { props: {}, rows: { cells: [{ row: "Mon", column: "09:00", value: "three" }] }, field: "/rows/cells/0/value" },
      { props: { steps: 1 }, rows: { cells: [{ row: "Mon", column: "09:00", value: 3 }] }, field: "/props/steps" },
      { props: { steps: 9 }, rows: { cells: [{ row: "Mon", column: "09:00", value: 3 }] }, field: "/props/steps" },
      { props: { colour: "red" }, rows: { cells: [{ row: "Mon", column: "09:00", value: 3 }] }, field: "/props/colour" },
    ],
  },
} as const;

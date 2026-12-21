/**
 * The component record of the held bars, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `figures`: one bar for each figure. The value is the held amount, and `hi` is the best case.
 * The need of a bar is the field `need` of its row, or the prop `need`.
 *
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const HELD_RECORD = {
  id: "chart.held",
  version: "1.0.0",
  kind: "figures",
  places: ["page"],
  title: "Held against need",
  hint: "The amount that you hold against the amount that you need, as one thin bar with its gap.",
  icon: ["M3 9h18v6H3z", "M4 10h9v4H4z", "M17 6v12"],
  layer: "chart",
  order: 72,
  accepts: [{ shape: "figures", min: 1, max: 6 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      need: { type: "number", minimum: 0, description: "The amount that a person needs, for each row with no need." },
    },
  },
  actions: [],
  module: { href: "/shared/visuals/charts/held.js", export: "mountHeld" },
  fits: [
    { words: ["held", "need", "needs", "short", "shortfall", "spare", "enough"], weight: 3 },
    { words: ["stock", "supply", "reserve", "cover", "gap", "endurance"], weight: 2 },
  ],
  preview: {
    props: { label: "The days that the stores last", need: 14 },
    rows: {
      figures: [
        { label: "Water", value: 9, hi: 12, unit: "days" },
        { label: "Food", value: 20, unit: "days" },
      ],
    },
  },
  tests: {
    fit: [
      { props: { need: 8 }, rows: { figures: [{ label: "Battery", value: 3.5 }] } },
      { props: { label: "Stores" }, rows: { figures: [{ label: "Water", value: 3, need: 5, hi: 4, unit: "days" }] } },
    ],
    misfit: [
      { props: {}, rows: { figures: [{ label: "Water", value: "a little" }] }, field: "/rows/figures/0/value" },
      { props: {}, rows: { figures: [{ value: 3 }] }, field: "/rows/figures/0/label" },
      { props: { need: -1 }, rows: { figures: [{ label: "Water", value: 3 }] }, field: "/props/need" },
      { props: { colour: "red" }, rows: { figures: [{ label: "Water", value: 3 }] }, field: "/props/colour" },
    ],
  },
} as const;

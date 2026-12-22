/**
 * The component record of the range cards, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `options`: one card for each option. Each measure is one range from `lo` to `hi`, with `value` in the middle.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const RANGES_RECORD = {
  id: "chart.ranges",
  version: "1.1.0",
  kind: "cards",
  places: ["page"],
  title: "Range cards",
  hint: "One small card for each choice, with a bar for the range of each measure on one shared axis.",
  icon: ["M3 4h8v7H3z", "M13 4h8v7h-8z", "M3 13h8v7H3z", "M13 13h8v7h-8z", "M5 8h4", "M15 8h3"],
  layer: "chart",
  order: 52,
  accepts: [{ shape: "options", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      log: { type: "array", items: { type: "string", minLength: 1 }, uniqueItems: true, description: "The names of the measures with a log axis, for values across many powers of 10. Each other measure has a linear axis." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: ["string", "number", "null"] } } },
      says: "A person chose a card, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/ranges.js", export: "mountRanges" },
  fits: [
    { words: ["range", "ranges", "spread", "compare", "percentile", "percentiles"], weight: 3 },
    { words: ["interval", "low", "high", "cards", "options"], weight: 2 },
  ],
  preview: {
    props: { label: "The wait and the run time of each level" },
    rows: {
      options: [
        { id: "high", title: "High", summary: "The level of the urgent work." },
        { id: "low", title: "Low" },
      ],
      measures: [
        { option: "high", name: "Wait", value: 4, lo: 1, hi: 9, unit: "min" },
        { option: "high", name: "Run", value: 8, lo: 5, hi: 14, unit: "min" },
        { option: "low", name: "Wait", value: 22, lo: 8, hi: 61, unit: "min" },
        { option: "low", name: "Run", value: 7, lo: 4, hi: 12, unit: "min" },
      ],
      recommended: [{ option: "high" }],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { options: [{ id: "a", title: "A" }] } },
      { props: { label: "Cost", log: ["Cost"] }, rows: { options: [{ id: 1, title: "A" }, { id: 2, title: "B" }], measures: [{ option: 1, name: "Cost", value: 3 }, { option: 2, name: "Cost", value: 4, lo: 2, hi: 9 }] } },
    ],
    misfit: [
      { props: {}, rows: { options: [{ id: "a", title: "A" }], measures: [{ option: "a", name: "Cost", value: "high" }] }, field: "/rows/measures/0/value" },
      { props: {}, rows: { options: [{ id: "a", title: "A" }], measures: [{ option: "a", name: "Cost", value: 1, lo: 5, hi: 2 }] }, field: "/rows/measures/0/hi" },
      { props: {}, rows: { options: [{ id: "a", title: "A" }], measures: [{ option: "b", name: "Cost", value: 1 }] }, field: "/rows/measures/0/option" },
      { props: { log: [""] }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/log/0" },
      { props: { label: "" }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/label" },
      { props: { colour: "red" }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/colour" },
    ],
  },
} as const;

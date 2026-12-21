/**
 * The component record of the fit chips, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `sequence`: the title of a row is the word of its chip, and the state is its tone.
 * The tones are `good`, `warning`, `serious`, `critical` and `unknown`.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const CHIPS_RECORD = {
  id: "chart.chips",
  version: "1.0.0",
  kind: "figures",
  places: ["page"],
  title: "Fit chips",
  hint: "One word for each fit, with a sign for its tone: good, warning, serious, critical or unknown.",
  icon: ["M3 8h8v8H3z", "M5 12l2 2 3-4", "M13 8h8v8h-8z", "M17 10v3", "M17 15h0"],
  layer: "chart",
  order: 74,
  accepts: [{ shape: "sequence", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the list for a person who does not see it." },
    },
  },
  actions: [],
  module: { href: "/shared/visuals/charts/chips.js", export: "mountChips" },
  fits: [
    { words: ["chip", "chips", "fit", "fits", "tone", "badge", "badges"], weight: 3 },
    { words: ["verdict", "status", "pass", "fail", "health"], weight: 2 },
  ],
  preview: {
    props: { label: "The fit of each model on this computer" },
    rows: {
      items: [
        { title: "fits at idle", state: "good" },
        { title: "fits with care", state: "warning" },
        { title: "does not fit", state: "critical" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { items: [{ title: "fits" }] } },
      { props: { label: "Models" }, rows: { items: [{ title: "fits", state: "good" }, { title: "tight", state: "serious" }] } },
    ],
    misfit: [
      { props: {}, rows: { items: [{ state: "good" }] }, field: "/rows/items/0/title" },
      { props: {}, rows: { items: [{ title: "fits", state: 3 }] }, field: "/rows/items/0/state" },
      { props: { label: "" }, rows: { items: [{ title: "fits" }] }, field: "/props/label" },
      { props: { colour: "red" }, rows: { items: [{ title: "fits" }] }, field: "/props/colour" },
    ],
  },
} as const;

/**
 * The component record of the flow chart, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `flow`: amounts that go from a source to a target.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const FLOW_RECORD = {
  id: "chart.flow",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Flow chart",
  hint: "Amounts that go from sources to targets, as bands between columns of nodes. The width of a band is its amount.",
  icon: ["M4 5h2v6H4z", "M18 4h2v4h-2z", "M18 12h2v8h-2z", "M6 7c6 0 6-1 12-1", "M6 10c6 0 6 6 12 6"],
  layer: "chart",
  order: 40,
  accepts: [{ shape: "flow", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["source", "target", "amount"],
        properties: { source: { type: ["string", "null"] }, target: { type: ["string", "null"] }, amount: { type: ["number", "null"] } },
      },
      says: "A person chose a band, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/flow.js", export: "mountFlow" },
  fits: [
    { words: ["flow", "source", "target", "budget", "where"], weight: 3 },
    { words: ["sankey", "transfer", "split", "use", "spend"], weight: 2 },
  ],
  preview: {
    props: { label: "The budget by source and use" },
    rows: {
      links: [
        { source: "Taxes", target: "Budget", amount: 70 },
        { source: "Fees", target: "Budget", amount: 30 },
        { source: "Budget", target: "Schools", amount: 45 },
        { source: "Budget", target: "Roads", amount: 35 },
        { source: "Budget", target: "Parks", amount: 20 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { links: [{ source: "Taxes", target: "Schools", amount: 3 }] } },
      { props: { label: "Money" }, rows: { links: [{ source: "Taxes", target: "Budget", amount: 3 }, { source: "Budget", target: "Roads", amount: 0 }] } },
    ],
    misfit: [
      { props: {}, rows: { links: [{ source: "Taxes", target: "Schools", amount: "three" }] }, field: "/rows/links/0/amount" },
      { props: {}, rows: { links: [{ source: "Taxes", target: "Schools", amount: -1 }] }, field: "/rows/links/0/amount" },
      { props: { label: "" }, rows: { links: [{ source: "Taxes", target: "Schools", amount: 3 }] }, field: "/props/label" },
      { props: { colour: "red" }, rows: { links: [{ source: "Taxes", target: "Schools", amount: 3 }] }, field: "/props/colour" },
    ],
  },
} as const;

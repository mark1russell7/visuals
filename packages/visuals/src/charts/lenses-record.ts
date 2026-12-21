/**
 * The component record of the lens bar, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `options`: each choice is one lens, and its summary is the sentence of the lens.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const LENSES_RECORD = {
  id: "chart.lenses",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Lens bar",
  hint: "A row of named ways to read the same data. A person chooses one, and each view that shares the choice changes with it.",
  icon: ["M3 8h18v8H3z", "M9 8v8", "M15 8v8"],
  layer: "chart",
  order: 70,
  accepts: [{ shape: "options", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the bar for a person who does not see it." },
      lens: { type: "string", minLength: 1, description: "The id of the first chosen lens. The default is the first lens." },
    },
  },
  actions: [
    {
      event: "lens",
      payload: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: "string" } } },
      says: "A person chose a different lens.",
    },
  ],
  module: { href: "/shared/visuals/charts/lenses.js", export: "mountLensBar" },
  fits: [
    { words: ["lens", "lenses", "strategy", "strategies", "rule", "rules"], weight: 3 },
    { words: ["switch", "mode", "policy", "view", "order"], weight: 2 },
  ],
  preview: {
    props: { label: "The order of the queue" },
    rows: {
      options: [
        { id: "fifo", title: "Oldest first", summary: "The oldest job starts first." },
        { id: "sjf", title: "Shortest first", summary: "The shortest job starts first." },
        { id: "fair", title: "Fair share" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { options: [{ id: "a", title: "A" }] } },
      { props: { label: "Order", lens: "b" }, rows: { options: [{ id: "a", title: "A" }, { id: 2, title: "B", summary: "The second rule." }] } },
    ],
    misfit: [
      { props: {}, rows: { options: [{ id: "a" }] }, field: "/rows/options/0/title" },
      { props: { lens: "" }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/lens" },
      { props: { label: 3 }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/label" },
      { props: { colour: "red" }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/colour" },
    ],
  },
} as const;

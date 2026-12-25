/**
 * The component record of the table view, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `table`: records with any fields, one column for each field.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const TABLE_RECORD = {
  id: "chart.table",
  version: "1.1.0",
  kind: "table",
  places: ["page"],
  title: "Table",
  hint: "Records as rows, with one column for each field. A field with an address is a link.",
  icon: ["M4 5h16v14H4z", "M4 10h16", "M4 14.5h16", "M10 10v9"],
  layer: "chart",
  order: 90,
  accepts: [{ shape: "table", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the table for a person who does not see it." },
      sortable: { type: "boolean", description: "With true, the head of each column is a button that sorts the rows." },
      filterable: { type: "boolean", description: "With true, a field above the table keeps only the rows with each word of the field." },
      narrow: { enum: ["scroll", "cards"], description: "The layout in a narrow box. With cards, each row is a card with the name of each column." },
    },
  },
  actions: [],
  module: { href: "/shared/visuals/charts/table.js", export: "mountTable" },
  fits: [
    { words: ["table", "rows", "records", "columns", "list"], weight: 3 },
    { words: ["detail", "details", "raw", "each", "all"], weight: 2 },
  ],
  preview: {
    props: { label: "The builds of today", sortable: true, narrow: "cards" },
    rows: {
      rows: [
        { job: "Typecheck", minutes: 3, passed: true },
        { job: "Unit tests", minutes: 7, passed: false },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { rows: [{ a: 1 }] } },
      { props: { sortable: true, filterable: true }, rows: { rows: [{ a: 1 }, { a: 2 }] } },
      { props: { narrow: "cards", sortable: true }, rows: { rows: [{ job: "A", minutes: 3 }] } },
      { props: { label: "Jobs" }, rows: { rows: [{ name: "A", link: { href: "/a", text: "open" } }, { name: "B" }] } },
    ],
    misfit: [
      { props: {}, rows: { rows: [1] }, field: "/rows/rows/0" },
      { props: {}, rows: { rows: "none" }, field: "/rows/rows" },
      { props: { label: "" }, rows: { rows: [{ a: 1 }] }, field: "/props/label" },
      { props: { sortable: "yes" }, rows: { rows: [{ a: 1 }] }, field: "/props/sortable" },
      { props: { narrow: "list" }, rows: { rows: [{ a: 1 }] }, field: "/props/narrow" },
      { props: { colour: "red" }, rows: { rows: [{ a: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

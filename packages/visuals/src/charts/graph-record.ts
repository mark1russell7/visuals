/**
 * The component record of the graph view, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `graph`. The layout comes from `ireko`, and the routes from the router of the page.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const GRAPH_RECORD = {
  id: "chart.graph",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Graph",
  hint: "Nodes as boxes and edges as arrows that go around the boxes. A node with a state has a sign, for example a job that is done. Data that does not fit shows as a table.",
  icon: ["M4 4h6v4H4z", "M14 16h6v4h-6z", "M14 4h6v4h-6z", "M7 8v4h10v4", "M10 6h4"],
  layer: "chart",
  order: 60,
  accepts: [{ shape: "graph", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      direction: { enum: ["down", "right"], description: "The direction of the edges: down, or to the right. The default is down." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: ["string", "null"] } } },
      says: "A person chose a node with a click or with the slider.",
    },
  ],
  module: { href: "/shared/visuals/charts/graph.js", export: "mountGraph" },
  fits: [
    { words: ["graph", "network", "edge", "edges", "node", "nodes", "dependency", "dependencies"], weight: 3 },
    { words: ["route", "link", "links", "connect", "map", "depends"], weight: 2 },
  ],
  preview: {
    props: { label: "The services of the system" },
    rows: {
      nodes: [{ id: "web", label: "Web app" }, { id: "api", label: "API" }, { id: "db", label: "Database" }, { id: "queue", label: "Queue", state: "near its limit", tone: "warning" }, { id: "worker", label: "Worker", state: "down", tone: "critical" }],
      edges: [
        { source: "web", target: "api" },
        { source: "api", target: "db" },
        { source: "api", target: "queue" },
        { source: "queue", target: "worker" },
        { source: "worker", target: "db" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { nodes: [{ id: "a" }], edges: [] } },
      { props: { label: "Jobs", direction: "right" }, rows: { nodes: [{ id: "a", state: "done", tone: "good" }, { id: 2, label: "B" }], edges: [{ source: "a", target: 2, weight: 3 }] } },
    ],
    misfit: [
      { props: {}, rows: { nodes: [{ id: "a" }], edges: [{ source: "a", target: "z" }] }, field: "/rows/edges/0/target" },
      { props: { direction: "up" }, rows: { nodes: [{ id: "a" }], edges: [] }, field: "/props/direction" },
      { props: { colour: "red" }, rows: { nodes: [{ id: "a" }], edges: [] }, field: "/props/colour" },
    ],
  },
} as const;

/**
 * The component record of the tree view, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `tree`. A node with no parent is a root, and each root has its own tree.
 */
export const TREE_RECORD = {
  id: "chart.tree",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Tree",
  hint: "Each node as a box below its parent, with a line from the parent to each child. Data that does not fit shows as a table.",
  icon: ["M10 3h4v4h-4z", "M4 17h4v4H4z", "M16 17h4v4h-4z", "M12 7v5H6v5", "M12 12h6v5"],
  layer: "chart",
  order: 61,
  accepts: [{ shape: "tree", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      direction: { enum: ["down", "right"], description: "The direction of the edges: down, or to the right. The default is down." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: ["string", "null"] } } },
      says: "A person chose a node with a click or with the slider.",
    },
  ],
  module: { href: "/shared/visuals/charts/graph.js", export: "mountTree" },
  fits: [
    { words: ["tree", "hierarchy", "parent", "parents", "child", "children", "organization"], weight: 3 },
    { words: ["root", "branch", "nested", "outline", "under"], weight: 2 },
  ],
  preview: {
    props: { label: "The teams of the company" },
    rows: {
      nodes: [
        { id: "lead", label: "Lead" },
        { id: "web", label: "Web", parent: "lead" },
        { id: "data", label: "Data", parent: "lead" },
        { id: "ui", label: "UI", parent: "web" },
        { id: "api", label: "API", parent: "web" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { nodes: [{ id: "a" }] } },
      { props: { direction: "right" }, rows: { nodes: [{ id: "a" }, { id: "b", parent: "a", value: 2 }] } },
    ],
    misfit: [
      { props: {}, rows: { nodes: [{ id: "a", parent: "z" }] }, field: "/rows/nodes/0/parent" },
      { props: { direction: "left" }, rows: { nodes: [{ id: "a" }] }, field: "/props/direction" },
    ],
  },
} as const;

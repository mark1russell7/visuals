import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the work graph, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `graph` of splay: each node is a task, and the target of an edge waits for its source.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const WORK_GRAPH_SCENE_RECORD = {
  id: "scene.work-graph",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Work graph",
  hint: "The tasks of a graph as blocks. A higher block has more tasks that wait for it, and a chosen task shows them.",
  icon: ["M3 20v-5h5v5z","M10 20V8h5v12z","M17 20v-8h4v8z","M2 20h20"],
  layer: "scene",
  order: 175,
  accepts: [{ shape: "graph", min: 2 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      view: { enum: ["tilt", "flat"], description: "The first view: from the side, or from above. The default is tilt." },
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/work-graph.js", export: "mountWorkGraph" },
  fits: [
    { words: ["work", "tasks", "blockers", "unblock"], weight: 2 },
    { words: ["3d", "wait", "roadmap"], weight: 1 },
  ],
  preview: {
    props: { label: "The tasks of a release" },
    rows: {
      nodes: [
        { id: "schema", label: "Schema" },
        { id: "store", label: "Store" },
        { id: "server", label: "Server" },
        { id: "client", label: "Client" },
        { id: "docs", label: "Docs" },
        { id: "tests", label: "Tests" },
        { id: "release", label: "Release" },
      ],
      edges: [
        { source: "schema", target: "store" },
        { source: "schema", target: "client" },
        { source: "store", target: "server" },
        { source: "server", target: "tests" },
        { source: "client", target: "tests" },
        { source: "client", target: "docs" },
        { source: "tests", target: "release" },
        { source: "docs", target: "release" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { nodes: [{ id: 1, label: "One" }, { id: 2 }], edges: [{ source: 1, target: 2 }] } },
      { props: { view: "flat", names: false }, rows: { nodes: [{ id: "a" }, { id: "b" }], edges: [] } },
    ],
    misfit: [
      { props: {}, rows: { nodes: [{ id: 1 }, { id: 2 }], edges: [{ source: 1, target: 3 }] }, field: "/rows/edges/0/target" },
      { props: { view: "back" }, rows: { nodes: [{ id: 1 }, { id: 2 }], edges: [] }, field: "/props/view" },
    ],
  },
} as const;

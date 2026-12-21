import { LABEL_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the picture of a graph on a stage, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-picture`: boxes and routes that have their places. It also accepts the shape `graph` of splay, and then it makes the layout.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const GRAPH_SCENE_RECORD = {
  id: "scene.graph",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Graph stage",
  hint: "A large graph on a stage that a person moves and zooms. The boxes can have their places from a layout engine.",
  icon: ["M4 4h6v4H4z","M14 16h6v4h-6z","M4 16h6v4H4z","M7 8v8","M10 6h7v10"],
  layer: "scene",
  order: 170,
  accepts: [{ shape: "scene-picture", min: 1 }, { shape: "graph", min: 1 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      direction: { enum: ["down", "right"], description: "The direction of the edges of a graph with no places. The default is down." },
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/graph.js", export: "mountGraph" },
  fits: [
    { words: ["graph", "zoom", "pan", "layout", "nodes"], weight: 2 },
    { words: ["network", "dependencies", "large", "edges"], weight: 1 },
  ],
  preview: {
    props: { label: "The steps of a build" },
    rows: {
      boxes: [
        { id: "ci", label: "Build", x: 0, y: 0, w: 420, h: 220 },
        { id: "install", label: "Install", parent: "ci", x: 24, y: 88, w: 96, h: 40 },
        { id: "lint", label: "Lint", parent: "ci", x: 168, y: 48, w: 96, h: 40 },
        { id: "test", label: "Test", parent: "ci", x: 168, y: 132, w: 96, h: 40 },
        { id: "pack", label: "Pack", parent: "ci", x: 308, y: 88, w: 88, h: 40 },
      ],
      routes: [
        { id: 1, source: "install", target: "lint" },
        { id: 2, source: "install", target: "test" },
        { id: 3, source: "lint", target: "pack" },
        { id: 4, source: "test", target: "pack" },
      ],
      corners: [
        { route: 1, x: 120, y: 108 },
        { route: 1, x: 144, y: 108 },
        { route: 1, x: 144, y: 68 },
        { route: 1, x: 168, y: 68 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: 10, h: 5 }] } },
      { props: { direction: "right" }, rows: { nodes: [{ id: "a" }, { id: "b", label: "B" }], edges: [{ source: "a", target: "b" }] } },
    ],
    misfit: [
      { props: {}, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: 10, h: 5 }], routes: [{ id: 1, source: 1, target: 2 }] }, field: "/rows/routes/0/target" },
      { props: {}, rows: { boxes: [{ id: 1, label: 1, x: 0, y: 0, w: 10, h: 5 }] }, field: "/rows/boxes/0/label" },
      { props: { direction: "up" }, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: 10, h: 5 }] }, field: "/props/direction" },
    ],
  },
} as const;

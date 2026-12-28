import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the towers of a graph, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const EDGE_TOWER_SCENE_RECORD = {
  id: "scene.edge-tower",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Edge towers",
  hint: "The runs of a graph as glass towers. Each edge has one window, and the number of a tower shows its single edges.",
  icon: ["M8 21V4l4-2 4 2v17z","M8 9h8","M8 13h8","M8 17h8","M12 5v16","M2 19h6","M16 19h6"],
  layer: "scene",
  order: 177,
  accepts: [{ shape: "scene-towers", min: 2 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      open: { type: "array", items: { type: "string" }, description: "The ids of the open runs, for example Store~Server. The default is no run." },
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [
    PICK_ACTION as typeof PICK_ACTION,
    {
      event: "split",
      payload: { type: "object", additionalProperties: false, required: ["run", "open", "edges"], properties: { run: { type: "string" }, open: { type: "boolean" }, edges: { type: "integer" } } },
      says: "A person opened the tower of a run, or closed it.",
    },
  ],
  module: { href: "/shared/visuals/scenes/edge-tower.js", export: "mountEdgeTower" },
  fits: [
    { words: ["edges", "bundle", "tower", "run"], weight: 2 },
    { words: ["3d", "graph", "links", "windows"], weight: 1 },
  ],
  preview: {
    props: { label: "The calls between the parts of a shop" },
    rows: {
      nodes: [
        { id: "cart", label: "Cart", group: "Web" },
        { id: "search", label: "Search", group: "Web" },
        { id: "account", label: "Account", group: "Web" },
        { id: "orders", label: "Orders", group: "Server" },
        { id: "stock", label: "Stock", group: "Server" },
        { id: "users", label: "Users", group: "Server" },
      ],
      edges: [
        { id: 1, label: "Add an item", source: "cart", target: "orders" },
        { id: 2, label: "Count the items", source: "cart", target: "stock" },
        { id: 3, label: "Pay", source: "cart", target: "orders", color: "#c9740a" },
        { id: 4, label: "Find a product", source: "search", target: "stock" },
        { id: 5, label: "Suggest a product", source: "search", target: "stock" },
        { id: 6, label: "Sign in", source: "account", target: "users" },
        { id: 7, label: "Show the orders", source: "account", target: "orders" },
        { id: 8, label: "An order is ready", source: "orders", target: "account", color: "#1d7f69" },
        { id: 9, label: "The stock changed", source: "stock", target: "search", color: "#1d7f69" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { nodes: [{ id: 1, label: "One" }, { id: 2 }], edges: [{ id: "a", source: 1, target: 2 }, { id: "b", source: 2, target: 1, color: "#1f5fa8" }] } },
      { props: { open: ["a~b"], names: false }, rows: { nodes: [{ id: "a" }, { id: "b" }], edges: [{ id: 1, source: "a", target: "b" }] } },
    ],
    misfit: [
      { props: {}, rows: { nodes: [{ id: 1 }, { id: 2 }], edges: [{ id: 1, source: 1, target: 3 }] }, field: "/rows/edges/0/target" },
      { props: { open: "all" }, rows: { nodes: [{ id: 1 }, { id: 2 }], edges: [] }, field: "/props/open" },
    ],
  },
} as const;

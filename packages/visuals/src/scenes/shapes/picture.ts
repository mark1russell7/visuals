import { field, id, label, number, ref, type SceneShape } from "./fields.ts";

/** The shape of a picture of a graph after its layout: boxes with places, and routes between them. */
export const PICTURE_SHAPE: SceneShape = {
  id: "scene-picture",
  title: "A graph with its layout",
  description: "Boxes with places and sizes, and routes between them.",
  parts: [
    {
      name: "boxes",
      description: "One node, as a box.",
      fields: [
        id("box"),
        label("box"),
        ref("parent", "boxes", "The id of the box around it.", { optional: true, refers: { part: "boxes", acyclic: true } }),
        number("x", "The left edge."),
        number("y", "The top edge."),
        number("w", "The width.", { min: 0 }),
        number("h", "The height.", { min: 0 }),
      ],
    },
    {
      name: "routes",
      description: "One edge. An edge with no corners is a straight line between the middles of its boxes.",
      optional: true,
      fields: [id("route"), field("label", "text", "label", "The text of the route.", { optional: true }), ref("source", "boxes", "The id of the box at the start."), ref("target", "boxes", "The id of the box at the end.")],
    },
    {
      name: "corners",
      description: "One corner of a route. The sequence of the rows is the sequence of the route, with its two ends.",
      optional: true,
      fields: [ref("route", "routes", "The id of the route."), number("x", "The place from the left."), number("y", "The place from the top.")],
    },
  ],
};

/** The shape `graph` of splay, as the picture of a graph reads it. A test compares it with the registry of splay. */
export const GRAPH_SHAPE: SceneShape = {
  id: "graph",
  title: "Graph",
  description: "Nodes and the edges between them.",
  parts: [
    { name: "nodes", description: "One node.", fields: [id("node"), field("label", "text", "label", "The name of the node.", { optional: true })] },
    {
      name: "edges",
      description: "One edge.",
      fields: [ref("source", "nodes", "The id of the node at the start."), ref("target", "nodes", "The id of the node at the end."), number("weight", "The weight of the edge.", { optional: true })],
    },
  ],
};

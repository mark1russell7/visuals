import { field, id, ref, type SceneShape } from "./fields.ts";

/** The shape of a graph whose edges have ids: the runs of its edges are towers. */
export const TOWERS_SHAPE: SceneShape = {
  id: "scene-towers",
  title: "The runs of a graph",
  description: "Nodes with their groups, and the edges between them. All the edges between two groups are one run.",
  parts: [
    {
      name: "nodes",
      description: "One node: one end of an edge.",
      fields: [
        id("node"),
        field("label", "text", "label", "The name of the node.", { optional: true }),
        field("group", "text", "dimension", "The name of the group of the node. The nodes of one group are one block. A node with no group is a block of its own.", { optional: true }),
      ],
    },
    {
      name: "edges",
      description: "One edge. It has one window in the tower of its run.",
      optional: true,
      fields: [
        id("edge"),
        field("label", "text", "label", "The name of the edge.", { optional: true }),
        ref("source", "nodes", "The id of the node at the start."),
        ref("target", "nodes", "The id of the node at the end."),
        field("color", "text", "dimension", "The color of the window, for example #1f5fa8. A color has 3 or 6 hexadecimal digits.", { optional: true }),
      ],
    },
  ],
};

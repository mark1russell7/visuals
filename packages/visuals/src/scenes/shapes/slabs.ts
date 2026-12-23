import { id, label, number, ref, type SceneShape } from "./fields.ts";

/** The shape of the slabs: nested boxes with a stack of items on a box. */
export const SLABS_SHAPE: SceneShape = {
  id: "scene-slabs",
  title: "Boxes with stacks",
  description: "Nested boxes on a board, with a stack of items on each box that has items.",
  parts: [
    {
      name: "boxes",
      description: "One box of the board. A box with a parent is one slab higher than its parent.",
      fields: [
        id("box"),
        label("box"),
        ref("parent", "boxes", "The id of the box around it.", { optional: true, refers: { part: "boxes", acyclic: true } }),
        number("x", "The left edge."),
        number("y", "The top edge, as seen from above."),
        number("w", "The width.", { min: 0 }),
        number("h", "The height, as seen from above.", { min: 0 }),
      ],
    },
    { name: "items", description: "One item of the stack of a box.", optional: true, fields: [ref("box", "boxes", "The id of the box."), label("item")] },
  ],
};

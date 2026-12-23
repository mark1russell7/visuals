import { field, id, label, level, MOST_CELLS, number, place, ref, turn, unit, type SceneShape } from "./fields.ts";

const across = number("width", "The width, in the unit of the space.", { min: 0 });

/** The shape of the capacity stage: how much of each thing is in use. */
export const CAPACITY_SHAPE: SceneShape = {
  id: "scene-capacity",
  title: "Capacity and its work",
  description: "Blocks, grids of places, dials, belts and beams that show how much of each thing is in use.",
  parts: [
    {
      name: "blocks",
      description: "A box with a fill, for example the memory of a computer. It stands on its place.",
      fields: [
        id("block"),
        label("block"),
        level,
        ...place,
        turn,
        across,
        number("depth", "The depth, in the unit of the space.", { min: 0 }),
        number("height", "The height, in the unit of the space.", { min: 0 }),
        number("capacity", "The amount of the full block.", { min: 0 }),
        number("used", "The amount in use.", { min: 0 }),
        number("held", "The amount that an owner holds and does not use. The default is 0.", { optional: true, min: 0 }),
        unit,
      ],
    },
    {
      name: "grids",
      description: "A grid of places for work. It stands up, and it looks to the front. Its first cell is at its place.",
      optional: true,
      fields: [
        id("grid"),
        label("grid"),
        level,
        ...place,
        turn,
        number("cell", "The side of a cell, in the unit of the space.", { min: 0 }),
        number("columns", "The count of the columns.", { min: 1, max: MOST_CELLS, whole: true }),
        number("total", "The count of the cells.", { min: 1, max: MOST_CELLS * 8, whole: true }),
        number("used", "The count of the cells in use.", { min: 0, max: MOST_CELLS * 8, whole: true }),
        number("held", "The count of the cells that an owner holds. The default is 0.", { optional: true, min: 0, max: MOST_CELLS * 8, whole: true }),
      ],
    },
    {
      name: "dials",
      description: "A gauge from 0 to 1. Its center is at its place, and it looks to the front.",
      optional: true,
      fields: [
        id("dial"),
        label("dial"),
        level,
        ...place,
        turn,
        number("radius", "The radius, in the unit of the space.", { min: 0 }),
        number("value", "The value, from 0 to 1.", { min: 0, max: 1 }),
        number("limit", "The limit, from 0 to 1.", { optional: true, min: 0, max: 1 }),
      ],
    },
    {
      name: "belts",
      description: "A queue: items that move along a path. The part steps has the path, and the part items has the items.",
      optional: true,
      fields: [id("belt"), label("belt"), level, across, number("speed", "The speed of each item, in units of the space for each second.", { min: 0.001 })],
    },
    {
      name: "steps",
      description: "One corner of the path of a belt. The sequence of the rows is the sequence of the path.",
      optional: true,
      fields: [ref("belt", "belts", "The id of the belt."), ...place],
    },
    {
      name: "items",
      description: "One item of a belt.",
      optional: true,
      fields: [ref("belt", "belts", "The id of the belt."), field("name", "key", "dimension", "The name of the item. Each item of one belt has its own name."), number("enter", "The time at which the item enters the belt, in seconds after the start. The belts start again after the last item leaves.", { min: 0, max: 3600 })],
    },
    {
      name: "beams",
      description: "A flow between two blocks. Pulses go from the first block to the second block.",
      optional: true,
      fields: [id("beam"), label("beam"), level, ref("from", "blocks", "The id of the block at the start."), ref("to", "blocks", "The id of the block at the end."), across, number("rate", "The count of the pulses that start in each second.", { min: 0, max: 100 })],
    },
  ],
};

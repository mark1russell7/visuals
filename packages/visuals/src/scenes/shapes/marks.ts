import { id, label, level, MOST_CELLS, number, place, ref, unit, type SceneShape } from "./fields.ts";

/** The shape of the stage: marks in a space of three axes. */
export const MARKS_SHAPE: SceneShape = {
  id: "scene-marks",
  title: "Marks in space",
  description: "Points, runs, links and fields in one space with three axes.",
  parts: [
    {
      name: "points",
      description: "A sign at one place.",
      fields: [id("point"), label("point"), level, ...place, number("size", "The width of the sign, in the unit of the space. With no size, the sign has a constant size in the picture.", { optional: true, min: 0 })],
    },
    {
      name: "links",
      description: "A line of dashes between two points.",
      optional: true,
      fields: [id("link"), label("link"), level, ref("from", "points", "The id of the point at the start."), ref("to", "points", "The id of the point at the end.")],
    },
    {
      name: "runs",
      description: "A band along a path. The part steps has its path.",
      optional: true,
      fields: [id("run"), label("run"), level, number("width", "The width of the band, in the unit of the space.", { min: 0 })],
    },
    {
      name: "steps",
      description: "One corner of the path of a run. The sequence of the rows is the sequence of the path.",
      optional: true,
      fields: [ref("run", "runs", "The id of the run."), ...place],
    },
    {
      name: "fields",
      description: "A flat grid of values on a level floor. The part cells has its values.",
      optional: true,
      fields: [
        id("field"),
        label("field"),
        level,
        ...place,
        number("cell", "The side of a cell, in the unit of the space.", { min: 0 }),
        number("columns", "The count of the cells along the axis x.", { min: 1, max: MOST_CELLS, whole: true }),
        number("rows", "The count of the cells along the axis z.", { min: 1, max: MOST_CELLS, whole: true }),
        unit,
      ],
    },
    {
      name: "cells",
      description: "The value of one cell of a field. A cell with no row has no color.",
      optional: true,
      fields: [
        ref("field", "fields", "The id of the field."),
        number("column", "The column of the cell. The first column is 0.", { min: 0, max: MOST_CELLS - 1, whole: true }),
        number("row", "The row of the cell. The first row is 0.", { min: 0, max: MOST_CELLS - 1, whole: true }),
        number("value", "The value of the cell."),
      ],
    },
  ],
};

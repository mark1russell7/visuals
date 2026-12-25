import { id, label, number, ref, type SceneShape } from "./fields.ts";

/** The shape of a terrain: rows and columns, and a value for each pair. */
export const TERRAIN_SHAPE: SceneShape = {
  id: "scene-terrain",
  title: "Ridges of values",
  description: "One ridge for each row, with a height for each column and a limit for each row.",
  parts: [
    { name: "rows", description: "One ridge. The first row is at the back.", fields: [id("row"), label("row"), number("limit", "The largest value that the row can have.", { optional: true, min: 0 })] },
    { name: "columns", description: "One step along each ridge, for example one time.", fields: [id("column"), label("column")] },
    {
      name: "cells",
      description: "The value of one row at one column. A pair with no cell has no height.",
      optional: true,
      fields: [ref("row", "rows", "The id of the row."), ref("column", "columns", "The id of the column."), number("value", "The value.", { min: 0 })],
    },
  ],
};

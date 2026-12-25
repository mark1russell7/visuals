import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the terrain, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-terrain`: rows, columns and a value for each pair, with a limit for a row.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const TERRAIN_SCENE_RECORD = {
  id: "scene.terrain",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Terrain",
  hint: "One ridge for each row, with the height of its value at each step. A rail shows the limit of a row.",
  icon: ["M2 20h20","M3 20l5-9 4 5 4-11 5 15","M3 10h18"],
  layer: "scene",
  order: 155,
  accepts: [{ shape: "scene-terrain", min: 1 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      view: { enum: ["tilt", "flat"], description: "The first view: from the side, or from above. The default is tilt." },
      names: NAMES_PROP as typeof NAMES_PROP,
      unit: { type: "string", description: "The unit of the values and of the limits." },
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/terrain.js", export: "mountTerrain" },
  fits: [
    { words: ["terrain", "ridges", "landscape", "leases"], weight: 3 },
    { words: ["limit", "memory", "history", "3d"], weight: 1 },
  ],
  preview: {
    props: { label: "The memory of four jobs over a morning", unit: "GB" },
    rows: {
      rows: [
        { id: "build", label: "Build", limit: 8 },
        { id: "index", label: "Index", limit: 4 },
        { id: "tests", label: "Tests", limit: 6 },
        { id: "docs", label: "Docs", limit: 3 },
      ],
      columns: [
        { id: 8, label: "08:00" },
        { id: 9, label: "09:00" },
        { id: 10, label: "10:00" },
        { id: 11, label: "11:00" },
        { id: 12, label: "12:00" },
        { id: 13, label: "13:00" },
      ],
      cells: [
        { row: "build", column: 8, value: 2 },
        { row: "build", column: 9, value: 5 },
        { row: "build", column: 10, value: 7.6 },
        { row: "build", column: 11, value: 6 },
        { row: "build", column: 12, value: 3 },
        { row: "index", column: 9, value: 1.5 },
        { row: "index", column: 10, value: 3 },
        { row: "index", column: 11, value: 4.8 },
        { row: "index", column: 12, value: 5.2 },
        { row: "index", column: 13, value: 2 },
        { row: "tests", column: 8, value: 1 },
        { row: "tests", column: 9, value: 2 },
        { row: "tests", column: 10, value: 4 },
        { row: "tests", column: 11, value: 3 },
        { row: "docs", column: 11, value: 0.5 },
        { row: "docs", column: 12, value: 1.2 },
        { row: "docs", column: 13, value: 1 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { rows: [{ id: 1, label: "One" }], columns: [{ id: 1, label: "Now" }], cells: [{ row: 1, column: 1, value: 0 }] } },
      { props: { view: "flat", unit: "GB" }, rows: { rows: [{ id: "a", label: "A", limit: 2 }], columns: [{ id: "x", label: "X" }], cells: [{ row: "a", column: "x", value: 3 }] } },
    ],
    misfit: [
      { props: {}, rows: { rows: [{ id: 1, label: "One" }], columns: [{ id: 1, label: "Now" }], cells: [{ row: 1, column: 1, value: -1 }] }, field: "/rows/cells/0/value" },
      { props: {}, rows: { rows: [{ id: 1, label: "One" }], columns: [{ id: 1, label: "Now" }], cells: [{ row: 2, column: 1, value: 1 }] }, field: "/rows/cells/0/row" },
      { props: {}, rows: { rows: [{ id: 1, label: "One", limit: -4 }], columns: [{ id: 1, label: "Now" }] }, field: "/rows/rows/0/limit" },
      { props: { color: "red" }, rows: { rows: [{ id: 1, label: "One" }], columns: [{ id: 1, label: "Now" }] }, field: "/props/color" },
    ],
  },
} as const;

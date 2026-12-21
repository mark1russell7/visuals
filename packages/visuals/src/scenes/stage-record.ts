import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the stage, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-marks`: points, links, runs and fields in one space.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const STAGE_SCENE_RECORD = {
  id: "scene.stage",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "3D stage of marks",
  hint: "Points, lines, bands and a field of values in one space with three axes. A person turns it.",
  icon: ["M4 18l8 3 8-3-8-3z","M8 6v9","M16 9v7","M6 6h4v-2h-4z","M14 9h4v-2h-4z"],
  layer: "scene",
  order: 100,
  accepts: [{ shape: "scene-marks" }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      view: { enum: ["tilt", "top"], description: "The first view: from the side, or from above. The default is tilt." },
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/stage.js", export: "mountStageScene" },
  fits: [
    { words: ["3d", "space", "room", "field", "position"], weight: 3 },
    { words: ["marks", "stage", "scene", "sensor", "cable"], weight: 2 },
  ],
  preview: {
    props: { label: "The heat of a room and its sensors" },
    rows: {
      points: [
        { id: "door", label: "Door", level: "ok", x: 0.5, y: 1.2, z: 0.4 },
        { id: "rack", label: "Rack", level: "over", x: 4.2, y: 2, z: 1.1 },
        { id: "desk", label: "Desk", level: "ok", x: 1.6, y: 0.8, z: 3.1 },
        { id: "vent", label: "Vent", level: "near", x: 4.6, y: 2.4, z: 3.4 },
      ],
      links: [{ id: "air", label: "Air", level: "near", from: "rack", to: "vent" }],
      runs: [{ id: "cable", label: "Cable", level: "ok", width: 0.08 }],
      steps: [
        { run: "cable", x: 0.5, y: 0.05, z: 0.4 },
        { run: "cable", x: 4.2, y: 0.05, z: 0.4 },
        { run: "cable", x: 4.2, y: 0.05, z: 1.1 },
      ],
      fields: [{ id: "heat", label: "Heat of the floor", x: 0, y: 0, z: 0, cell: 1, columns: 5, rows: 4, unit: "°C" }],
      cells: [
        { field: "heat", column: 0, row: 0, value: 20 },
        { field: "heat", column: 1, row: 0, value: 21 },
        { field: "heat", column: 2, row: 0, value: 23 },
        { field: "heat", column: 3, row: 0, value: 27 },
        { field: "heat", column: 4, row: 0, value: 28 },
        { field: "heat", column: 0, row: 1, value: 20 },
        { field: "heat", column: 1, row: 1, value: 22 },
        { field: "heat", column: 2, row: 1, value: 25 },
        { field: "heat", column: 3, row: 1, value: 30 },
        { field: "heat", column: 4, row: 1, value: 31 },
        { field: "heat", column: 0, row: 2, value: 19 },
        { field: "heat", column: 1, row: 2, value: 21 },
        { field: "heat", column: 2, row: 2, value: 23 },
        { field: "heat", column: 3, row: 2, value: 26 },
        { field: "heat", column: 4, row: 2, value: 27 },
        { field: "heat", column: 0, row: 3, value: 19 },
        { field: "heat", column: 1, row: 3, value: 20 },
        { field: "heat", column: 2, row: 3, value: 21 },
        { field: "heat", column: 3, row: 3, value: 23 },
        { field: "heat", column: 4, row: 3, value: 24 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { points: [{ id: 1, label: "One", x: 0, y: 0, z: 0 }] } },
      { props: { view: "top", names: false }, rows: { points: [{ id: "a", label: "A", level: "near", x: 0, y: 0, z: 0, size: 0.4 }, { id: "b", label: "B", x: 1, y: 2, z: 3 }], links: [{ id: "ab", label: "A to B", from: "a", to: "b" }] } },
    ],
    misfit: [
      { props: {}, rows: { points: [{ id: 1, label: "One", x: "left", y: 0, z: 0 }] }, field: "/rows/points/0/x" },
      { props: {}, rows: { points: [{ id: 1, label: "One", x: 0, y: 0, z: 0 }], links: [{ id: "l", label: "L", from: 1, to: 2 }] }, field: "/rows/links/0/to" },
      { props: {}, rows: { points: [], runs: [{ id: "r", label: "R", width: -1 }] }, field: "/rows/runs/0/width" },
      { props: { view: "back" }, rows: { points: [] }, field: "/props/view" },
    ],
  },
} as const;

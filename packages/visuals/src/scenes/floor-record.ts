import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the floor, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-floor`: marks, and the facts of the panel of each mark.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const FLOOR_SCENE_RECORD = {
  id: "scene.floor",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Floor with panels",
  hint: "Marks on a floor. A person chooses a mark, and a panel with its facts opens next to it.",
  icon: ["M3 17l9 4 9-4-9-4z","M6 12v3","M11 4h9v6h-9z","M13 7h5"],
  layer: "scene",
  order: 140,
  accepts: [{ shape: "scene-floor", min: 1 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/floor.js", export: "mountFloor" },
  fits: [
    { words: ["floor", "panel", "details", "facts"], weight: 3 },
    { words: ["marks", "machines", "status", "3d"], weight: 1 },
  ],
  preview: {
    props: { label: "Three machines on a floor" },
    rows: {
      marks: [
        { id: "press", label: "Press", level: "over", x: 0, y: 0, z: 0 },
        { id: "oven", label: "Oven", level: "ok", x: 9, y: 0, z: 2 },
        { id: "mixer", label: "Mixer", level: "near", x: 4, y: 0, z: 8 },
      ],
      facts: [
        { mark: "press", label: "Load", value: 104, unit: "%", tone: "bad" },
        { mark: "press", label: "Operator", value: "Shift B" },
        { mark: "oven", label: "Heat", value: 210, unit: "°C", tone: "ok" },
        { mark: "mixer", label: "Load", value: 88, unit: "%", tone: "warn" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { marks: [{ id: 1, label: "One", x: 0, y: 0, z: 0 }] } },
      { props: { names: false }, rows: { marks: [{ id: "a", label: "A", level: "ok", x: 0, y: 1, z: 2 }], facts: [{ mark: "a", label: "Load", value: 3, unit: "kW", tone: "ok" }] } },
    ],
    misfit: [
      { props: {}, rows: { marks: [{ id: 1, label: "One", x: 0, y: 0 }] }, field: "/rows/marks/0/z" },
      { props: {}, rows: { marks: [{ id: 1, label: "One", x: 0, y: 0, z: 0 }], facts: [{ mark: 2, label: "Load", value: 3 }] }, field: "/rows/facts/0/mark" },
      { props: { label: "" }, rows: { marks: [{ id: 1, label: "One", x: 0, y: 0, z: 0 }] }, field: "/props/label" },
    ],
  },
} as const;

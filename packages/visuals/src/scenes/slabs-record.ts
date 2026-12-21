import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the slabs, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-slabs`: nested boxes, and the items of the stack on each box.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const SLABS_SCENE_RECORD = {
  id: "scene.slabs",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Slabs",
  hint: "Nested boxes as slabs, with a stack of items on each box. A tall stack has many items.",
  icon: ["M3 17l9 4 9-4-9-4z","M7 12l5 2 5-2-5-2z","M10 5h4v5h-4z"],
  layer: "scene",
  order: 150,
  accepts: [{ shape: "scene-slabs", min: 1 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      view: { enum: ["tilt", "flat"], description: "The first view: from the side, or from above. The default is tilt." },
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/slabs.js", export: "mountSlabs" },
  fits: [
    { words: ["slabs", "stacks", "nested", "board"], weight: 3 },
    { words: ["boxes", "items", "areas", "3d"], weight: 1 },
  ],
  preview: {
    props: { label: "The open tasks of each part" },
    rows: {
      boxes: [
        { id: "app", label: "App", x: 0, y: 0, w: 600, h: 360 },
        { id: "web", label: "Web", parent: "app", x: 24, y: 48, w: 260, h: 280 },
        { id: "api", label: "API", parent: "app", x: 308, y: 48, w: 268, h: 280 },
        { id: "forms", label: "Forms", parent: "web", x: 48, y: 96, w: 210, h: 90 },
        { id: "store", label: "Store", parent: "api", x: 332, y: 96, w: 220, h: 200 },
      ],
      items: [
        { box: "forms", label: "Check the dates" },
        { box: "forms", label: "Show the fault" },
        { box: "store", label: "Add an index" },
        { box: "store", label: "Move the log" },
        { box: "store", label: "Trim the table" },
        { box: "store", label: "Test the backup" },
        { box: "web", label: "New menu" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: 10, h: 5 }] } },
      { props: { view: "flat" }, rows: { boxes: [{ id: "a", label: "A", x: 0, y: 0, w: 10, h: 5 }, { id: "b", label: "B", parent: "a", x: 1, y: 1, w: 4, h: 3 }], items: [{ box: "b", label: "Item" }] } },
    ],
    misfit: [
      { props: {}, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: -10, h: 5 }] }, field: "/rows/boxes/0/w" },
      { props: {}, rows: { boxes: [{ id: 1, label: "One", parent: 2, x: 0, y: 0, w: 10, h: 5 }] }, field: "/rows/boxes/0/parent" },
      { props: {}, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: 10, h: 5 }], items: [{ box: 9, label: "Item" }] }, field: "/rows/items/0/box" },
      { props: { color: "red" }, rows: { boxes: [{ id: 1, label: "One", x: 0, y: 0, w: 10, h: 5 }] }, field: "/props/color" },
    ],
  },
} as const;

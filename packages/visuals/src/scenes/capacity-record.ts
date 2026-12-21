import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the capacity stage, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-capacity`: blocks, grids, dials, belts and beams.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const CAPACITY_SCENE_RECORD = {
  id: "scene.capacity",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Capacity stage",
  hint: "How much of each thing is in use: blocks with a fill, grids of places, dials, queues that move and flows between blocks.",
  icon: ["M4 10h6v10H4z","M4 15h6","M15 6a4 4 0 1 1 0 .1z","M17 6l2-2","M12 18h9","M14 16h3v2h-3z"],
  layer: "scene",
  order: 160,
  accepts: [{ shape: "scene-capacity" }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      view: { enum: ["tilt", "front"], description: "The first view: from the side, or from the front. The default is tilt." },
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/capacity.js", export: "mountCapacity" },
  fits: [
    { words: ["capacity", "memory", "load", "queue", "machines"], weight: 3 },
    { words: ["cpu", "slots", "free", "used", "traffic"], weight: 2 },
  ],
  preview: {
    props: { label: "Two machines and their queue" },
    rows: {
      blocks: [
        { id: "m1", label: "Memory 1", level: "near", x: 0, y: 0, z: 0, width: 2, depth: 1.4, height: 3, capacity: 64, used: 46, held: 8, unit: "GB" },
        { id: "m2", label: "Memory 2", level: "ok", x: 6, y: 0, z: 0, width: 2, depth: 1.4, height: 3, capacity: 64, used: 20, unit: "GB" },
      ],
      grids: [{ id: "places", label: "Places", level: "ok", x: 2.2, y: 0.2, z: 0, cell: 0.6, columns: 4, total: 8, used: 5, held: 1 }],
      dials: [{ id: "cpu", label: "CPU", level: "over", x: 3, y: 2.6, z: 0, radius: 0.8, value: 0.93, limit: 0.85 }],
      belts: [{ id: "queue", label: "Queue", level: "ok", width: 0.6, speed: 1.2 }],
      steps: [
        { belt: "queue", x: -2, y: 0, z: 3 },
        { belt: "queue", x: 7, y: 0, z: 3 },
      ],
      items: [
        { belt: "queue", name: "a", enter: 0 },
        { belt: "queue", name: "b", enter: 1 },
        { belt: "queue", name: "c", enter: 2.5 },
        { belt: "queue", name: "d", enter: 4 },
      ],
      beams: [{ id: "traffic", label: "Traffic", level: "ok", from: "m1", to: "m2", width: 0.12, rate: 0.8 }],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { blocks: [{ id: 1, label: "Disk", x: 0, y: 0, z: 0, width: 1, depth: 1, height: 1, capacity: 10, used: 4 }] } },
      { props: { view: "front" }, rows: { blocks: [], dials: [{ id: "d", label: "Load", x: 0, y: 1, z: 0, radius: 1, value: 0.5 }] } },
    ],
    misfit: [
      { props: {}, rows: { blocks: [{ id: 1, label: "Disk", x: 0, y: 0, z: 0, width: 1, depth: 1, height: 1, capacity: 10, used: "four" }] }, field: "/rows/blocks/0/used" },
      { props: {}, rows: { blocks: [], beams: [{ id: 1, label: "Flow", from: "a", to: "b", width: 1, rate: 1 }] }, field: "/rows/beams/0/from" },
      { props: { view: "top" }, rows: { blocks: [] }, field: "/props/view" },
    ],
  },
} as const;

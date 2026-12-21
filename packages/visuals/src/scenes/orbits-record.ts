import { CENTER_PROP, LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the orbits, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-orbits`: places with a count of marks that circle above them, and comets.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const ORBITS_SCENE_RECORD = {
  id: "scene.orbits",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Orbits",
  hint: "Places on a globe, each with its count of marks in orbit above it. Comets fly around the ball.",
  icon: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z","M3 15c4 4 14-2 18-6","M19 7h4v4h-4z"],
  layer: "scene",
  order: 130,
  accepts: [{ shape: "scene-orbits", min: 1 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      center: CENTER_PROP as typeof CENTER_PROP,
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/orbits.js", export: "mountOrbits" },
  fits: [
    { words: ["orbit", "satellite", "comet", "globe"], weight: 3 },
    { words: ["count", "places", "active", "waiting"], weight: 1 },
  ],
  preview: {
    props: { label: "The open jobs of four offices" },
    rows: {
      anchors: [
        { id: "madrid", label: "Madrid", point: { lat: 40.4, lon: -3.7 }, count: 5 },
        { id: "rome", label: "Rome", point: { lat: 41.9, lon: 12.5 }, count: 9, landed: 2 },
        { id: "oslo", label: "Oslo", point: { lat: 59.9, lon: 10.8 }, count: 3, landed: 1 },
        { id: "cairo", label: "Cairo", point: { lat: 30, lon: 31.2 }, count: 7 },
      ],
      comets: [{ id: "release", label: "Release", tail: 0.8 }],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { anchors: [{ id: 1, label: "Zero", point: { lat: 0, lon: 0 }, count: 0 }] } },
      { props: { names: false }, rows: { anchors: [{ id: "a", label: "A", point: { lat: 10, lon: 10 }, count: 2, landed: 1 }], comets: [{ id: "c", label: "C", tail: 1 }] } },
    ],
    misfit: [
      { props: {}, rows: { anchors: [{ id: 1, label: "Zero", point: { lat: 0, lon: 0 }, count: -1 }] }, field: "/rows/anchors/0/count" },
      { props: {}, rows: { anchors: [{ id: 1, label: "Zero", point: "Paris", count: 1 }] }, field: "/rows/anchors/0/point" },
      { props: { names: "no" }, rows: { anchors: [{ id: 1, label: "Zero", point: { lat: 0, lon: 0 }, count: 1 }] }, field: "/props/names" },
    ],
  },
} as const;

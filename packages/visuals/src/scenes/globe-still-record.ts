import { CENTER_PROP, LABEL_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the still globe, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the same shapes as the globe. Its module has no three.js, and its picture does not move.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const GLOBE_STILL_SCENE_RECORD = {
  id: "scene.globe-still",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Still globe",
  hint: "The same places and areas as the globe, as a picture that does not move. It needs no WebGL.",
  icon: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z","M3 12h18","M5 6h14","M5 18h14"],
  layer: "scene",
  order: 120,
  accepts: [{ shape: "scene-globe" }, { shape: "places", min: 1 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      center: CENTER_PROP as typeof CENTER_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/globe-still.js", export: "mountGlobeStill" },
  fits: [
    { words: ["globe", "earth", "still", "print", "picture"], weight: 2 },
    { words: ["places", "cities", "regions", "world"], weight: 1 },
  ],
  preview: {
    props: { label: "The height of four cities" },
    rows: {
      points: [
        { id: "quito", label: "Quito", level: "near", point: { lat: -0.2, lon: -78.5 }, value: 2850, unit: "m" },
        { id: "bogota", label: "Bogotá", level: "ok", point: { lat: 4.7, lon: -74.1 }, value: 2640, unit: "m" },
        { id: "la-paz", label: "La Paz", level: "over", point: { lat: -16.5, lon: -68.1 }, value: 3640, unit: "m", size: 13 },
        { id: "lima", label: "Lima", level: "ok", point: { lat: -12, lon: -77 }, value: 160, unit: "m" },
      ],
      areas: [{ id: "plain", label: "Plain" }, { id: "watch", label: "Watch area", level: "near" }],
      corners: [
        { area: "plain", point: { lat: -5, lon: -70 } },
        { area: "plain", point: { lat: -15, lon: -62 } },
        { area: "plain", point: { lat: -12, lon: -48 } },
        { area: "plain", point: { lat: -1, lon: -50 } },
        { area: "watch", point: { lat: -19, lon: -72 } },
        { area: "watch", point: { lat: -19, lon: -64 } },
        { area: "watch", point: { lat: -13, lon: -64 } },
        { area: "watch", point: { lat: -13, lon: -72 } },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { points: [{ id: 1, label: "Zero", point: { lat: 0, lon: 0 } }] } },
      { props: { center: { lat: 10, lon: 20 } }, rows: { points: [], areas: [{ id: "a", label: "A", level: "ok" }], corners: [{ area: "a", point: { lat: 0, lon: 0 } }, { area: "a", point: { lat: 0, lon: 10 } }, { area: "a", point: { lat: 10, lon: 10 } }] } },
      { props: {}, rows: { places: [{ point: { lat: 48.9, lon: 2.4 }, value: 3, label: "Paris" }] } },
    ],
    misfit: [
      { props: {}, rows: { points: [{ id: 1, label: "North", point: { lat: 95, lon: 0 } }] }, field: "/rows/points/0/point" },
      { props: {}, rows: { points: [], areas: [{ id: "a", label: "A" }], corners: [{ area: "b", point: { lat: 0, lon: 0 } }] }, field: "/rows/corners/0/area" },
      { props: { center: { lat: 0 } }, rows: { points: [] }, field: "/props/center/lon" },
    ],
  },
} as const;

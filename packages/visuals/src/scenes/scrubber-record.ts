import { LABEL_PROP, PROPS_DIALECT } from "./record-parts.ts";

/**
 * The component record of the scrubber, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-moments`: the times at which a picture changes. Its event `time` gives the time to other blocks.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const SCRUBBER_SCENE_RECORD = {
  id: "scene.scrubber",
  version: "1.0.0",
  kind: "figures",
  places: ["page"],
  title: "Time control",
  hint: "A control of the time with a replay. It gives its time to the other blocks of a page.",
  icon: ["M5 5l7 5-7 5z","M3 19h18","M15 17v4","M8 18v2","M20 18v2"],
  layer: "scene",
  order: 180,
  accepts: [{ shape: "scene-moments", min: 2 }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      at: { type: ["string", "number"], description: "The time at the start, as an ISO 8601 text or a number of milliseconds. The default is the last moment." },
      play: { type: "boolean", description: "With true, the replay starts by itself. The default is false." },
    },
  },
  actions: [
    {
      event: "time",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["at", "time", "playing"],
        properties: { at: { type: "number" }, time: { type: "string" }, playing: { type: "boolean" } },
      },
      says: "The time changed: a person moved the handle, or the replay made a step.",
    },
  ],
  module: { href: "/shared/visuals/scenes/scrubber.js", export: "mountScrubber" },
  fits: [
    { words: ["time", "replay", "scrubber", "timeline"], weight: 3 },
    { words: ["history", "play", "moments", "when"], weight: 2 },
  ],
  preview: {
    props: { label: "The time of the map", at: "2026-03-01T10:00:00Z" },
    rows: {
      moments: [
        { time: "2026-03-01T06:00:00Z", label: "Start" },
        { time: "2026-03-01T08:30:00Z" },
        { time: "2026-03-01T10:00:00Z" },
        { time: "2026-03-01T13:15:00Z", label: "Peak" },
        { time: "2026-03-01T18:00:00Z", label: "End" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { moments: [{ time: 0 }, { time: 1000 }] } },
      { props: { at: 500, play: true }, rows: { moments: [{ time: 0, label: "Start" }, { time: 1000, label: "End" }] } },
    ],
    misfit: [
      { props: {}, rows: { moments: [{ time: "noon" }, { time: 1000 }] }, field: "/rows/moments/0/time" },
      { props: {}, rows: { moments: [{ time: 0 }] }, field: "/rows/moments" },
      { props: { play: "yes" }, rows: { moments: [{ time: 0 }, { time: 1000 }] }, field: "/props/play" },
    ],
  },
} as const;

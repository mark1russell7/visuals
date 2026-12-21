/**
 * The component record of the timeline, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `time-series` and the shape `lanes`.
 *
 * Its event `window` gives the window of time that a person chooses.
 * The host gives the rows in that window to the other viewers of the page, with `bindWindow` or with the procedure `charts.window`.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const TIMELINE_RECORD = {
  id: "chart.timeline",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Timeline with a window",
  hint: "A low picture of all the data over time. A person pulls a window on it, and each viewer that follows the window shows only the rows of that time.",
  icon: ["M4 18h16", "M4 14l4-4 4 3 4-6 4 4", "M9 4v14", "M16 4v14"],
  layer: "chart",
  order: 35,
  accepts: [
    { shape: "time-series", min: 1 },
    { shape: "lanes", min: 1 },
  ],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the timeline for a person who does not see it." },
      window: {
        type: ["object", "null"],
        additionalProperties: false,
        required: ["from", "to"],
        properties: { from: { type: "number" }, to: { type: "number" } },
        description: "The window that the page sets, in milliseconds, or null for no window. A new value moves the window.",
      },
    },
  },
  actions: [
    {
      event: "window",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["from", "to"],
        properties: { from: { type: ["number", "null"] }, to: { type: ["number", "null"] } },
      },
      says: "A person chose a window of time, or removed it.",
    },
  ],
  module: { href: "/shared/visuals/charts/timeline.js", export: "mountTimeline" },
  fits: [
    { words: ["brush", "zoom", "window", "range", "overview"], weight: 3 },
    { words: ["filter", "linked", "period", "timeline"], weight: 2 },
  ],
  preview: {
    props: { label: "The open tickets of a week", window: { from: 1_796_256_000_000, to: 1_796_428_800_000 } },
    rows: {
      points: [
        { time: "2026-12-01", value: 14 },
        { time: "2026-12-02", value: 19 },
        { time: "2026-12-03", value: 11 },
        { time: "2026-12-04", value: 16 },
        { time: "2026-12-05", value: 9 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { points: [{ time: 0, value: 1 }] } },
      { props: { label: "Jobs", window: null }, rows: { spans: [{ lane: "A", start: 0, end: 60_000 }] } },
      { props: { window: { from: 0, to: 60_000 } }, rows: { spans: [{ lane: "A", start: 0, end: 90_000, series: "Failed" }] } },
    ],
    misfit: [
      { props: {}, rows: { points: [{ time: "soon", value: 1 }] }, field: "/rows/points/0/time" },
      { props: { window: { from: 0 } }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/window/to" },
      { props: { window: "today" }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/window" },
      { props: { colour: "red" }, rows: { points: [{ time: 0, value: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

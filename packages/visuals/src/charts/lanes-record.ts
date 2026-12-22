/**
 * The component record of the lanes chart, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `lanes`: spans of time, each with a lane, a start, an end and an optional text. A row can have the field `series` too: its color.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const LANES_RECORD = {
  id: "chart.lanes",
  version: "1.2.0",
  kind: "chart",
  places: ["page"],
  title: "Lanes",
  hint: "Spans of time as bars on one axis of the time, each in its lane. Spans of one time in a lane are one above the other. A field series gives a color and a pattern, for nine series or fewer.",
  icon: ["M4 4v16h16", "M7 8h7", "M11 12h8", "M8 16h5"],
  layer: "chart",
  order: 30,
  accepts: [{ shape: "lanes", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      now: { type: "number", description: "The time of the present, in milliseconds. The chart has a line there." },
      from: { type: "number", description: "The first time that the chart shows, in milliseconds. The default is the first start." },
      to: { type: "number", description: "The last time that the chart shows, in milliseconds. It is after from. The default is the last end." },
      series: { type: "array", items: { type: "string", minLength: 1 }, maxItems: 9, uniqueItems: true, description: "The names of the series, in the sequence of their colors and patterns. A series keeps its color when a filter removes a different series." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["row", "lane"],
        properties: { row: { type: ["integer", "null"], minimum: 0 }, lane: { type: ["string", "null"] } },
      },
      says: "A person chose a span, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/lanes.js", export: "mountLanes" },
  fits: [
    { words: ["lane", "lanes", "timeline", "schedule", "span", "spans", "booking", "bookings"], weight: 3 },
    { words: ["when", "shift", "session", "overlap", "busy", "occupied"], weight: 2 },
  ],
  preview: {
    props: { label: "The bookings of two rooms" },
    rows: {
      spans: [
        { lane: "Main hall", start: "2026-12-05T09:00:00Z", end: "2026-12-05T10:30:00Z", label: "Yoga" },
        { lane: "Main hall", start: "2026-12-05T11:00:00Z", end: "2026-12-05T13:00:00Z", label: "Food bank" },
        { lane: "Small room", start: "2026-12-05T09:30:00Z", end: "2026-12-05T12:00:00Z", label: "Chess club" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { spans: [{ lane: "Main hall", start: "2026-12-05", end: "2026-12-07" }] } },
      { props: { now: 60_000, from: 0, to: 120_000 }, rows: { spans: [{ lane: "A", start: 0, end: 60_000, label: "First" }, { lane: "A", start: 30_000, end: 90_000 }] } },
      { props: { series: ["Passed", "Failed"] }, rows: { spans: [{ lane: "A", start: 0, end: 60_000, series: "Failed" }] } },
    ],
    misfit: [
      { props: {}, rows: { spans: [{ lane: "A", start: 0, end: "soon" }] }, field: "/rows/spans/0/end" },
      { props: {}, rows: { spans: [{ lane: "A", start: 2, end: 1 }] }, field: "/rows/spans/0/end" },
      { props: {}, rows: { spans: [{ start: 0, end: 1 }] }, field: "/rows/spans/0/lane" },
      { props: { now: "noon" }, rows: { spans: [{ lane: "A", start: 0, end: 1 }] }, field: "/props/now" },
      { props: { series: "Failed" }, rows: { spans: [{ lane: "A", start: 0, end: 1 }] }, field: "/props/series" },
      { props: { colour: "red" }, rows: { spans: [{ lane: "A", start: 0, end: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

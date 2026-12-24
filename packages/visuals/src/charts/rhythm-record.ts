/**
 * The component record of the rhythms, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `categories`: each row is one rhythm, with its name and the count of its beats in one loop.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const RHYTHM_RECORD = {
  id: "chart.rhythm",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Rhythms",
  hint: "Beats against beats in one loop, for example 3 against 4. Each time is an exact fraction, and a zoom shows the next subdivisions.",
  icon: ["M3 8h18", "M3 16h18", "M5 8h.01", "M11 8h.01", "M17 8h.01", "M5 16h.01", "M9 16h.01", "M13 16h.01", "M17 16h.01"],
  layer: "chart",
  order: 32,
  accepts: [{ shape: "categories", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      loop: { type: "number", exclusiveMinimum: 0, description: "The time of one loop, in seconds. With no value, each time is only a part of the loop." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["name", "place"],
        properties: { name: { type: ["string", "null"] }, place: { type: ["string", "null"] } },
      },
      says: "A person chose a mark, or left the chart.",
    },
    {
      event: "beat",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["names", "place"],
        properties: { names: { type: "array", items: { type: "string" } }, place: { type: "string" } },
      },
      says: "The player went through a beat.",
    },
  ],
  module: { href: "/shared/visuals/charts/rhythm.js", export: "mountRhythm" },
  fits: [
    { words: ["rhythm", "rhythms", "polyrhythm", "beats", "beat"], weight: 3 },
    { words: ["loop", "period", "cycle", "against", "subdivision"], weight: 2 },
  ],
  preview: {
    props: { label: "Three beats against four", loop: 2 },
    rows: {
      items: [
        { name: "Right hand", value: 3 },
        { name: "Left hand", value: 4 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { items: [{ name: "Pulse", value: 1 }] } },
      { props: { label: "Five against seven", loop: 3.5 }, rows: { items: [{ name: "Bell", value: 5 }, { name: "Drum", value: 7 }] } },
    ],
    misfit: [
      { props: {}, rows: { items: [{ name: "Bell", value: "five" }] }, field: "/rows/items/0/value" },
      { props: {}, rows: { items: [{ value: 3 }] }, field: "/rows/items/0/name" },
      { props: { loop: 0 }, rows: { items: [{ name: "Bell", value: 5 }] }, field: "/props/loop" },
      { props: { colour: "red" }, rows: { items: [{ name: "Bell", value: 5 }] }, field: "/props/colour" },
    ],
  },
} as const;

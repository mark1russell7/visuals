/**
 * The component record of the queue, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `categories`: each row is an item that waits, with its name and its wait, in the order of service.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const QUEUE_RECORD = {
  id: "chart.queue",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Queue",
  hint: "The items that wait, as chips in the order of service. A bar below each chip fills with its wait.",
  icon: ["M3 7h4v7H3z", "M10 7h4v7h-4z", "M17 7h4v7h-4z", "M3 17h16"],
  layer: "chart",
  order: 31,
  accepts: [{ shape: "categories", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      aging: { type: "number", exclusiveMinimum: 0, description: "The wait that fills an aging bar. With no value, the longest wait fills a bar." },
    },
  },
  actions: [
    {
      event: "pick",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["index", "name"],
        properties: { index: { type: ["integer", "null"], minimum: 0 }, name: { type: ["string", "null"] } },
      },
      says: "A person chose an item, or left the chart.",
    },
  ],
  module: { href: "/shared/visuals/charts/queue.js", export: "mountQueue" },
  fits: [
    { words: ["queue", "queued", "backlog", "waiting", "waits"], weight: 3 },
    { words: ["wait", "pending", "next", "aged", "starved"], weight: 2 },
  ],
  preview: {
    props: { label: "The jobs that wait for memory", aging: 30 },
    rows: {
      items: [
        { name: "Typecheck", value: 42, size: 2, group: "Check" },
        { name: "Build the site", value: 18, size: 4, group: "Build" },
        { name: "Unit tests", value: 6, size: 1, group: "Check" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { items: [{ name: "Build", value: 0 }] } },
      { props: { label: "Jobs", aging: 5 }, rows: { items: [{ name: "Build", value: 3, size: 2, group: "A", level: "High" }, { name: "Test", value: 9 }] } },
    ],
    misfit: [
      { props: {}, rows: { items: [{ name: "Build", value: "long" }] }, field: "/rows/items/0/value" },
      { props: {}, rows: { items: [{ value: 1 }] }, field: "/rows/items/0/name" },
      { props: { aging: 0 }, rows: { items: [{ name: "Build", value: 1 }] }, field: "/props/aging" },
      { props: { colour: "red" }, rows: { items: [{ name: "Build", value: 1 }] }, field: "/props/colour" },
    ],
  },
} as const;

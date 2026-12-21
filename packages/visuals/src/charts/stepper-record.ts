/**
 * The component record of the stepper, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `sequence`: the steps in their order.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const STEPPER_RECORD = {
  id: "chart.stepper",
  version: "1.0.0",
  kind: "sequence",
  places: ["page"],
  title: "Stepper",
  hint: "The steps of a sequence, with a player that marks one step after the other.",
  icon: ["M4 5l8 7-8 7z", "M15 5h2v14h-2z", "M19 5h1v14h-1z"],
  layer: "chart",
  order: 70,
  accepts: [{ shape: "sequence", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the player for a person who does not see it." },
      interval: { type: "number", minimum: 100, description: "The time between two steps of a player that plays, in milliseconds. The default is 1000." },
      autoplay: { type: "boolean", description: "With true, the player plays from the start. A person who asks for less motion gets a player that waits." },
      loop: { type: "boolean", description: "With true, a player that plays starts again after the end." },
    },
  },
  actions: [
    {
      event: "step",
      payload: {
        type: "object",
        additionalProperties: false,
        required: ["index", "title"],
        properties: { index: { type: "integer", minimum: 0 }, title: { type: "string" } },
      },
      says: "The player went to a different step.",
    },
  ],
  module: { href: "/shared/visuals/charts/stepper.js", export: "mountStepper" },
  fits: [
    { words: ["step", "steps", "stepper", "player", "tick", "ticks", "walkthrough"], weight: 3 },
    { words: ["replay", "play", "stage", "stages", "plan", "order"], weight: 2 },
  ],
  preview: {
    props: { label: "The steps of a release" },
    rows: {
      items: [
        { title: "Merge the change", at: "09:00", state: "done" },
        { title: "Build the packages", at: "09:04", state: "done" },
        { title: "Publish to the registry", at: "09:20", state: "next" },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { items: [{ title: "Start" }] } },
      { props: { label: "Jobs", interval: 200, autoplay: true, loop: true }, rows: { items: [{ title: "First", at: "Mon" }, { title: "Second", state: "open" }] } },
    ],
    misfit: [
      { props: {}, rows: { items: [{ at: 1 }] }, field: "/rows/items/0/title" },
      { props: { interval: 5 }, rows: { items: [{ title: "Start" }] }, field: "/props/interval" },
      { props: { loop: "yes" }, rows: { items: [{ title: "Start" }] }, field: "/props/loop" },
      { props: { colour: "red" }, rows: { items: [{ title: "Start" }] }, field: "/props/colour" },
    ],
  },
} as const;

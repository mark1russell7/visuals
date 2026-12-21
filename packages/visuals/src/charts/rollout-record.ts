/**
 * The component record of the rollout, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `options`: each choice is a policy. Its measures `delay` and `wait` give one value for each sampled future.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const ROLLOUT_RECORD = {
  id: "chart.rollout",
  version: "1.0.0",
  kind: "chart",
  places: ["page"],
  title: "Rollout",
  hint: "Policies over the same sampled futures, as ridges of their cost. A control sets the weight of the delay against the wait.",
  icon: ["M3 20h18", "M4 17c3 0 4-6 7-6s4 6 7 6", "M4 11c3 0 4-5 7-5s4 5 7 5"],
  layer: "chart",
  order: 50,
  accepts: [{ shape: "options", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      weight: { type: "number", minimum: 0, description: "The first cost weight: the cost is weight times delay plus wait. The default is 1." },
      maxWeight: { type: "number", exclusiveMinimum: 0, description: "The largest cost weight of the control. The default is 20, or the first weight when it is larger." },
    },
  },
  actions: [
    {
      event: "weight",
      payload: { type: "object", additionalProperties: false, required: ["weight"], properties: { weight: { type: "number", minimum: 0 } } },
      says: "A person moved the control of the cost weight.",
    },
  ],
  module: { href: "/shared/visuals/charts/rollout.js", export: "mountRollout" },
  fits: [
    { words: ["rollout", "policy", "policies", "future", "futures", "simulation", "regret"], weight: 3 },
    { words: ["cost", "delay", "wait", "risk", "tradeoff", "sample"], weight: 2 },
  ],
  preview: {
    props: { label: "The cost of each rule for the big job", weight: 2 },
    rows: {
      options: [
        { id: "now", title: "Start now" },
        { id: "later", title: "Start after the queue" },
      ],
      measures: [
        { option: "now", name: "delay", value: 0 },
        { option: "now", name: "delay", value: 1 },
        { option: "now", name: "delay", value: 0 },
        { option: "now", name: "wait", value: 9 },
        { option: "now", name: "wait", value: 12 },
        { option: "now", name: "wait", value: 7 },
        { option: "later", name: "delay", value: 4 },
        { option: "later", name: "delay", value: 6 },
        { option: "later", name: "delay", value: 3 },
        { option: "later", name: "wait", value: 2 },
        { option: "later", name: "wait", value: 3 },
        { option: "later", name: "wait", value: 1 },
      ],
    },
  },
  tests: {
    fit: [
      { props: {}, rows: { options: [{ id: "a", title: "A" }], measures: [{ option: "a", name: "delay", value: 1 }, { option: "a", name: "wait", value: 2 }] } },
      { props: { label: "Cost", weight: 0, maxWeight: 4 }, rows: { options: [{ id: 1, title: "A" }, { id: 2, title: "B" }] } },
    ],
    misfit: [
      { props: {}, rows: { options: [{ id: "a", title: "A" }], measures: [{ option: "a", name: "delay", value: "soon" }] }, field: "/rows/measures/0/value" },
      { props: {}, rows: { options: [{ id: "a", title: "A" }], measures: [{ option: "b", name: "delay", value: 1 }] }, field: "/rows/measures/0/option" },
      { props: { weight: -1 }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/weight" },
      { props: { maxWeight: 0 }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/maxWeight" },
      { props: { colour: "red" }, rows: { options: [{ id: "a", title: "A" }] }, field: "/props/colour" },
    ],
  },
} as const;

/**
 * The component record of the view of a task graph, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `graph`: each node is a task, and each edge goes to a task that waits for it.
 * The finish times of the runs come in the prop `finish`, for example from a Monte Carlo over the graph.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const DAG_RECORD = {
  id: "chart.dag",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Task finish",
  hint: "The finish time of a task graph for each count of workers, with its critical path and the spread of the runs.",
  icon: ["M3 4h6v4H3z", "M3 16h6v4H3z", "M15 10h6v4h-6z", "M9 6h3v6h3", "M9 18h3v-6"],
  layer: "chart",
  order: 62,
  accepts: [{ shape: "graph", min: 1 }],
  props: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    additionalProperties: false,
    required: ["finish"],
    properties: {
      label: { type: "string", minLength: 1, description: "The name of the chart for a person who does not see it." },
      workers: { type: "integer", minimum: 1, description: "The first count of workers of the chart." },
      finish: {
        type: "array",
        minItems: 1,
        description: "One result for each count of workers, in increasing order of the count.",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["workers", "p10", "p50", "p90"],
          properties: {
            workers: { type: "integer", minimum: 1 },
            p10: { type: "number", minimum: 0 },
            p50: { type: "number", minimum: 0 },
            p90: { type: "number", minimum: 0 },
            critical: { type: "object", additionalProperties: { type: "number", minimum: 0, maximum: 1 }, description: "For each task id, the share of the runs with the task on the critical path." },
            ends: { type: "array", items: { type: "number", minimum: 0 }, description: "The finish time of each run. The chart then draws the spread of the finish." },
          },
        },
      },
    },
  },
  actions: [
    {
      event: "workers",
      payload: { type: "object", additionalProperties: false, required: ["workers"], properties: { workers: { type: "integer", minimum: 1 } } },
      says: "A person chose a count of workers.",
    },
    {
      event: "task",
      payload: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: "string" } } },
      says: "A person chose a task.",
    },
  ],
  module: { href: "/shared/visuals/charts/dag.js", export: "mountDag" },
  fits: [
    { words: ["critical", "finish", "makespan", "workers", "tasks", "bottleneck"], weight: 3 },
    { words: ["parallel", "duration", "eta", "schedule", "carlo"], weight: 2 },
  ],
  preview: {
    props: {
      label: "The finish of the release",
      finish: [
        { workers: 1, p10: 10, p50: 12, p90: 15, critical: { build: 1, test: 1, docs: 1 } },
        { workers: 2, p10: 7, p50: 9, p90: 12, critical: { build: 1, test: 0.9, docs: 0.1 } },
      ],
    },
    rows: {
      nodes: [{ id: "build", label: "Build" }, { id: "test", label: "Test" }, { id: "docs", label: "Docs" }],
      edges: [
        { source: "build", target: "test" },
        { source: "build", target: "docs" },
      ],
    },
  },
  tests: {
    fit: [
      { props: { finish: [{ workers: 1, p10: 1, p50: 2, p90: 3 }] }, rows: { nodes: [{ id: "a" }], edges: [] } },
      { props: { label: "Jobs", workers: 2, finish: [{ workers: 2, p10: 1, p50: 2, p90: 3, critical: { "1": 0.5 }, ends: [1, 2, 3] }] }, rows: { nodes: [{ id: 1 }, { id: 2, label: "B" }], edges: [{ source: 1, target: 2 }] } },
    ],
    misfit: [
      { props: { finish: [{ workers: 1, p10: 1, p50: 2, p90: 3 }] }, rows: { nodes: [{ id: "a" }], edges: [{ source: "z", target: "a" }] }, field: "/rows/edges/0/source" },
      { props: { finish: [{ workers: 1, p10: 1, p50: "soon", p90: 3 }] }, rows: { nodes: [{ id: "a" }], edges: [] }, field: "/props/finish/0/p50" },
      { props: { finish: [{ workers: 0, p10: 1, p50: 2, p90: 3 }] }, rows: { nodes: [{ id: "a" }], edges: [] }, field: "/props/finish/0/workers" },
      { props: { finish: [{ workers: 1, p10: 1, p50: 2, p90: 3, critical: { a: 2 } }] }, rows: { nodes: [{ id: "a" }], edges: [] }, field: "/props/finish/0/critical/a" },
      { props: { finish: [{ workers: 1, p10: 1, p50: 2, p90: 3 }], colour: "red" }, rows: { nodes: [{ id: "a" }], edges: [] }, field: "/props/colour" },
    ],
  },
} as const;

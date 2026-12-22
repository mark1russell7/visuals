import type { GraphInput } from "@mark1russell7/visuals/charts/graph";

/** One sample of the graph view of the page: its data, its texts and its name. */
export interface GraphSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly input: GraphInput;
}

/** The samples of the graph view: services, jobs with their states, a tree of teams, and a graph with a fault. */
export const GRAPH_SAMPLES: readonly GraphSample[] = [
  {
    id: "services",
    title: "The services of a small shop",
    name: "Services",
    read: "Each arrow goes from a service to a service that it calls. The arrows go around the boxes.",
    input: {
      shape: "graph",
      data: {
        nodes: [
          { id: "web", label: "Web shop" },
          { id: "api", label: "Orders API" },
          { id: "pay", label: "Payments" },
          { id: "stock", label: "Stock" },
          { id: "queue", label: "Queue" },
          { id: "mail", label: "Mail" },
          { id: "db", label: "Database" },
        ],
        edges: [
          { source: "web", target: "api" },
          { source: "web", target: "stock" },
          { source: "api", target: "pay" },
          { source: "api", target: "queue" },
          { source: "api", target: "db" },
          { source: "queue", target: "mail" },
          { source: "stock", target: "db" },
          { source: "pay", target: "db" },
        ],
      },
    },
  },
  {
    id: "jobs",
    title: "The jobs of a release",
    name: "Jobs",
    read: "Each arrow goes from a job to a job that waits for it. The sign in a box tells the state of the job.",
    input: {
      shape: "graph",
      data: {
        nodes: [
          { id: "types", label: "Types", state: "done", tone: "good" },
          { id: "units", label: "Unit tests", state: "done", tone: "good" },
          { id: "build", label: "Build", state: "running", tone: "warning" },
          { id: "browser", label: "Browser tests", state: "failed", tone: "critical" },
          { id: "size", label: "Size budget", state: "waits", tone: "unknown" },
          { id: "publish", label: "Publish", state: "waits", tone: "unknown" },
          { id: "notes", label: "Notes", state: "late", tone: "serious" },
        ],
        edges: [
          { source: "types", target: "build" },
          { source: "units", target: "build" },
          { source: "types", target: "browser" },
          { source: "build", target: "size" },
          { source: "size", target: "publish" },
          { source: "browser", target: "publish" },
          { source: "notes", target: "publish" },
        ],
      },
    },
  },
  {
    id: "teams",
    title: "The teams of a small company",
    name: "Teams",
    read: "Each team is below the team that it reports to. A team with no parent starts its own tree.",
    input: {
      shape: "tree",
      data: {
        nodes: [
          { id: "lead", label: "Lead" },
          { id: "product", label: "Product", parent: "lead" },
          { id: "build", label: "Engineering", parent: "lead" },
          { id: "web", label: "Web", parent: "build" },
          { id: "data", label: "Data", parent: "build" },
          { id: "ops", label: "Operations", parent: "build" },
          { id: "design", label: "Design", parent: "product" },
          { id: "board", label: "Board" },
          { id: "audit", label: "Audit", parent: "board" },
        ],
      },
    },
  },
  {
    id: "fault",
    title: "A graph with an edge to a missing node",
    name: "A fault",
    read: "The view cannot draw data with a fault. It shows the fault and the table of the data.",
    input: {
      shape: "graph",
      data: {
        nodes: [{ id: "web", label: "Web shop" }, { id: "api", label: "Orders API" }],
        edges: [
          { source: "web", target: "api" },
          { source: "api", target: "cache" },
        ],
      },
    },
  },
];

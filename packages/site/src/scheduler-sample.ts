/** The sample data of the scheduler demo. Each value is made up. */
import type { Dag } from "@mark1russell7/visuals/charts/dag";
import type { Lens } from "@mark1russell7/visuals/charts/lenses";
import type { Rollout } from "@mark1russell7/visuals/charts/rollout";

/** One job of the queue of the player, with its size. */
export interface SampleJob {
  readonly name: string;
  readonly size: number;
}

/** The jobs that wait, the oldest first. */
export const JOBS: readonly SampleJob[] = [
  { name: "typecheck", size: 3 },
  { name: "build", size: 6 },
  { name: "lint", size: 1 },
  { name: "test", size: 4 },
  { name: "docs", size: 2 },
];

/** The rules for the next job. Each of them is one lens. */
export const LENSES: readonly Lens[] = [
  { id: "oldest", name: "Oldest first", say: "The job that waits the longest starts first." },
  { id: "shortest", name: "Shortest first", say: "The smallest job starts first." },
  { id: "largest", name: "Largest first", say: "The largest job starts first." },
];

/** This function gives the jobs that wait, in the order of a lens. */
export function orderOf(jobs: readonly SampleJob[], lens: string | undefined): readonly SampleJob[] {
  if (lens === "shortest") return [...jobs].sort((a, b) => a.size - b.size);
  if (lens === "largest") return [...jobs].sort((a, b) => b.size - a.size);
  return jobs;
}

/** The count of the futures of the rollout. */
const FUTURES = 200;

/** This function gives the futures of one policy from the same draws, so the future `i` of each policy is the same day. */
function policy(id: string, name: string, delay: number, wait: number): Rollout["policies"][number] {
  // A fixed sequence with no seed: the fraction parts of the multiples of two irrational numbers.
  const draw = (at: number, step: number): number => 0.4 + 1.2 * ((at * step) % 1);
  return {
    id,
    name,
    delay: Array.from({ length: FUTURES }, (_, at) => Math.round(delay * draw(at + 1, Math.SQRT2) * 10) / 10),
    wait: Array.from({ length: FUTURES }, (_, at) => Math.round(wait * draw(at + 1, Math.sqrt(3)) * 10) / 10),
  };
}

/** Three rules for a large job that waits for room: the delay is its wait, and the wait is the wait of the short jobs. */
export const ROLLOUT: Rollout = {
  policies: [policy("hold", "Hold the room", 4, 90), policy("backfill", "Backfill", 7, 45), policy("fill", "Fill freely", 24, 20)],
};

/** A release as a graph of tasks, with the results of made-up runs for one, two and three workers. */
export const DAG: Dag = {
  tasks: [
    { id: "core", name: "Core" },
    { id: "model", name: "Model", deps: ["core"] },
    { id: "views", name: "Views", deps: ["core"] },
    { id: "docs", name: "Docs", deps: ["views"] },
    { id: "release", name: "Release", deps: ["model", "docs"] },
  ],
  finish: [
    { workers: 1, p10: 17, p50: 21, p90: 27, critical: { core: 1, model: 0.45, views: 0.55, docs: 0.55, release: 1 } },
    { workers: 2, p10: 12, p50: 15, p90: 20, critical: { core: 1, model: 0.34, views: 0.66, docs: 0.66, release: 1 } },
    { workers: 3, p10: 12, p50: 15, p90: 20, critical: { core: 1, model: 0.34, views: 0.66, docs: 0.66, release: 1 } },
  ],
};

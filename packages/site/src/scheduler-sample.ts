/** The sample data of the scheduler demo. Each value is made up, and the runs of the task graph come from a seeded generator. */
import { random, type Random } from "@mark1russell7/rigor-generators";
import { dagFinishOf, type Dag, type DagRun } from "@mark1russell7/visuals/charts/dag";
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

/** One task of the release, with the median of its size in days. */
interface SampleTask {
  readonly id: string;
  readonly name: string;
  readonly days: number;
  readonly deps: readonly string[];
}

/** A release as a graph of tasks. Each size is made up. */
const TASKS: readonly SampleTask[] = [
  { id: "core", name: "Core", days: 5, deps: [] },
  { id: "model", name: "Model", days: 6, deps: ["core"] },
  { id: "views", name: "Views", days: 4, deps: ["core"] },
  { id: "docs", name: "Docs", days: 3, deps: ["views"] },
  { id: "release", name: "Release", days: 2, deps: ["model", "docs"] },
];

/** The count of the runs for each count of workers. */
export const RUNS = 2000;

/** The spread of the size of a task: the standard deviation of the log of the size. */
const SPREAD = 0.45;

/**
 * This function gives one run of the release with `workers` workers.
 * Each size has a lognormal law with its median. A ready task with the longest work after it starts first.
 * The critical path goes back from the last task, through the dependency that ended at the start of each task.
 * A task that waited for a worker has no such dependency, so its path stops there.
 */
export function runOnce(draw: Random, workers: number): DagRun {
  const tail = new Map<string, number>();
  const tailOf = (task: SampleTask): number =>
    tail.get(task.id) ?? tail.set(task.id, task.days + Math.max(0, ...TASKS.filter((next) => next.deps.includes(task.id)).map(tailOf))).get(task.id) ?? 0;
  const size = new Map(TASKS.map((task) => [task.id, task.days * Math.exp(SPREAD * draw.normal() - (SPREAD * SPREAD) / 2)]));
  const start = new Map<string, number>();
  const end = new Map<string, number>();
  let now = 0;
  while (end.size < TASKS.length) {
    const running = TASKS.filter((task) => start.has(task.id) && !end.has(task.id));
    const ready = TASKS.filter((task) => !start.has(task.id) && task.deps.every((dep) => (end.get(dep) ?? Infinity) <= now)).sort((a, b) => tailOf(b) - tailOf(a));
    for (const task of ready.slice(0, Math.max(0, workers - running.length))) start.set(task.id, now);
    const next = TASKS.filter((task) => start.has(task.id) && !end.has(task.id)).sort((a, b) => (start.get(a.id) ?? 0) + (size.get(a.id) ?? 0) - (start.get(b.id) ?? 0) - (size.get(b.id) ?? 0))[0];
    if (next === undefined) break;
    now = (start.get(next.id) ?? 0) + (size.get(next.id) ?? 0);
    end.set(next.id, now);
  }
  const critical: string[] = [];
  let at = TASKS.reduce((last, task) => ((end.get(task.id) ?? 0) > (end.get(last.id) ?? 0) ? task : last));
  for (let task: SampleTask | undefined = at; task !== undefined; ) {
    critical.push(task.id);
    at = task;
    const begin = start.get(at.id) ?? 0;
    task = TASKS.filter((dep) => at.deps.includes(dep.id) && Math.abs((end.get(dep.id) ?? 0) - begin) < 1e-9)[0];
  }
  return { end: now, critical };
}

/** A release as a graph of tasks, with the seeded results for one, two and three workers. */
export const DAG: Dag = {
  tasks: TASKS.map(({ id, name, deps }) => ({ id, name, deps })),
  finish: [1, 2, 3].map((workers) => {
    const draw = random(`visuals-site/scheduler-dag/${String(workers)}`);
    return dagFinishOf(workers, Array.from({ length: RUNS }, () => runOnce(draw, workers)));
  }),
};

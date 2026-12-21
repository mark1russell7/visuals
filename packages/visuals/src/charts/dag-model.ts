/**
 * The model of the finish dates of a task graph: the quantiles of the finish for each count of workers, and the critical path.
 *
 * A producer gets the results from a Monte Carlo over the graph, one time for each count, for example from `simulate` of `@mark1russell7/scheduler`.
 * The model has no simulation, no layout and no page.
 */
import { stronglyConnectedComponents } from "@mark1russell7/collections/graph";

/** One task of the graph. */
export interface DagTask {
  readonly id: string;
  readonly name: string;
  /** The ids of the tasks that must end before this task starts. */
  readonly deps?: readonly string[] | undefined;
}

/** The result of the runs with one count of workers. */
export interface DagFinish {
  readonly workers: number;
  /** The time of the finish of the graph, at the quantiles 0.1, 0.5 and 0.9 of the runs. */
  readonly p10: number;
  readonly p50: number;
  readonly p90: number;
  /** For each task id, the share of the runs with the task on the critical path, from 0 to 1. A task with no share has 0. */
  readonly critical: Readonly<Record<string, number>>;
  /** The finish time of each run, if the producer gives the runs. The view then draws the spread of the finish. `dagFinishOf` gives it. */
  readonly ends?: readonly number[] | undefined;
}

/** A task graph and the results of its runs. */
export interface Dag {
  readonly tasks: readonly DagTask[];
  /** One result for each count of workers, in increasing order of the count. */
  readonly finish: readonly DagFinish[];
}

/** One fault of a task graph or of its results. */
export interface DagFault {
  readonly code: "duplicate" | "name" | "dependency" | "cycle" | "workers" | "quantiles" | "share" | "ends";
  /** The part with the fault, for example `finish[1]`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** This function gives the faults of a task graph and of its results. A view draws no picture of data with a fault. */
export function checkDag(dag: Dag): readonly DagFault[] {
  const faults: DagFault[] = [];
  const fault = (code: DagFault["code"], part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const ids = new Set<string>();
  dag.tasks.forEach((task, at) => {
    const part = `tasks[${String(at)}]`;
    if (ids.has(task.id)) fault("duplicate", part, `${part} has the id ${task.id} of a task before it`);
    ids.add(task.id);
    if (task.name === "") fault("name", part, `${part} has an empty name`);
  });
  const byId = new Map(dag.tasks.map((task) => [task.id, task]));
  dag.tasks.forEach((task, at) => {
    for (const dep of task.deps ?? []) if (!ids.has(dep)) fault("dependency", `tasks[${String(at)}].deps`, `${task.id} depends on ${dep}, and no task has that id`);
  });
  const deps = (id: string): readonly string[] => (byId.get(id)?.deps ?? []).filter((dep) => ids.has(dep));
  for (const group of stronglyConnectedComponents([...ids], deps)) {
    const [first] = group;
    if (first !== undefined && (group.length > 1 || deps(first).includes(first))) fault("cycle", "tasks", `the tasks ${[...group].sort().join(", ")} depend on each other`);
  }
  let before = 0;
  dag.finish.forEach((result, at) => {
    const part = `finish[${String(at)}]`;
    if (!(Number.isInteger(result.workers) && result.workers > before)) fault("workers", part, `${part}.workers is ${String(result.workers)}, not a whole number above ${String(before)}`);
    else before = result.workers;
    const { p10, p50, p90 } = result;
    if (!(Number.isFinite(p90) && p10 >= 0 && p10 <= p50 && p50 <= p90)) fault("quantiles", part, `${part} has the quantiles ${String(p10)}, ${String(p50)} and ${String(p90)}, not three times in increasing order`);
    for (const [id, share] of Object.entries(result.critical)) if (!(share >= 0 && share <= 1)) fault("share", `${part}.critical`, `${part}.critical has the share ${String(share)} for ${id}, not from 0 to 1`);
    const end = result.ends?.find((value) => !(value >= 0 && value < Infinity));
    if (end !== undefined) fault("ends", `${part}.ends`, `${part}.ends has the time ${String(end)}, not a finite time of 0 or more`);
  });
  return faults;
}

/** This function gives the share of a task, or 0 for a task with no share. */
export function criticalShare(critical: Readonly<Record<string, number>>, id: string): number {
  return Object.hasOwn(critical, id) ? (critical[id] ?? 0) : 0;
}

/**
 * This function gives the critical path of a graph from the shares of its tasks, from the first task to the last task.
 *
 * The path ends at the task with the highest share of the tasks that no task depends on.
 * Before each task comes its dependency with the highest share. A tie goes to the task that comes first in the list.
 * A graph with a fault, or a graph with no share above 0, gives an empty list.
 */
export function criticalPath(tasks: readonly DagTask[], critical: Readonly<Record<string, number>>): readonly string[] {
  if (checkDag({ tasks, finish: [] }).length > 0) return [];
  const order = new Map(tasks.map((task, at) => [task.id, at]));
  const needed = new Set(tasks.flatMap((task) => task.deps ?? []));
  const highest = (ids: readonly string[]): string | undefined =>
    [...ids].sort((a, b) => criticalShare(critical, b) - criticalShare(critical, a) || (order.get(a) ?? 0) - (order.get(b) ?? 0))[0];
  let id = highest(tasks.filter((task) => !needed.has(task.id)).map((task) => task.id));
  if (id === undefined || criticalShare(critical, id) === 0) return [];
  const path: string[] = [];
  while (id !== undefined) {
    path.unshift(id);
    id = highest(tasks[order.get(id) ?? 0]?.deps ?? []);
  }
  return path;
}

/** The part of the finish time that one more worker must save, so that the worker is of use. */
export const DAG_KNEE_GAIN = 0.05;

/**
 * This function gives the count of workers after which one more step saves less than `gain` of the median finish.
 * It gives `undefined` when each step of the results saves `gain` or more, and for one result.
 */
export function dagKnee(finish: readonly DagFinish[], gain: number = DAG_KNEE_GAIN): number | undefined {
  const at = finish.findIndex((result, index) => {
    const before = finish[index - 1];
    return before !== undefined && before.p50 - result.p50 < gain * before.p50;
  });
  return at < 0 ? undefined : finish[at - 1]?.workers;
}

/**
 * The model of a rollout explorer: policies over the same sampled futures, with the price of each choice.
 *
 * A choice can delay one piece of work to let other work go first. Each future gives two measures for each policy:
 * the delay of the work that waits for the choice, and the wait of the other work. The cost is `weight × delay + wait`.
 * The producer gives the results of its simulation. The model has no simulation and no page.
 */
import { linearHistogram, mean, quantileSorted, sorted } from "@mark1russell7/rigor-statistics";
import { niceAxis, type ChartAxis } from "./axis.ts";

/** One policy, with its measures in each future. */
export interface RolloutPolicy {
  readonly id: string;
  readonly name: string;
  /** The delay of the work that can wait for the choice, one value for each future. */
  readonly delay: readonly number[];
  /** The wait of the other work, one value for each future, in the same sequence of the futures. */
  readonly wait: readonly number[];
}

/** The policies over the same futures. The future `i` of each policy has the same random draws. */
export interface Rollout {
  readonly policies: readonly RolloutPolicy[];
}

/** One fault of a rollout. */
export interface RolloutFault {
  readonly code: "duplicate" | "name" | "length" | "number" | "weight";
  /** The part with the fault, for example `policies[1].delay`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** This function gives the faults of a rollout and of its cost weight. A chart draws no picture of data with a fault. */
export function checkRollout(rollout: Rollout, weight: number): readonly RolloutFault[] {
  const faults: RolloutFault[] = [];
  const fault = (code: RolloutFault["code"], part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  if (!(Number.isFinite(weight) && weight >= 0)) fault("weight", "weight", `weight is ${String(weight)}, not a finite number of 0 or more`);
  const seen = new Set<string>();
  const futures = rollout.policies[0]?.delay.length ?? 0;
  rollout.policies.forEach((policy, at) => {
    const part = `policies[${String(at)}]`;
    if (seen.has(policy.id)) fault("duplicate", part, `${part} has the id ${policy.id} of a policy before it`);
    seen.add(policy.id);
    if (policy.name === "") fault("name", part, `${part} has an empty name`);
    for (const measure of ["delay", "wait"] as const) {
      const values = policy[measure];
      if (values.length !== futures) fault("length", `${part}.${measure}`, `${part}.${measure} has ${String(values.length)} futures, and the first policy has ${String(futures)}`);
      if (!values.every((value) => Number.isFinite(value) && value >= 0)) fault("number", `${part}.${measure}`, `${part}.${measure} has a value that is not a finite number of 0 or more`);
    }
  });
  return faults;
}

/** The facts of one policy at one cost weight. */
export interface RolloutRow {
  readonly id: string;
  readonly name: string;
  readonly delay: number;
  readonly wait: number;
  /** The mean cost over the futures. */
  readonly cost: number;
  readonly p10: number;
  readonly p50: number;
  readonly p90: number;
  /**
   * The opportunity cost: the mean, over the futures, of the cost of this policy less the lowest cost of a policy in that future.
   * A policy that is the best in each future has 0.
   */
  readonly regret: number;
  /** The share of the futures in which this policy has the lowest cost. A tie gives each of its policies an equal part. */
  readonly wins: number;
  /** This value is true for the policy with the lowest mean cost. The first one of a tie has it. */
  readonly best: boolean;
}

/** This function gives the cost of each future of a policy at a cost weight. */
export function rolloutCosts(policy: RolloutPolicy, weight: number): number[] {
  return policy.delay.map((delay, at) => weight * delay + (policy.wait[at] ?? 0));
}

/** This function gives one row for each policy at a cost weight, in the sequence of the policies. A rollout with no future has no row. */
export function rolloutRows(rollout: Rollout, weight: number): readonly RolloutRow[] {
  const costs = rollout.policies.map((policy) => rolloutCosts(policy, weight));
  const futures = costs[0]?.length ?? 0;
  if (futures === 0) return [];
  const least = Array.from({ length: futures }, (_, at) => Math.min(...costs.map((list) => list[at] ?? Number.POSITIVE_INFINITY)));
  const shares = costs.map(() => 0);
  for (let at = 0; at < futures; at += 1) {
    const winners = costs.flatMap((list, policy) => (list[at] === least[at] ? [policy] : []));
    for (const policy of winners) shares[policy] = (shares[policy] ?? 0) + 1 / winners.length;
  }
  const means = costs.map((list) => mean(list));
  const lowest = means.indexOf(Math.min(...means));
  return rollout.policies.map((policy, at): RolloutRow => {
    const list = costs[at] ?? [];
    const order = sorted(list);
    return {
      id: policy.id,
      name: policy.name,
      delay: mean(policy.delay),
      wait: mean(policy.wait),
      cost: means[at] ?? 0,
      p10: quantileSorted(order, 0.1),
      p50: quantileSorted(order, 0.5),
      p90: quantileSorted(order, 0.9),
      regret: mean(list.map((cost, future) => cost - (least[future] ?? 0))),
      wins: (shares[at] ?? 0) / futures,
      best: at === lowest,
    };
  });
}

/** The count of the parts of the axis of a ridge. */
export const ROLLOUT_BINS = 36;

/**
 * The axis of the ridges ends at this quantile of all costs when the largest cost is past `AXIS_TAIL` times it.
 * A few very large costs then do not press each ridge to the left.
 */
const AXIS_QUANTILE = 0.98;
const AXIS_TAIL = 1.5;

/** One ridge: the shape of the costs of one policy over the axis. */
export interface RolloutRidge {
  readonly id: string;
  /** The height of each part of the axis, from 0 to 1. The part with the most futures of this policy has 1. */
  readonly heights: readonly number[];
  /** The place of the median cost on the axis, from 0 to 1. */
  readonly median: number;
}

/** The ridges of a rollout on one axis of costs. */
export interface RolloutRidges {
  readonly axis: ChartAxis;
  readonly ridges: readonly RolloutRidge[];
  /** This value is true when some cost is above the axis. The last part of each ridge holds these costs. */
  readonly clipped: boolean;
}

/**
 * This function gives the count of the costs in each part of the axis from 0 to `max`.
 * The last part also holds the costs above `max`. An axis with no length puts each cost in the first part.
 */
function ridgeCounts(costs: readonly number[], max: number): readonly number[] {
  if (!(max > 0)) return Array.from({ length: ROLLOUT_BINS }, (_, at) => (at === 0 ? costs.length : 0));
  return linearHistogram(costs, { lo: 0, hi: max, bins: ROLLOUT_BINS, clamp: true }).counts;
}

/** This function gives the ridges of a rollout at a cost weight: one shape for each policy, on the same axis from 0. */
export function rolloutRidges(rollout: Rollout, weight: number): RolloutRidges {
  const costs = rollout.policies.map((policy) => rolloutCosts(policy, weight));
  const all = sorted(costs.flat());
  const largest = all.at(-1) ?? 0;
  const usual = all.length === 0 ? 0 : quantileSorted(all, AXIS_QUANTILE);
  const axis = niceAxis(0, largest > AXIS_TAIL * usual ? usual : largest, 5, { floor: 0 });
  const part = (value: number): number => (axis.max > 0 ? Math.min(value / axis.max, 1) : 0);
  const ridges = rollout.policies.map((policy, at): RolloutRidge => {
    const list = costs[at] ?? [];
    const counts = ridgeCounts(list, axis.max);
    const most = Math.max(1, ...counts);
    return { id: policy.id, heights: counts.map((count) => count / most), median: list.length === 0 ? 0 : part(quantileSorted(sorted(list), 0.5)) };
  });
  return { axis, ridges, clipped: largest > axis.max };
}

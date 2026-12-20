/**
 * The model of the spread of the finish of a task graph, from the samples of a Monte Carlo over the graph.
 *
 * The input is one record for each run: the finish time and the tasks of the critical path of the run.
 * A producer makes the runs, for example `simulate` of `@mark1russell7/scheduler`. The model has no simulation and no page.
 */
import { quantileSorted, sorted } from "@mark1russell7/rigor-statistics";
import type { DagFinish } from "./dag-model.ts";

/** One run of a Monte Carlo over a task graph. */
export interface DagRun {
  /** The time of the finish of the graph in the run, or `null` for a run with no finish in its horizon. */
  readonly end: number | null;
  /** The ids of the tasks on the critical path of the run. */
  readonly critical?: readonly string[] | undefined;
}

/**
 * The band of a part of the spread.
 * The band `half` goes to the median, the band `most` goes from the median to the quantile 0.9, and the band `tail` is above it.
 */
export type DagBand = "half" | "most" | "tail";

/** The bands of the spread, in the order of the time. */
export const DAG_BANDS: readonly DagBand[] = ["half", "most", "tail"];

/** One bin of the spread: the runs with a finish from `from` to `to`. */
export interface DagBin {
  readonly from: number;
  readonly to: number;
  /** The count of the runs with a finish in the bin. Each bin holds its start. Only the last bin also holds its end. */
  readonly count: number;
  /** The band of the middle of the bin. */
  readonly band: DagBand;
}

/** One band of the spread: the range of its times and the count of its runs. */
export interface DagBandRange {
  readonly band: DagBand;
  readonly from: number;
  readonly to: number;
  /** The count of the runs with a finish in the band. The band `half` holds its start and its end. Each other band holds its end, but not its start. */
  readonly count: number;
}

/** The spread of the finish times of the runs. */
export interface DagSpread {
  /** The count of the runs with a finite finish. */
  readonly runs: number;
  readonly p10: number;
  readonly p50: number;
  readonly p90: number;
  /** The bins of equal width from the first finish to the last finish. */
  readonly bins: readonly DagBin[];
  /** The three bands, in the order of `DAG_BANDS`. */
  readonly bands: readonly DagBandRange[];
}

/** The count of the bins of a spread when the caller gives none. */
export const DAG_SPREAD_BINS = 30;

/** This function gives the band of a time from the median and the quantile 0.9. */
const bandOf = (value: number, p50: number, p90: number): DagBand => (value <= p50 ? "half" : value <= p90 ? "most" : "tail");

/**
 * This function gives the spread of the finish times of the runs: the quantiles 0.1, 0.5 and 0.9, the bins and the bands.
 * It uses only the finite times. It gives `undefined` when no time is finite.
 * The quantiles use the linear method of `@mark1russell7/rigor-statistics`.
 * Equal times give one bin.
 */
export function dagSpread(ends: readonly number[], bins: number = DAG_SPREAD_BINS): DagSpread | undefined {
  const values = sorted(ends.filter((value) => Number.isFinite(value)));
  const low = values[0];
  const high = values.at(-1);
  if (low === undefined || high === undefined) return undefined;
  const p10 = quantileSorted(values, 0.1);
  const p50 = quantileSorted(values, 0.5);
  const p90 = quantileSorted(values, 0.9);
  const count = high > low ? Math.max(1, Math.floor(bins)) : 1;
  const width = (high - low) / count;
  const counts = new Array<number>(count).fill(0);
  for (const value of values) {
    const at = Math.min(count - 1, Math.floor((value - low) / (width || 1)));
    counts[at] = (counts[at] ?? 0) + 1;
  }
  const edge = (at: number): number => (at === count ? high : low + at * width);
  const made = counts.map((runs, at) => ({ from: edge(at), to: edge(at + 1), count: runs, band: bandOf((edge(at) + edge(at + 1)) / 2, p50, p90) }));
  const ends3 = [p50, p90, high];
  const bands = DAG_BANDS.map((band, at) => ({
    band,
    from: at === 0 ? low : (ends3[at - 1] ?? high),
    to: ends3[at] ?? high,
    count: values.filter((value) => bandOf(value, p50, p90) === band).length,
  }));
  return { runs: values.length, p10, p50, p90, bins: made, bands };
}

/**
 * This function gives the result of the runs with one count of workers, for the view of a task graph.
 * The quantiles come from the finite finish times. The share of a task is its count of runs on the critical path, divided by the count of the runs.
 * The result keeps each finite finish time in `ends`, so the view draws the spread. A run with no finite finish counts only in the shares.
 * No run with a finite finish gives the quantiles 0.
 */
export function dagFinishOf(workers: number, runs: readonly DagRun[]): DagFinish {
  const ends = runs.flatMap((run) => (run.end !== null && Number.isFinite(run.end) ? [run.end] : []));
  const spread = dagSpread(ends, 1);
  const counts: Record<string, number> = {};
  for (const run of runs) for (const id of new Set(run.critical ?? [])) counts[id] = (counts[id] ?? 0) + 1;
  const critical = Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, count / runs.length]));
  return { workers, p10: spread?.p10 ?? 0, p50: spread?.p50 ?? 0, p90: spread?.p90 ?? 0, critical, ends };
}

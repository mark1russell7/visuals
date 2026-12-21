// The gate of the home of the histograms: the ridges of the rollout and the spread of a task graph count their values with `linearHistogram` of `@mark1russell7/rigor-statistics`, not with a local loop.
import { seedOf } from "@mark1russell7/rigor-generators";
import * as statistics from "@mark1russell7/rigor-statistics";
import fc from "fast-check";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dagSpread } from "./dag-runs.ts";
import { ROLLOUT_BINS, rolloutCosts, rolloutRidges, type Rollout } from "./rollout-model.ts";

vi.mock("@mark1russell7/rigor-statistics", async (load) => {
  const actual = await load<typeof import("@mark1russell7/rigor-statistics")>();
  return { ...actual, linearHistogram: vi.fn(actual.linearHistogram) };
});

const histogram = vi.mocked(statistics.linearHistogram);

/** The count of the costs in each part of the axis from 0 to `max`, as the rollout counted them before. The last part holds the costs past the end. */
function oldRidgeCounts(costs: readonly number[], max: number): number[] {
  const counts = new Array<number>(ROLLOUT_BINS).fill(0);
  for (const cost of costs) {
    const part = max > 0 ? Math.min(cost / max, 1) : 0;
    const bin = Math.min(ROLLOUT_BINS - 1, Math.floor(part * ROLLOUT_BINS));
    counts[bin] = (counts[bin] ?? 0) + 1;
  }
  return counts;
}

/** The policies of a rollout: each one has the same count of futures, with costs of 0 or more. */
const rollouts = fc.integer({ min: 0, max: 40 }).chain((futures) => {
  const measures = fc.array(fc.oneof(fc.double({ min: 0, max: 500, noNaN: true }), fc.integer({ min: 0, max: 30 })), { minLength: futures, maxLength: futures });
  const policy = fc.record({ delay: measures, wait: measures });
  return fc.array(policy, { minLength: 1, maxLength: 4 }).map((list): Rollout => ({ policies: list.map((measure, at) => ({ id: `p${String(at)}`, name: `P${String(at)}`, ...measure })) }));
});

describe("the home of the histograms of the charts", () => {
  beforeEach(() => {
    histogram.mockClear();
  });

  it("counts the ridges of a rollout with linearHistogram, on the axis from 0, with the costs past the end in the last part", () => {
    const rollout: Rollout = { policies: [{ id: "a", name: "A", delay: [1, 2, 3], wait: [4, 5, 60] }] };
    const { axis } = rolloutRidges(rollout, 1);
    expect(histogram).toHaveBeenCalledTimes(1);
    expect(histogram.mock.calls[0]?.[1]).toEqual({ lo: 0, hi: axis.max, bins: ROLLOUT_BINS, clamp: true });
  });

  it("counts the spread of a task graph with linearHistogram, from the first finish to the last", () => {
    dagSpread([3, 1, 2, 9], 4);
    expect(histogram).toHaveBeenCalledTimes(1);
    expect(histogram.mock.calls[0]?.[1]).toEqual({ lo: 1, hi: 9, bins: 4 });
    histogram.mockClear();
    dagSpread([5, 5, 5], 4);
    expect(histogram).not.toHaveBeenCalled();
  });

  it("gives the same ridge heights as the old local count", () => {
    fc.assert(
      fc.property(rollouts, fc.double({ min: 0, max: 20, noNaN: true }), (rollout, weight) => {
        const { axis, ridges } = rolloutRidges(rollout, weight);
        return rollout.policies.every((policy, at) => {
          const counts = oldRidgeCounts(rolloutCosts(policy, weight), axis.max);
          const most = Math.max(1, ...counts);
          return JSON.stringify(ridges[at]?.heights) === JSON.stringify(counts.map((count) => count / most));
        });
      }),
      { seed: seedOf("charts/histogram-home-ridges"), numRuns: 200 },
    );
  });
});

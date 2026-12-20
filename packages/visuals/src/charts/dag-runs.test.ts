import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { checkDag, type Dag } from "./dag-model.ts";
import { DAG_BANDS, dagFinishOf, dagSpread, type DagRun } from "./dag-runs.ts";
import { createDag } from "./dag-view.ts";

/** The finish times of many runs: finite times from 0 to 1000, with repeats. */
const ends = fc.array(fc.oneof(fc.double({ min: 0, max: 1000, noNaN: true }), fc.integer({ min: 0, max: 20 })), { minLength: 1, maxLength: 300 });
/** A count of bins. */
const binCounts = fc.integer({ min: 1, max: 60 });

describe("the spread of the finish of a task graph", () => {
  it("counts each run in one bin and in one band", () => {
    fc.assert(
      fc.property(ends, binCounts, (values, bins) => {
        const spread = dagSpread(values, bins);
        if (spread === undefined) return false;
        const inBins = spread.bins.reduce((sum, bin) => sum + bin.count, 0);
        const inBands = spread.bands.reduce((sum, band) => sum + band.count, 0);
        return spread.runs === values.length && inBins === values.length && inBands === values.length;
      }),
      { seed: seedOf("charts/dag-spread-counts"), numRuns: 200 },
    );
  });

  it("has each band hold its quantile, so the band half holds the median and half of the runs or more", () => {
    fc.assert(
      fc.property(ends, binCounts, (values, bins) => {
        const spread = dagSpread(values, bins);
        if (spread === undefined) return false;
        const [half, most, tail] = spread.bands;
        if (half === undefined || most === undefined || tail === undefined) return false;
        const { p10, p50, p90 } = spread;
        return (
          p10 <= p50 &&
          p50 <= p90 &&
          half.from <= p50 &&
          p50 <= half.to &&
          half.to === most.from &&
          most.from <= p90 &&
          p90 <= most.to &&
          most.to === tail.from &&
          tail.to === Math.max(...values) &&
          half.count >= values.length / 2 &&
          half.count + most.count >= 0.9 * (values.length - 1)
        );
      }),
      { seed: seedOf("charts/dag-spread-median"), numRuns: 300 },
    );
  });

  it("puts the bins in the order of the bands, from the first finish to the last", () => {
    fc.assert(
      fc.property(ends, binCounts, (values, bins) => {
        const spread = dagSpread(values, bins);
        if (spread === undefined) return false;
        const order = spread.bins.map((bin) => DAG_BANDS.indexOf(bin.band));
        const sortedOrder = order.every((band, at) => at === 0 || (order[at - 1] ?? 0) <= band);
        const joined = spread.bins.every((bin, at) => at === 0 || bin.from === spread.bins[at - 1]?.to);
        return sortedOrder && joined && spread.bins[0]?.from === Math.min(...values) && spread.bins.at(-1)?.to === Math.max(...values);
      }),
      { seed: seedOf("charts/dag-spread-bins"), numRuns: 200 },
    );
  });

  it("gives the same spread for the runs in a different order", () => {
    fc.assert(
      fc.property(ends, binCounts, fc.integer(), (values, bins, seed) => {
        const shuffled = [...values].sort((a, b) => Math.sin(a * 7 + seed) - Math.sin(b * 7 + seed));
        expect(dagSpread(shuffled, bins)).toEqual(dagSpread(values, bins));
      }),
      { seed: seedOf("charts/dag-spread-order"), numRuns: 100 },
    );
  });

  it("gives one bin for equal times and no spread for no finite time", () => {
    expect(dagSpread([4, 4, 4])).toEqual({
      runs: 3,
      p10: 4,
      p50: 4,
      p90: 4,
      bins: [{ from: 4, to: 4, count: 3, band: "half" }],
      bands: [
        { band: "half", from: 4, to: 4, count: 3 },
        { band: "most", from: 4, to: 4, count: 0 },
        { band: "tail", from: 4, to: 4, count: 0 },
      ],
    });
    expect(dagSpread([])).toBeUndefined();
    expect(dagSpread([Number.NaN, Infinity])).toBeUndefined();
  });

  it("gives the bins and the bands of ten runs", () => {
    const spread = dagSpread([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3);
    expect([spread?.p10, spread?.p50, spread?.p90]).toEqual([1.9, 5.5, 9.1]);
    expect(spread?.bins.map((bin) => [bin.count, bin.band])).toEqual([[3, "half"], [3, "half"], [4, "most"]]);
    expect(spread?.bands.map((band) => band.count)).toEqual([5, 4, 1]);
  });
});

describe("the result of the runs with one count of workers", () => {
  const runs: readonly DagRun[] = [
    { end: 10, critical: ["core", "data", "ship"] },
    { end: 12, critical: ["core", "view", "ship", "ship"] },
    { end: 14, critical: ["core", "data", "ship"] },
    { end: Infinity, critical: ["core"] },
  ];

  it("gives the quantiles of the finite times and the share of each task", () => {
    const finish = dagFinishOf(2, runs);
    expect(finish).toEqual({ workers: 2, p10: 10.4, p50: 12, p90: 13.6, critical: { core: 1, data: 0.5, ship: 0.75, view: 0.25 }, ends: [10, 12, 14] });
    expect(dagFinishOf(1, [])).toEqual({ workers: 1, p10: 0, p50: 0, p90: 0, critical: {}, ends: [] });
  });

  it("gives data with no fault for any runs", () => {
    const tasks = ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase() }));
    const run = fc.record({ end: fc.double({ min: 0, max: 100, noNaN: true }), critical: fc.subarray(["a", "b", "c"]) });
    fc.assert(
      fc.property(fc.array(run, { minLength: 1, maxLength: 50 }), (made) => checkDag({ tasks, finish: [dagFinishOf(1, made)] }).length === 0),
      { seed: seedOf("charts/dag-finish-of"), numRuns: 100 },
    );
  });

  it("finds a finish time that is not finite", () => {
    const dag: Dag = { tasks: [{ id: "a", name: "A" }], finish: [{ workers: 1, p10: 1, p50: 1, p90: 1, critical: {}, ends: [1, Number.NaN] }] };
    expect(checkDag(dag).map((fault) => [fault.code, fault.part])).toEqual([["ends", "finish[0].ends"]]);
  });
});

describe("the view of the spread", () => {
  const dag: Dag = {
    tasks: [{ id: "core", name: "Core" }, { id: "ship", name: "Ship", deps: ["core"] }],
    finish: [
      dagFinishOf(1, [10, 11, 12, 13, 20].map((end) => ({ end, critical: ["core", "ship"] }))),
      { workers: 2, p10: 6, p50: 7, p90: 9, critical: { core: 1, ship: 1 } },
    ],
  };

  it("draws the bins of the chosen count in their bands, with a table of the bands", () => {
    const view = createDag(fakeHost() as unknown as HTMLElement, { label: "The release", dag });
    const root = view.element as unknown as FakeElement;
    const bins = root.all("visuals-dag-bin");
    expect(bins).toHaveLength(30);
    expect(new Set(bins.map((bin) => bin.getAttribute("data-band")))).toEqual(new Set(["half", "most", "tail"]));
    expect(root.all("visuals-dag-quantiles")[0]?.textContent).toBe("p10 10.4 · p50 12 · p90 17.2");
    expect(root.all("visuals-dag-band").map((row) => row.textContent)).toEqual(["BandFromToRuns", "Up to the median10123", "Median to p901217.21", "Above p9017.2201"]);
    expect(root.all("visuals-dag-spread")[0]?.getAttribute("aria-label")).toBe("p10 10.4 · p50 12 · p90 17.2");

    view.setWorkers(2);
    expect([root.all("visuals-dag-bin"), root.all("visuals-dag-band"), root.all("visuals-dag-spread")[0]?.getAttribute("data-state")]).toEqual([[], [], "empty"]);
  });
});

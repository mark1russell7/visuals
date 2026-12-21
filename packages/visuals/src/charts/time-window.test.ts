import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bindWindow, createTimeWindow, rowsInWindow, sameRange, shapeTimes, type TimeRange } from "./time-window.ts";

const RUNS = { seed: seedOf("charts/time-window"), numRuns: 200 };
const time = fc.integer({ min: 0, max: 100 });
const range = fc.record({ from: time, to: time });

describe("createTimeWindow", () => {
  it("has no window at the start, and gives the window that it gets", () => {
    const window = createTimeWindow();
    expect(window.range()).toBeUndefined();
    window.set({ from: 1, to: 5 });
    expect(window.range()).toEqual({ from: 1, to: 5 });
    window.clear();
    expect(window.range()).toBeUndefined();
    expect(createTimeWindow({ from: 9, to: 2 }).range()).toEqual({ from: 2, to: 9 });
  });

  it("puts the two ends in the correct sequence", () => {
    fc.assert(
      fc.property(range, (next) => {
        const window = createTimeWindow();
        window.set(next);
        expect(window.range()).toEqual({ from: Math.min(next.from, next.to), to: Math.max(next.from, next.to) });
      }),
      RUNS,
    );
  });

  it("does not take an end that is not a finite number, and keeps its window", () => {
    const window = createTimeWindow({ from: 1, to: 2 });
    expect(() => window.set({ from: Number.NaN, to: 2 })).toThrow(RangeError);
    expect(() => window.set({ from: 1, to: Infinity })).toThrow(RangeError);
    expect(window.range()).toEqual({ from: 1, to: 2 });
  });

  it("tells each listener about a change, and about nothing else", () => {
    const window = createTimeWindow();
    const got: unknown[] = [];
    const stop = window.listen((next) => got.push(next));
    window.clear();
    window.set({ from: 1, to: 2 });
    window.set({ from: 2, to: 1 });
    window.clear();
    stop();
    window.set({ from: 3, to: 4 });
    expect(got).toEqual([{ from: 1, to: 2 }, undefined]);
  });

  it("starts one listener two times after two calls, and stops each one alone", () => {
    const window = createTimeWindow();
    let count = 0;
    const listener = (): void => void (count += 1);
    const stop = window.listen(listener);
    window.listen(listener);
    window.set({ from: 1, to: 2 });
    expect(count).toBe(2);
    stop();
    window.clear();
    expect(count).toBe(3);
  });
});

describe("sameRange", () => {
  it("compares the two ends", () => {
    expect(sameRange(undefined, undefined)).toBe(true);
    expect(sameRange({ from: 1, to: 2 }, { from: 1, to: 2 })).toBe(true);
    expect(sameRange({ from: 1, to: 2 }, { from: 1, to: 3 })).toBe(false);
    expect(sameRange({ from: 1, to: 2 }, undefined)).toBe(false);
  });
});

describe("shapeTimes", () => {
  it("gives the fields of the shapes that have a time, and nothing for each other name", () => {
    expect(shapeTimes("time-series")).toEqual({ part: "points", start: "time" });
    expect(shapeTimes("lanes")).toEqual({ part: "spans", start: "start", end: "end" });
    expect(shapeTimes("categories")).toBeUndefined();
    expect(shapeTimes("toString")).toBeUndefined();
  });
});

describe("rowsInWindow", () => {
  const points = shapeTimes("time-series");
  const spans = shapeTimes("lanes");

  it("gives the same data with no window, with no times, and for data with no such part", () => {
    const data = { points: [{ time: 1, value: 1 }] };
    expect(rowsInWindow(data, undefined, points)).toBe(data);
    expect(rowsInWindow(data, { from: 5, to: 6 }, undefined)).toBe(data);
    expect(rowsInWindow(data, { from: 5, to: 6 }, spans)).toBe(data);
    expect(rowsInWindow(null, { from: 5, to: 6 }, points)).toBeNull();
  });

  it("keeps the points from one end to the other end, and each other part of the data", () => {
    const data = { points: [0, 1, 2, 3].map((at) => ({ time: at, value: at })), unit: "jobs" };
    const kept = rowsInWindow(data, { from: 1, to: 2 }, points);
    expect(kept).toEqual({ points: [data.points[1], data.points[2]], unit: "jobs" });
    expect(kept.points[0]).toBe(data.points[1]);
    expect(data.points).toHaveLength(4);
    expect(rowsInWindow(data, { from: 2, to: 1 }, points)).toEqual(kept);
  });

  it("reads ISO 8601 texts, and keeps a row with no time that it can read", () => {
    const data = { points: [{ time: "2026-12-01" }, { time: "2026-12-09" }, { time: "soon" }, "text"] };
    const window = { from: Date.UTC(2026, 11, 1), to: Date.UTC(2026, 11, 2) };
    expect(rowsInWindow(data, window, points).points).toEqual([{ time: "2026-12-01" }, { time: "soon" }, "text"]);
  });

  it("keeps a span with a part in the window, and removes a span that only touches an end", () => {
    const data = { spans: [[0, 10], [10, 20], [15, 40], [30, 40], [12, 12], [30, 30], [31, 31]].map(([start, end]) => ({ start, end })) };
    expect(rowsInWindow(data, { from: 10, to: 30 }, spans).spans.map(({ start, end }) => [start, end])).toEqual([[10, 20], [15, 40], [12, 12], [30, 30]]);
  });

  it("keeps a span with no end from its start", () => {
    const data = { spans: [{ start: 5 }, { start: 50 }] };
    expect(rowsInWindow(data, { from: 10, to: 30 }, spans).spans).toEqual([{ start: 5 }]);
  });

  it("gives each span of positive length to one of two windows that meet, or to the two when it crosses their limit", () => {
    const span = fc.record({ start: time, length: fc.integer({ min: 1, max: 30 }) }).map(({ start, length }) => ({ start, end: start + length }));
    fc.assert(
      fc.property(fc.array(span, { maxLength: 20 }), fc.integer({ min: 1, max: 129 }), (rows, limit) => {
        const count = (next: TimeRange): number => rowsInWindow({ spans: rows }, next, spans).spans.length;
        const crosses = rows.filter((row) => row.start < limit && row.end > limit).length;
        expect(count({ from: 0, to: limit }) + count({ from: limit, to: 200 })).toBe(rows.length + crosses);
      }),
      RUNS,
    );
  });
});

describe("bindWindow", () => {
  const data = { points: [0, 1, 2, 3].map((at) => ({ time: at, value: at })) };

  it("shows the rows of the window at once, after each change and after new data, until it stops", () => {
    const window = createTimeWindow({ from: 0, to: 1 });
    const shown: [number, TimeRange | undefined][] = [];
    const bound = bindWindow({ window, shape: "time-series", data, show: (next, at) => shown.push([next.points.length, at]) });
    window.set({ from: 1, to: 3 });
    bound.setData({ points: data.points.slice(0, 2) });
    window.clear();
    bound.stop();
    window.set({ from: 0, to: 0 });
    expect(shown).toEqual([
      [2, { from: 0, to: 1 }],
      [3, { from: 1, to: 3 }],
      [1, { from: 1, to: 3 }],
      [2, undefined],
    ]);
  });

  it("takes the fields of the time from the page before the fields of the shape", () => {
    const table = { rows: [{ at: 1 }, { at: 9 }] };
    const window = createTimeWindow({ from: 0, to: 5 });
    let shown: unknown;
    bindWindow({ window, shape: "table", times: { part: "rows", start: "at" }, data: table, show: (next) => (shown = next) });
    expect(shown).toEqual({ rows: [{ at: 1 }] });
    bindWindow({ window, shape: "table", data: table, show: (next) => (shown = next) });
    expect(shown).toBe(table);
  });
});

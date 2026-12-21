import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { SpanRows } from "./lanes-shape.ts";
import {
  TIMELINE_INSET,
  TIMELINE_STEPS,
  moveWindow,
  nearestStop,
  spanCounts,
  timelineGrip,
  timelinePicture,
  timelineSet,
  timelineTexts,
  timelineTime,
  timelineX,
  type TimelineGrip,
} from "./timeline-model.ts";

const HOUR = 3_600_000;
const RUNS = { seed: seedOf("charts/timeline-model"), numRuns: 200 };
const WEEK = timelineSet({ points: [0, 24, 48, 72, 96].map((hour) => ({ time: hour * HOUR, value: hour })) });
const SIZE = { width: 424, height: 90 };

describe("spanCounts", () => {
  it("gives the count before and after each time where a span starts or ends", () => {
    const data: SpanRows = { spans: [{ lane: "A", start: 0, end: 10 }, { lane: "B", start: 5, end: 10 }] };
    expect(spanCounts(data).points).toEqual([
      { time: 0, value: 0 },
      { time: 0, value: 1 },
      { time: 5, value: 1 },
      { time: 5, value: 2 },
      { time: 10, value: 2 },
      { time: 10, value: 0 },
    ]);
  });

  it("has no count below 0, and has the count 0 at its two ends", () => {
    const span = fc.record({ start: fc.integer({ min: 0, max: 50 }), length: fc.integer({ min: 0, max: 20 }) }).map(({ start, length }) => ({ lane: "A", start, end: start + length }));
    fc.assert(
      fc.property(fc.array(span, { minLength: 1, maxLength: 20 }), (spans) => {
        const { points } = spanCounts({ spans });
        expect(points.every(({ value }) => value >= 0)).toBe(true);
        expect([points[0]!.value, points.at(-1)!.value]).toEqual([0, 0]);
      }),
      RUNS,
    );
  });
});

describe("timelineSet", () => {
  it("gives full units of the time, and stops in increasing order", () => {
    const set = timelineSet({ points: [{ time: 7 * 60_000, value: 1 }, { time: 22 * HOUR + 60_000, value: 2 }] });
    expect(set.all).toEqual({ from: 0, to: 22.25 * HOUR });
    expect(set.stops.length).toBeLessThanOrEqual(TIMELINE_STEPS + 1);
    expect(set.stops.slice(0, 3)).toEqual([0, HOUR / 4, HOUR / 2]);
    expect([...set.stops].sort((a, b) => a - b)).toEqual(set.stops);
    expect(set.counts).toBe(false);
  });

  it("draws the count of the spans for the shape lanes", () => {
    const set = timelineSet({ spans: [{ lane: "A", start: 0, end: 2 * HOUR }, { lane: "B", start: HOUR, end: 2 * HOUR }] });
    expect(set.counts).toBe(true);
    expect(set.all).toEqual({ from: 0, to: 2 * HOUR });
    expect(set.faults).toEqual([]);
  });

  it("has no limit for the count of the series, because it has one color", () => {
    const series = ["a", "b", "c", "d", "e"];
    expect(timelineSet({ points: series.map((name) => ({ time: 0, value: 1, series: name })) }).faults).toEqual([]);
    expect(timelineSet({ spans: series.map((name) => ({ lane: "A", start: 0, end: 1, series: name })) }).faults).toEqual([]);
  });

  it("gives a fault, and does not throw, for data that it cannot draw", () => {
    expect(timelineSet({ spans: [{ lane: "A", start: 5, end: 1 }] }).faults[0]?.message).toContain("is before its start");
    expect(timelineSet({ points: [{ time: Number.NaN, value: 1 }] }).faults).toHaveLength(1);
    expect(timelineSet({ spans: "none" } as unknown as SpanRows).faults).toEqual([{ part: "spans", message: "spans is not an array of rows" }]);
    expect(timelineSet({} as unknown as SpanRows).faults).toEqual([{ part: "points", message: "points is not an array of rows" }]);
  });

  it("has no time and no stops for data with no rows", () => {
    expect(timelineSet({ points: [] })).toMatchObject({ all: undefined, stops: [], faults: [] });
    expect(timelineSet({ spans: [] })).toMatchObject({ all: undefined, stops: [], faults: [] });
  });
});

describe("moveWindow", () => {
  const [from, to] = [24 * HOUR, 48 * HOUR];
  const step = WEEK.stops[1]! - WEEK.stops[0]!;

  it("makes a new window between the two stops nearest to the move, in each direction", () => {
    expect(moveWindow(WEEK, "new", undefined, from + 1, to - 1)).toEqual({ from, to });
    expect(moveWindow(WEEK, "new", undefined, to, from)).toEqual({ from, to });
  });

  it("moves one end, and lets it go across the other end", () => {
    expect(moveWindow(WEEK, "start", { from, to }, from, 0)).toEqual({ from: 0, to });
    expect(moveWindow(WEEK, "end", { from, to }, to, 72 * HOUR)).toEqual({ from, to: 72 * HOUR });
    expect(moveWindow(WEEK, "end", { from, to }, to, 0)).toEqual({ from: 0, to: from });
  });

  it("keeps one step on the side of the grip", () => {
    expect(moveWindow(WEEK, "start", { from, to }, from, to)).toEqual({ from: to - step, to });
    expect(moveWindow(WEEK, "end", { from, to }, to, from)).toEqual({ from, to: from + step });
    const { all } = WEEK;
    expect(moveWindow(WEEK, "new", undefined, all!.to, all!.to)).toEqual({ from: all!.to - step, to: all!.to });
    expect(moveWindow(WEEK, "start", { from: 0, to: step }, 0, 0)).toEqual({ from: 0, to: step });
  });

  it("moves all the window with its length, and stops at the ends of the data", () => {
    expect(moveWindow(WEEK, "move", { from, to }, from, to)).toEqual({ from: to, to: 72 * HOUR });
    expect(moveWindow(WEEK, "move", { from, to }, from, -999 * HOUR)).toEqual({ from: 0, to: 24 * HOUR });
    expect(moveWindow(WEEK, "move", { from, to }, from, 999 * HOUR)).toEqual({ from: 72 * HOUR, to: 96 * HOUR });
  });

  it("gives no window for all the time, and for data with no time", () => {
    expect(moveWindow(WEEK, "new", undefined, 0, 96 * HOUR)).toBeUndefined();
    expect(moveWindow(timelineSet({ points: [] }), "new", undefined, 0, 1)).toBeUndefined();
    expect(moveWindow(timelineSet({ points: [{ time: 0, value: 1 }] }), "new", undefined, 0, 1)).toBeUndefined();
  });

  it("gives a window of one step or more with its ends on stops, for each move", () => {
    const at = fc.integer({ min: -10, max: 110 }).map((hour) => hour * HOUR);
    const stop = fc.integer({ min: 0, max: WEEK.stops.length - 1 });
    fc.assert(
      fc.property(fc.constantFrom<TimelineGrip[]>("start", "end", "move", "new"), stop, stop, at, at, (grip, a, b, anchor, time) => {
        fc.pre(a !== b);
        const before = { from: WEEK.stops[Math.min(a, b)]!, to: WEEK.stops[Math.max(a, b)]! };
        const next = moveWindow(WEEK, grip, before, anchor, time);
        if (next === undefined) return;
        expect(next.to).toBeGreaterThan(next.from);
        expect(WEEK.stops).toContain(next.from);
        expect(WEEK.stops).toContain(next.to);
        if (grip === "move") expect(next.to - next.from).toBe(before.to - before.from);
      }),
      RUNS,
    );
  });
});

describe("the picture of a timeline", () => {
  const picture = timelinePicture(WEEK, SIZE)!;

  it("has one line for each series, and ticks of the time", () => {
    expect(picture.lines).toHaveLength(1);
    expect(picture.xTicks.length).toBeGreaterThan(1);
    expect(picture.plot).toMatchObject({ x: TIMELINE_INSET.left, w: SIZE.width - TIMELINE_INSET.left - TIMELINE_INSET.right });
    expect(timelinePicture(timelineSet({ points: [] }), SIZE)).toBeUndefined();
  });

  it("gives an x for a time, and the same time back for that x", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 96 }), (hour) => {
        expect(timelineTime(picture, timelineX(picture, hour * HOUR))).toBeCloseTo(hour * HOUR, 0);
      }),
      RUNS,
    );
    expect(timelineX(picture, -HOUR)).toBe(12);
    expect(timelineX(picture, 999 * HOUR)).toBe(412);
    expect(timelineTime(picture, -50)).toBe(0);
    expect(timelineTime(picture, 999)).toBe(96 * HOUR);
  });

  it("gives the part of the timeline at an x", () => {
    // The window has its ends at x = 112 and x = 212.
    const window = { from: 24 * HOUR, to: 48 * HOUR };
    const parts = [50, 105, 112, 150, 206, 219, 230].map((x) => timelineGrip(picture, window, x, 8));
    expect(parts).toEqual(["new", "start", "start", "move", "end", "end", "new"]);
    expect([12, 200, 412].map((x) => timelineGrip(picture, undefined, x, 8))).toEqual(["start", "new", "end"]);
  });

  it("can open a window of one step again at each side", () => {
    const window = { from: 24 * HOUR, to: 25 * HOUR };
    expect(timelineGrip(picture, window, 105, 22)).toBe("start");
    expect(timelineGrip(picture, window, 125, 22)).toBe("end");
  });
});

describe("the texts and the stops", () => {
  it("gives the nearest stop", () => {
    expect(nearestStop([0, 10, 20], 14)).toBe(10);
    expect(nearestStop([0, 10, 20], 99)).toBe(20);
    expect(nearestStop([], 7)).toBe(7);
  });

  it("writes a time of the window that is not a stop in full", () => {
    const write = timelineTexts(WEEK, { from: 90_000, to: HOUR });
    expect(write(90_000)).toContain("00:01:30");
    expect(timelineTexts(WEEK, undefined)(24 * HOUR)).toContain("Jan 2");
  });
});

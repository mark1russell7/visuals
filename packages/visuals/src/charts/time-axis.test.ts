import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { TIME_LIMIT, timeAxis, timeTexts, timeTicks } from "./time-axis.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.UTC(2026, 11, 1);

/** This function gives the texts of the ticks of an axis. */
const textsOf = (low: number, high: number, count?: number): readonly string[] => {
  const axis = timeAxis(low, high, count);
  return axis.ticks.map(timeTicks(axis.unit));
};

describe("timeAxis", () => {
  it("has its ticks in its range and in increasing order, and has a count that a person reads", () => {
    const anyTime = fc.oneof(fc.integer({ min: -TIME_LIMIT, max: TIME_LIMIT }), fc.integer({ min: 0, max: 2e12 }));
    const anyLength = fc.integer({ min: 0, max: 53 }).chain((power) => fc.integer({ min: 0, max: 2 ** power }));
    fc.assert(
      fc.property(anyTime, anyLength, fc.integer({ min: 2, max: 10 }), (low, length, count) => {
        const high = Math.min(TIME_LIMIT, low + length);
        const { min, max, ticks } = timeAxis(low, high, count);
        expect([min, max]).toEqual([low, high]);
        expect(ticks.length).toBeGreaterThanOrEqual(high > low ? 2 : 1);
        // A range with one tick gets a smaller step: that step is a fifth of the range or more. A month can have fewer days than the mean month.
        expect(ticks.length).toBeLessThanOrEqual(Math.max(count + 2, 10));
        ticks.forEach((tick, at) => {
          expect(tick >= low && tick <= high).toBe(true);
          if (at > 0) expect(tick).toBeGreaterThan(ticks[at - 1]!);
        });
      }),
      { numRuns: 1000 },
    );
  });

  it("has its ticks at full units of the time", () => {
    expect(textsOf(START, START + 2 * HOUR, 4)).toEqual(["Dec 1", "00:30", "01:00", "01:30", "02:00"]);
    expect(textsOf(START, START + 2 * DAY, 4)).toEqual(["Dec 1", "12:00", "Dec 2", "12:00", "Dec 3"]);
    // A step of one week has its ticks on a Monday.
    expect(textsOf(START, START + 30 * DAY, 5)).toEqual(["Dec 7", "Dec 14", "Dec 21", "Dec 28"]);
    expect(textsOf(START, Date.UTC(2027, 5, 15), 8)).toEqual(["Dec 2026", "Jan 2027", "Feb 2027", "Mar 2027", "Apr 2027", "May 2027", "Jun 2027"]);
    expect(textsOf(Date.UTC(1995, 3, 2), Date.UTC(2026, 0, 1), 4)).toEqual(["2000", "2010", "2020"]);
    expect(textsOf(START, START + 4000, 4)).toEqual(["Dec 1", "00:00:01", "00:00:02", "00:00:03", "00:00:04"]);
    expect(textsOf(START + 100, START + 400, 3)).toEqual(["00:00:00.100", "00:00:00.200", "00:00:00.300", "00:00:00.400"]);
  });

  it("gives no tick to a range that is not a time", () => {
    for (const [low, high] of [[Number.NaN, 1], [1, 0], [0, 9e15], [-Infinity, 0]] as const) expect(timeAxis(low, high).ticks).toEqual([]);
  });
});

describe("timeTexts", () => {
  it("has the smallest unit that one of the times needs", () => {
    expect(timeTexts([START, START + DAY])(START)).toBe("Dec 1, 2026");
    expect(timeTexts([START, START + HOUR / 2])(START)).toBe("Dec 1, 2026, 00:00 UTC");
    expect(timeTexts([START + 5000])(START + 5000)).toBe("Dec 1, 2026, 00:00:05 UTC");
    expect(timeTexts([START + 5250])(START + 5250)).toBe("Dec 1, 2026, 00:00:05.250 UTC");
  });
});

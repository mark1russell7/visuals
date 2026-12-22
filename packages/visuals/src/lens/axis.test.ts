import { quantity } from "@mark1russell7/quantity";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { laneTimes, lensAxis } from "./axis.ts";
import { LANES } from "./sample.ts";

describe("the axis of a story", () => {
  it("gives each time of the lanes one time, in order", () => {
    expect(laneTimes(LANES)).toEqual([0.2, 0.6, 1, 1.5, 2, 4, 5, 5.02, 10, 20]);
  });

  it("holds each time of the lanes and the end of the fault on the logarithmic scale", () => {
    const axis = lensAxis(LANES);
    expect(axis.end).toBe(25);
    expect(axis.place(0)).toBe(0);
    expect(axis.place(axis.end)).toBeCloseTo(1, 12);
    expect(lensAxis(LANES, { fault: { label: "cut", end: quantity(60, "s") } }).end).toBe(75);
    expect(axis.ticks[0]).toBe(0);
    expect(axis.ticks.every((tick, index) => index === 0 || tick > (axis.ticks[index - 1] ?? 0))).toBe(true);
  });

  it("ends a small time after the first answer on the linear scale", () => {
    const axis = lensAxis(LANES, { scale: "linear" });
    expect(axis.end).toBeCloseTo(4.6, 9);
    expect(axis.ticks).toEqual([0, 1, 2, 3, 4]);
    expect(axis.place(2.3)).toBeCloseTo(0.5, 9);
  });

  it("shows a story of milliseconds with a smaller least end", () => {
    const axis = lensAxis([], { least: quantity(10, "ms") });
    expect(axis.end).toBeCloseTo(0.0125, 9);
    expect(axis.ticks.length).toBeGreaterThan(2);
  });

  it("gives a place and a time that are inverse, and a place that grows with the time", () => {
    fc.assert(
      fc.property(fc.constantFrom("log" as const, "linear" as const), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (scale, a, b) => {
        const axis = lensAxis(LANES, { scale });
        expect(axis.place(axis.time(a))).toBeCloseTo(a, 9);
        if (axis.time(a) < axis.time(b)) expect(axis.place(axis.time(a))).toBeLessThanOrEqual(axis.place(axis.time(b)));
      }),
      { seed: seedOf("lens-axis") },
    );
  });
});

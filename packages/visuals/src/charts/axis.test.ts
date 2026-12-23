import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { axisPart, axisText, fixedAxis, niceAxis, tickStep, tightAxis, valueText, type ChartAxis } from "./axis.ts";
import { logAxis } from "./log-axis.ts";

/** The axis of a chart with no value. */
const EMPTY: ChartAxis = { min: 0, max: 1, step: 1, ticks: [0, 1] };

/** A number with two decimals or fewer, so a sum of the test has no error. */
const anyLow = fc.integer({ min: -100_000, max: 100_000 }).map((value) => value / 100);
const anySpan = fc.integer({ min: 1, max: 1_000_000 }).map((value) => value / 100);
const anyCount = fc.integer({ min: 1, max: 12 });

/** This function gives the first digit of a step: 1, 2 or 5 for a step of an axis. */
const firstDigit = (step: number): number => Number((step / 10 ** Math.floor(Math.log10(step))).toPrecision(6));

describe("tickStep", () => {
  it("gives 1, 2 or 5 times a power of 10", () => {
    expect(tickStep(10, 5)).toBe(2);
    expect(tickStep(94, 5)).toBe(20);
    expect(tickStep(19, 5)).toBe(5);
    expect(tickStep(30, 5)).toBe(10);
    expect(tickStep(1, 5)).toBe(0.2);
    expect(tickStep(0.74, 5)).toBe(0.2);
    expect(tickStep(0.003, 3)).toBe(0.001);
    expect(tickStep(1_000_000, 4)).toBe(500_000);
  });

  it("gives a step that is more than 0 and finite for a length near the ends of the numbers", () => {
    // 10 to the power -324 is 0, and 2 times 10 to the power 308 is not finite.
    expect(tickStep(5e-324, 1)).toBe(5e-324);
    expect(tickStep(1.5e308, 1)).toBe(1.5e308);
    fc.assert(
      fc.property(fc.double({ min: Number.MIN_VALUE, max: Number.MAX_VALUE, noNaN: true }), anyCount, (span, count) => {
        const step = tickStep(span, count);
        expect(step).toBeGreaterThan(0);
        expect(Number.isFinite(step)).toBe(true);
      }),
    );
  });

  it("gives 1 for a length that is not positive or not finite", () => {
    expect(tickStep(0, 5)).toBe(1);
    expect(tickStep(-3, 5)).toBe(1);
    expect(tickStep(Number.NaN, 5)).toBe(1);
    expect(tickStep(Infinity, 5)).toBe(1);
  });

  it("uses one step for a count below 1", () => {
    expect(tickStep(7, 0)).toBe(10);
    expect(tickStep(7, 0.5)).toBe(10);
  });

  it("gives a step that has the count of steps or fewer in the length", () => {
    fc.assert(
      fc.property(anySpan, anyCount, (span, count) => {
        const step = tickStep(span, count);
        expect([1, 2, 5]).toContain(firstDigit(step));
        expect(span / step).toBeLessThanOrEqual(count + 1e-9);
        // A step of one size less has too many steps.
        expect(span / (step / 2.5)).toBeGreaterThan(count - 1e-9);
      }),
    );
  });
});

describe("niceAxis", () => {
  it("grows the range to a tick at each end", () => {
    expect(niceAxis(0, 10)).toEqual({ min: 0, max: 10, step: 2, ticks: [0, 2, 4, 6, 8, 10] });
    expect(niceAxis(3, 97)).toEqual({ min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] });
    expect(niceAxis(-7, 12)).toEqual({ min: -10, max: 15, step: 5, ticks: [-10, -5, 0, 5, 10, 15] });
  });

  it("keeps each digit of a large number with a small range", () => {
    expect(niceAxis(1_234_567_890_123, 1_234_567_890_131, 4)).toEqual({ min: 1_234_567_890_122, max: 1_234_567_890_132, step: 2, ticks: [0, 2, 4, 6, 8, 10].map((more) => 1_234_567_890_122 + more) });
  });

  it("has only its two ends for a step that is too small for the numbers of the computer", () => {
    const low = 2 ** 60;
    const axis = niceAxis(low, low + 512, 4);
    expect(axis.min <= low && axis.max >= low + 512).toBe(true);
    expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
    expect(niceAxis(low * 64, low * 64 + 2 ** 14, 10_000).ticks).toHaveLength(2);
  });

  it("gives ticks with no error of binary numbers", () => {
    expect(niceAxis(0.13, 0.87)).toEqual({ min: 0, max: 1, step: 0.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    expect(niceAxis(0.1, 0.3, 2)).toEqual({ min: 0.1, max: 0.3, step: 0.1, ticks: [0.1, 0.2, 0.3] });
  });

  it("uses the count of steps", () => {
    expect(niceAxis(0, 12, 5).ticks).toEqual([0, 5, 10, 15]);
    expect(niceAxis(0, 12, 8).ticks).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(niceAxis(0, 12, 2).ticks).toEqual([0, 10, 20]);
  });

  it("shows one value in the middle of a range", () => {
    expect(niceAxis(5, 5)).toEqual({ min: 2, max: 8, step: 1, ticks: [2, 3, 4, 5, 6, 7, 8] });
    expect(niceAxis(0, 0)).toEqual({ min: -1, max: 1, step: 0.5, ticks: [-1, -0.5, 0, 0.5, 1] });
    expect(niceAxis(-40, -40).ticks).toEqual([-60, -50, -40, -30, -20]);
  });

  it("gives the axis of a chart with no value for a range that is not a range", () => {
    expect(niceAxis(Number.NaN, 1)).toEqual(EMPTY);
    expect(niceAxis(0, Number.NaN)).toEqual(EMPTY);
    expect(niceAxis(Infinity, -Infinity)).toEqual(EMPTY);
    expect(niceAxis(-Infinity, Infinity)).toEqual(EMPTY);
    expect(niceAxis(2, 1)).toEqual(EMPTY);
  });

  it("has the values in its range, with a tick at each end and at most one step more than the count", () => {
    fc.assert(
      fc.property(anyLow, anySpan, anyCount, (low, span, count) => {
        const high = low + span;
        const axis = niceAxis(low, high, count);
        expect([1, 2, 5]).toContain(firstDigit(axis.step));
        expect(axis.min).toBeLessThanOrEqual(low + axis.step * 1e-6);
        expect(axis.max).toBeGreaterThanOrEqual(high - axis.step * 1e-6);
        // A range that grows less than one step at each end.
        expect(low - axis.min).toBeLessThan(axis.step);
        expect(axis.max - high).toBeLessThan(axis.step);
        expect(axis.ticks[0]).toBe(axis.min);
        expect(axis.ticks.at(-1)).toBe(axis.max);
        expect(axis.ticks.length).toBeLessThanOrEqual(count + 2);
        axis.ticks.forEach((tick, at) => {
          if (at > 0) expect(tick - (axis.ticks[at - 1] ?? Number.NaN)).toBeCloseTo(axis.step, 9);
        });
      }),
    );
  });
});

describe("niceAxis with the rules of a quantity", () => {
  it("has finite ends and a step more than 0 for finite values of each size", () => {
    expect(niceAxis(-5e-324, 0, 1)).toMatchObject({ min: -5e-324, step: 5e-324 });
    expect(niceAxis(0, 5e-324, 2)).toMatchObject({ min: 0, max: 5e-324 });
    // The tick above 1.7e308 is not a number of the computer. Thus the range does not grow.
    expect(niceAxis(1e308, 1.7e308, 1)).toMatchObject({ min: 1e308, max: 1.7e308 });
    fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), fc.double({ noNaN: true, noDefaultInfinity: true }), anyCount, fc.boolean(), (a, b, count, whole) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        const axis = niceAxis(low, high, count, { whole });
        expect([axis.min, axis.max, axis.step].every(Number.isFinite)).toBe(true);
        expect(axis.step).toBeGreaterThan(0);
        expect(axis.ticks.every(Number.isFinite)).toBe(true);
      }),
    );
  });

  it("does not start below the floor of the quantity", () => {
    // A count that is zero at each step: the axis has no value below zero.
    expect(niceAxis(0, 0, 5, { floor: 0 })).toEqual({ min: 0, max: 1, step: 0.2, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    expect(niceAxis(5, 5, 5, { floor: 4 })).toEqual({ min: 4, max: 8, step: 1, ticks: [4, 5, 6, 7, 8] });
    // The floor is not a tick when it is not a multiple of the step.
    expect(niceAxis(1, 9, 5, { floor: 1 })).toEqual({ min: 1, max: 10, step: 2, ticks: [2, 4, 6, 8, 10] });
  });

  it("keeps its usual range above the floor", () => {
    expect(niceAxis(3, 97, 5, { floor: 0 })).toEqual(niceAxis(3, 97));
    expect(niceAxis(52, 58, 5, { floor: 0 })).toEqual(niceAxis(52, 58));
  });

  it("shows a value that is below the floor", () => {
    expect(niceAxis(-7, 12, 5, { floor: 0 })).toEqual(niceAxis(-7, 12));
    expect(niceAxis(-2, -2, 5, { floor: 0 })).toEqual(niceAxis(-2, -2));
  });

  it("has only whole numbers at its ticks for a count", () => {
    expect(niceAxis(0, 0, 5, { floor: 0, whole: true })).toEqual({ min: 0, max: 1, step: 1, ticks: [0, 1] });
    expect(niceAxis(0, 2, 8, { whole: true })).toEqual({ min: 0, max: 2, step: 1, ticks: [0, 1, 2] });
    expect(niceAxis(0.2, 0.7, 5, { whole: true })).toEqual({ min: 0, max: 1, step: 1, ticks: [0, 1] });
    expect(niceAxis(3, 3, 5, { whole: true }).ticks).toEqual([1, 2, 3, 4, 5]);
    // A value much smaller than the step still gives an axis with a length.
    expect(niceAxis(0, 1e-12, 5, { whole: true })).toEqual({ min: 0, max: 1, step: 1, ticks: [0, 1] });
    // A step of 1 or more is a whole number, so the rule changes nothing.
    expect(niceAxis(0, 12, 5, { whole: true })).toEqual(niceAxis(0, 12));
  });

  it("has whole ticks above a floor that is not a whole number", () => {
    expect(niceAxis(0.5, 2.5, 5, { floor: 0.5, whole: true })).toEqual({ min: 0.5, max: 3, step: 1, ticks: [1, 2, 3] });
  });

  it("has the values in its range, and follows each rule", () => {
    fc.assert(
      // A span of zero is one value: the axis then has the value in the middle of a range, or at the floor.
      fc.property(anyLow, fc.oneof(anySpan, fc.constant(0)), anyCount, fc.option(fc.integer({ min: -1200, max: 1200 }), { nil: undefined }), fc.boolean(), (low, span, count, floor, whole) => {
        const high = low + span;
        const axis = niceAxis(low, high, count, { floor, whole });
        expect(axis.min).toBeLessThanOrEqual(low + axis.step * 1e-6);
        expect(axis.max).toBeGreaterThanOrEqual(high - axis.step * 1e-6);
        expect(axis.max).toBeGreaterThan(axis.min);
        expect(axis.ticks.length).toBeLessThanOrEqual(count + 2);
        if (floor !== undefined && low >= floor) expect(axis.min).toBeGreaterThanOrEqual(floor);
        if (floor === undefined || low < floor) expect(axis).toEqual(niceAxis(low, high, count, { whole }));
        if (whole) {
          expect(axis.step).toBeGreaterThanOrEqual(1);
          for (const tick of axis.ticks) expect(Number.isInteger(tick)).toBe(true);
        } else if (span > 0) expect(axis.step).toBe(niceAxis(low, high, count).step);
        for (const tick of axis.ticks) {
          expect(tick).toBeGreaterThanOrEqual(axis.min);
          expect(tick).toBeLessThanOrEqual(axis.max);
        }
      }),
    );
  });
});

describe("tightAxis", () => {
  it("keeps the range, and gives the ticks that are in it", () => {
    expect(tightAxis(0, 30)).toEqual({ min: 0, max: 30, step: 10, ticks: [0, 10, 20, 30] });
    expect(tightAxis(3, 28)).toEqual({ min: 3, max: 28, step: 5, ticks: [5, 10, 15, 20, 25] });
    expect(tightAxis(-0.25, 0.25, 4)).toEqual({ min: -0.25, max: 0.25, step: 0.2, ticks: [-0.2, 0, 0.2] });
  });

  it("uses a smaller step when its step gives fewer than two ticks", () => {
    // The step 5 gives no tick from 0.5 to 4.7, and one tick from 0.05 to 9.95.
    expect(tightAxis(0.5, 4.7, 2)).toEqual({ min: 0.5, max: 4.7, step: 2, ticks: [2, 4] });
    expect(tightAxis(0.05, 9.95, 2)).toEqual({ min: 0.05, max: 9.95, step: 2, ticks: [2, 4, 6, 8] });
    expect(tightAxis(2.1, 3.9, 1)).toEqual({ min: 2.1, max: 3.9, step: 0.5, ticks: [2.5, 3, 3.5] });
  });

  it("gives one tick for one value", () => {
    expect(tightAxis(4, 4)).toEqual({ min: 4, max: 4, step: 1, ticks: [4] });
  });

  it("gives the axis of a chart with no value for a range that is not a range", () => {
    expect(tightAxis(Number.NaN, 1)).toEqual(EMPTY);
    expect(tightAxis(0, Infinity)).toEqual(EMPTY);
    expect(tightAxis(Infinity, -Infinity)).toEqual(EMPTY);
    expect(tightAxis(2, 1)).toEqual(EMPTY);
  });

  it("gives only the two ends when the count of ticks is too large", () => {
    expect(tightAxis(0, 1, 5000)).toEqual({ min: 0, max: 1, step: 0.0002, ticks: [0, 1] });
    expect(tightAxis(0, 1, 500).ticks).toHaveLength(501);
  });

  it("has each tick in the range, in increasing order", () => {
    fc.assert(
      fc.property(anyLow, anySpan, anyCount, (low, span, count) => {
        const high = low + span;
        const axis = tightAxis(low, high, count);
        expect(axis.min).toBe(low);
        expect(axis.max).toBe(high);
        expect([1, 2, 5]).toContain(firstDigit(axis.step));
        expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
        expect(axis.ticks.length).toBeLessThanOrEqual(Math.max(count + 1, 5));
        axis.ticks.forEach((tick, at) => {
          expect(tick).toBeGreaterThanOrEqual(low - axis.step * 1e-6);
          expect(tick).toBeLessThanOrEqual(high + axis.step * 1e-6);
          if (at > 0) expect(tick).toBeGreaterThan(axis.ticks[at - 1] ?? Number.NaN);
        });
      }),
    );
  });
});

describe("axisPart", () => {
  it("gives 0 at the start of the range and 1 at its end", () => {
    const axis = niceAxis(0, 10);
    expect(axisPart(axis, 0)).toBe(0);
    expect(axisPart(axis, 2.5)).toBe(0.25);
    expect(axisPart(axis, 10)).toBe(1);
  });

  it("gives a place out of the picture for a value out of the range", () => {
    const axis = niceAxis(0, 10);
    expect(axisPart(axis, -5)).toBe(-0.5);
    expect(axisPart(axis, 15)).toBe(1.5);
  });

  it("puts each value in the middle of an axis with one value", () => {
    const axis = tightAxis(4, 4);
    expect(axisPart(axis, 4)).toBe(0.5);
    expect(axisPart(axis, 99)).toBe(0.5);
  });
});

describe("axisText", () => {
  it("gives each tick the decimals of the step", () => {
    expect(niceAxis(3, 97).ticks.map((tick) => axisText(niceAxis(3, 97), tick))).toEqual(["0", "20", "40", "60", "80", "100"]);
    expect(niceAxis(0, 0).ticks.map((tick) => axisText(niceAxis(0, 0), tick))).toEqual(["-1.0", "-0.5", "0.0", "0.5", "1.0"]);
    expect(axisText({ min: 0, max: 1, step: 0.25, ticks: [] }, 0.5)).toBe("0.50");
    expect(axisText({ min: 0, max: 0.004, step: 0.001, ticks: [] }, 0.003)).toBe("0.003");
  });

  it("gives no sign to a value that the text shows as zero", () => {
    const axis = niceAxis(-1, 1);
    expect(axisText(axis, -0.04)).toBe("0.0");
    expect(axisText(axis, -0)).toBe("0.0");
    expect(axisText(axis, -0.06)).toBe("-0.1");
  });

  it("gives no decimal for a step that is not a step", () => {
    expect(axisText({ min: 0, max: 1, step: 0, ticks: [] }, 0.4)).toBe("0");
    expect(axisText({ min: 0, max: 1, step: Number.NaN, ticks: [] }, 2)).toBe("2");
  });

  it("has a limit of the decimals", () => {
    expect(axisText({ min: 0, max: 1, step: 1 / 3, ticks: [] }, 0.5)).toBe("0.500000000000");
  });
});

describe("valueText", () => {
  it("gives the decimals that the value needs", () => {
    const axis = niceAxis(0, 12);
    expect(axis.step).toBe(5);
    expect(valueText(axis, 12)).toBe("12");
    expect(valueText(axis, 12.5)).toBe("12.5");
    expect(valueText(axis, -3.25)).toBe("-3.25");
  });

  it("gives at most two decimals more than a tick", () => {
    expect(valueText(niceAxis(0, 12), 12.346)).toBe("12.35");
    expect(valueText(niceAxis(0, 12), 1 / 3)).toBe("0.33");
    expect(valueText(niceAxis(0, 1), 1 / 3)).toBe("0.333");
  });

  it("gives no sign to a value that the text shows as zero", () => {
    expect(valueText(niceAxis(0, 12), -0.001)).toBe("0.00");
    expect(valueText(niceAxis(0, 12), -0)).toBe("0");
  });

  it("gives a text that is the value, to the count of its decimals", () => {
    fc.assert(
      fc.property(anyLow, anySpan, anyLow, (low, span, value) => {
        const axis = niceAxis(low, low + span);
        const text = valueText(axis, value);
        expect(text).toMatch(/^-?\d+(\.\d+)?$/);
        // A value of the test has two decimals or fewer, so its text has no rounding.
        expect(Number(text)).toBeCloseTo(value, 9);
      }),
    );
  });
});

describe("logAxis", () => {
  /** A value of a log axis: from a millionth to a thousand million. */
  const anyFar = fc.tuple(fc.integer({ min: 100, max: 999 }), fc.integer({ min: -8, max: 7 })).map(([digits, power]) => digits * 10 ** power);
  const anySigned = fc.oneof(fc.constant(0), anyFar, anyFar.map((value) => -value));
  /** Two values in order, with 0 and negative values, and the smallest distance from 0 of the values. */
  const anyEnds = fc.tuple(anySigned, anySigned).map(([a, b]) => ({ low: Math.min(a, b), high: Math.max(a, b), near: Math.min(...[a, b].filter((value) => value !== 0).map(Math.abs)) }));

  it("has ticks at 1, 2 and 5 times each power of 10, and an equal length for each equal factor", () => {
    const axis = logAxis(1, 100, 6);
    expect(axis).toEqual({ min: 1, max: 100, step: 1, ticks: [1, 2, 5, 10, 20, 50, 100], log: 0 });
    expect(axisPart(axis, 10)).toBeCloseTo(0.5);
    expect(axisPart(axis, 2) - axisPart(axis, 1)).toBeCloseTo(axisPart(axis, 20) - axisPart(axis, 10));
  });

  it("grows each end to a tick, and has no error of a power of 10", () => {
    expect(logAxis(0.3, 0.7, 6)).toMatchObject({ min: 0.2, max: 1, ticks: [0.2, 0.5, 1] });
    expect(logAxis(3e-7, 4e22, 5)).toMatchObject({ min: 2e-7, max: 5e22 });
  });

  it("has only powers of 10 when 1, 2 and 5 are too many ticks", () => {
    expect(logAxis(1, 1000, 5).ticks).toEqual([1, 10, 100, 1000]);
    expect(logAxis(0.5, 3000, 5).ticks).toEqual([1, 10, 100, 1000]);
    expect(logAxis(1, 1e8, 5).ticks).toEqual([1, 100, 10_000, 1_000_000, 100_000_000]);
    // A range with one power of 10 also has its ends.
    expect(logAxis(2, 50, 3).ticks).toEqual([2, 10, 50]);
    expect(logAxis(2, 50, 1).ticks).toEqual([2, 50]);
  });

  it("is a symmetric log for a range that starts at 0", () => {
    const axis = logAxis(0, 600, 5, { near: 1 });
    expect(axis).toMatchObject({ min: 0, max: 1000, log: 1, ticks: [0, 10, 100, 1000] });
    expect([axisPart(axis, 0), axisPart(axis, 1000)]).toEqual([0, 1]);
    // The smallest value is not at the place of 0.
    expect(axisPart(axis, 1)).toBeGreaterThan(0.09);
    // With no `near`, the axis is almost linear to a thousandth of its end.
    expect(logAxis(0, 600).log).toBe(1);
  });

  it("has the same place on each side of 0 for a value and its negative value", () => {
    const axis = logAxis(-100, 100, 5, { near: 1 });
    expect(axis.ticks).toEqual([-100, -10, 0, 10, 100]);
    expect(axisPart(axis, 0)).toBeCloseTo(0.5);
    expect(axisPart(axis, 30) + axisPart(axis, -30)).toBeCloseTo(1);
    expect(logAxis(-500, -20, 5, { near: 20 })).toMatchObject({ min: -500, max: -20, ticks: [-500, -200, -100, -50, -20] });
  });

  it("shows one value in the middle of a range, and does not go below the floor", () => {
    expect(logAxis(5, 5)).toMatchObject({ min: 2, max: 10 });
    expect(logAxis(3, 3, 5, { floor: 3 })).toMatchObject({ min: 3, max: 5 });
    expect(logAxis(0, 0, 5, { floor: 0 })).toMatchObject({ min: 0, max: 1 });
  });

  it("has whole ticks for a count", () => {
    const { ticks } = logAxis(0, 40, 8, { floor: 0, whole: true, near: 1 });
    expect(ticks.every(Number.isInteger)).toBe(true);
    expect(logAxis(0, 40, 8, { whole: true, near: 0.01 }).log).toBe(1);
  });

  it("gives the axis from 0 to 1 for values that are not finite or not in order", () => {
    for (const [low, high] of [[Number.NaN, 1], [1, Infinity], [2, 1]] as const) expect(logAxis(low, high)).toEqual(EMPTY);
  });

  it("has each value in its range, keeps the order of the values, and gives a finite place", () => {
    fc.assert(
      fc.property(anyEnds, anyCount, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), ({ low, high, near }, count, a, b) => {
        const axis = logAxis(low, high, count, { near });
        expect(axis.min).toBeLessThanOrEqual(low);
        expect(axis.max).toBeGreaterThanOrEqual(high);
        // The sum can round to a value above the high end, and that value is not in the range.
        const between = (part: number): number => Math.min(high, low + part * (high - low));
        const [first, second] = [between(Math.min(a, b)), between(Math.max(a, b))];
        const places = [axis.min, low, first, second, high, axis.max].map((value) => axisPart(axis, value));
        expect(places[0]).toBe(0);
        expect(places[5]).toBeCloseTo(1, 12);
        places.slice(1).forEach((place, at) => expect(place).toBeGreaterThanOrEqual((places[at] ?? 0) - 1e-9));
        // Two values with a factor of 2 between them have two places.
        if (low > 0 && high >= 2 * low) expect(axisPart(axis, high)).toBeGreaterThan(axisPart(axis, low));
      }),
      { examples: [[{ low: -10000000, high: -0.0102, near: 0.0102 }, 1, 1, 0]] },
    );
  });

  it("has two ticks or more in its range, in order, and not more than its count plus 1", () => {
    fc.assert(
      fc.property(anyEnds, anyCount, ({ low, high, near }, count) => {
        const axis = logAxis(low, high, count, { near });
        expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
        expect(axis.ticks.length).toBeLessThanOrEqual(count + 1);
        axis.ticks.forEach((tick, at) => {
          expect(tick).toBeGreaterThanOrEqual(axis.min);
          expect(tick).toBeLessThanOrEqual(axis.max);
          if (at > 0) expect(tick).toBeGreaterThan(axis.ticks[at - 1] ?? 0);
          if (tick !== 0) expect([1, 2, 5]).toContain(firstDigit(Math.abs(tick)));
        });
      }),
    );
  });

  it("gives each tick a text that is the tick, and each value two decimals more than its power of 10", () => {
    const axis = logAxis(0.02, 3000);
    expect([0.02, 0.5, 1, 1000].map((tick) => axisText(axis, tick))).toEqual(["0.02", "0.5", "1", "1000"]);
    expect([0.0234, 0.5, 12.346, 1234, 0].map((value) => valueText(axis, value))).toEqual(["0.0234", "0.5", "12.35", "1234", "0"]);
    fc.assert(
      fc.property(anyEnds, anyCount, ({ low, high, near }, count) => {
        const ends = logAxis(low, high, count, { near });
        for (const tick of ends.ticks) expect(Number(axisText(ends, tick))).toBe(tick);
      }),
    );
  });

  it("keeps its scale with fixed ends, and has no end of 0 with no place for 0", () => {
    const axis = logAxis(1, 1000);
    expect(fixedAxis(axis, 5, 200)).toMatchObject({ min: 5, max: 200, log: 0, ticks: [10, 100] });
    expect(fixedAxis(axis, 0)).toBe(axis);
    expect(axisPart(axis, 0)).toBe(-Infinity);
  });
});

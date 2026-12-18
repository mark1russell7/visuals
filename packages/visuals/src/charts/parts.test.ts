import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fixedAxis, niceAxis } from "./axis.ts";
import { drawnReferences, referenceOmissions, usedLimits } from "./parts.ts";

describe("usedLimits", () => {
  it("uses a limit that does not cut a value", () => {
    expect(usedLimits({ min: -5, max: 100 }, 0, 80, "values")).toEqual({ min: -5, max: 100, omissions: [] });
    expect(usedLimits(undefined, 0, 80, "values")).toEqual({ min: undefined, max: undefined, omissions: [] });
  });

  it("does not use a limit that cuts a value, that is not finite, or that is not after the start", () => {
    expect(usedLimits({ min: 10, max: 50 }, 0, 80, "values").omissions.map((omission) => omission.part)).toEqual(["values.min", "values.max"]);
    expect(usedLimits({ max: Number.POSITIVE_INFINITY }, 0, 80, "values").omissions).toEqual([{ part: "values.max", message: "values.max is not a finite number: Infinity" }]);
    // With no value, each finite limit is used, if the start is before the end.
    expect(usedLimits({ min: 5, max: 5 }, Infinity, -Infinity, "times")).toMatchObject({ min: 5, max: undefined });
  });

  it("does not use a max at the floor when each value is at the floor, because the axis then has no length", () => {
    expect(usedLimits({ max: 0 }, 0, 0, "values", 0)).toEqual({
      min: undefined,
      max: undefined,
      omissions: [{ part: "values.max", message: "values.max is not above the start of the axis: 0 is not above 0" }],
    });
    // A value above the floor, a value below the floor, or a min, gives the axis a length.
    expect(usedLimits({ max: 5 }, 5, 5, "values", 0)).toMatchObject({ max: 5, omissions: [] });
    expect(usedLimits({ max: 0 }, -5, 0, "values", 0)).toMatchObject({ max: 0, omissions: [] });
    expect(usedLimits({ min: -1, max: 0 }, 0, 0, "values", 0)).toMatchObject({ min: -1, max: 0, omissions: [] });
  });

  it("never gives a start above the lowest value or an end below the highest value", () => {
    const number = fc.double({ min: -1e9, max: 1e9, noNaN: true });
    fc.assert(
      fc.property(number, number, fc.option(number, { nil: undefined }), fc.option(number, { nil: undefined }), (a, b, min, max) => {
        const low = Math.min(a, b), high = Math.max(a, b);
        const used = usedLimits({ min, max }, low, high, "values");
        if (used.min !== undefined) expect(used.min).toBeLessThanOrEqual(low);
        if (used.max !== undefined) expect(used.max).toBeGreaterThanOrEqual(high);
        if (used.min !== undefined && used.max !== undefined) expect(used.min).toBeLessThan(used.max);
        // Each limit is used, or one omission tells it.
        const given = [min, max].filter((end) => end !== undefined).length;
        const kept = [used.min, used.max].filter((end) => end !== undefined).length;
        expect(kept + used.omissions.length).toBe(given);
      }),
      { seed: seedOf("charts/used-limits"), numRuns: 500 },
    );
  });
});

describe("fixedAxis", () => {
  it("keeps only the ticks in the new range", () => {
    const axis = fixedAxis(niceAxis(0, 23), undefined, 23);
    expect(axis.min).toBe(0);
    expect(axis.max).toBe(23);
    expect(axis.ticks.every((tick) => tick <= 23)).toBe(true);
    expect(fixedAxis(niceAxis(0, 10), 5, 5)).toEqual(niceAxis(0, 10));
  });
});

describe("reference lines", () => {
  it("draw each line with a name and a finite value, and tell each other line", () => {
    const lines = [{ name: "Target", value: 1 }, { name: "", value: 2 }, { name: "Limit", value: Number.NaN }];
    expect(drawnReferences(lines)).toEqual([{ name: "Target", value: 1 }]);
    expect(referenceOmissions(lines).map((omission) => omission.part)).toEqual(["references[1]", "references[2]"]);
    expect(drawnReferences(undefined)).toEqual([]);
  });
});

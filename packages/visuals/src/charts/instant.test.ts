import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { instantOf } from "./instant.ts";

describe("instantOf", () => {
  it("reads a number of milliseconds, a date and a date with a time and a zone", () => {
    expect([0, 5, "2026-12-01", "2026-12-01T09:30Z", "2026-12-01T09:30:00+01:00"].map(instantOf)).toEqual([0, 5, Date.UTC(2026, 11, 1), Date.UTC(2026, 11, 1, 9, 30), Date.UTC(2026, 11, 1, 8, 30)]);
  });

  it("gives nothing for a value that is not one instant", () => {
    for (const value of ["soon", "", "2026-12-01T09:30", "2026-13-45", "12", Number.NaN, Infinity, null, undefined, {}, true]) expect(instantOf(value)).toBeUndefined();
  });

  it("reads the ISO text of each date as the time of the date", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 4e12 }), (time) => instantOf(new Date(time).toISOString()) === time));
  });
});

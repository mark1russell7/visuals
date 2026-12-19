import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FLOOR_SIDES } from "./place.ts";
import { readFloorState } from "./state.ts";

describe("readFloorState", () => {
  it("gives no list for a value that is not a list", () => {
    for (const value of [undefined, null, "a", 4, {}, { panels: [] }]) expect(readFloorState(value)).toBeUndefined();
  });

  it("drops an entry with no id and a second entry of an id", () => {
    expect(readFloorState([null, 1, {}, { id: 4 }, { id: "a", pinned: true }, { id: "a" }])).toEqual([{ id: "a", side: undefined, pinned: true, scroll: 0 }]);
  });

  it("gives each incorrect field its default", () => {
    expect(readFloorState([{ id: "a", side: "above", pinned: "yes", scroll: -4 }, { id: "b", side: "left", pinned: false, scroll: 1.6 }, { id: "c", scroll: Infinity }])).toEqual([
      { id: "a", side: undefined, pinned: false, scroll: 0 },
      { id: "b", side: "left", pinned: false, scroll: 2 },
      { id: "c", side: undefined, pinned: false, scroll: 0 },
    ]);
  });

  it("reads each state back from its JSON, and stops at no value", () => {
    const state = fc.uniqueArray(fc.record({ id: fc.string(), side: fc.constantFrom(...FLOOR_SIDES), pinned: fc.boolean(), scroll: fc.nat() }), { selector: (one) => one.id });
    const runs = { seed: seedOf("floor/state"), numRuns: 200 };
    fc.assert(fc.property(state, (value) => void expect(readFloorState(JSON.parse(JSON.stringify(value)))).toEqual(value)), runs);
    fc.assert(fc.property(fc.array(fc.anything()), (value) => void expect(Array.isArray(readFloorState(value))).toBe(true)), runs);
  });
});

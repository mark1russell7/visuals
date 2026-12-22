import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { withDiagnosis } from "./contract.ts";
import { lensCoverage, lensSources, type LensCatalog } from "./coverage.ts";
import { LANES } from "./sample.ts";

const CATALOG: LensCatalog = {
  levels: [{ id: "link", label: "Link" }, { id: "tcp", label: "TCP" }],
  parts: [
    { id: "ring", label: "The ring", level: "link", lenses: ["nic"] },
    { id: "cable", label: "The cable", level: "link", lenses: [] },
    { id: "retry", label: "The retry", level: "tcp", lenses: ["rto", "tlp"] },
  ],
};

describe("the coverage of a catalog", () => {
  it("counts the parts with a lens on each level, and names each gap", () => {
    const coverage = lensCoverage(CATALOG, ["nic", "rto", "tlp", "extra"]);
    expect(coverage).toMatchObject({ shown: 2, parts: 3, spare: ["extra"], faults: [] });
    expect(coverage.levels.map(({ id, shown, parts, gaps }) => [id, shown, parts, gaps.map((gap) => gap.id)])).toEqual([["link", 1, 2, ["cable"]], ["tcp", 1, 1, []]]);
  });

  it("opens a gap again when its last lens goes away", () => {
    expect(lensCoverage(CATALOG, ["nic", "tlp"]).shown).toBe(2);
    const coverage = lensCoverage(CATALOG, ["nic"]);
    expect(coverage.levels[1]?.gaps.map(({ id }) => id)).toEqual(["retry"]);
    expect(coverage.faults.map(({ code, part }) => [code, part])).toEqual([["unknown", "parts[2].lenses[0]"], ["unknown", "parts[2].lenses[1]"]]);
  });

  it("finds a second record with one name, and a part of an unknown level", () => {
    const { faults, shown, levels } = lensCoverage({ levels: [...CATALOG.levels, { id: "tcp", label: "again" }], parts: [{ id: "a", label: "A", level: "wifi", lenses: ["x"] }, { id: "a", label: "A", level: "link", lenses: [] }] }, ["x"]);
    expect(faults.map(({ code, part }) => `${code} ${part}`)).toEqual(["twice levels[2].id", "twice parts[1].id", "unknown parts[0].level"]);
    expect(shown).toBe(1);
    expect(levels.reduce((sum, level) => sum + level.shown, 0)).toBe(0);
  });

  it("does not lose a part: the parts with a lens and the gaps are all the parts", () => {
    const names = ["a", "b", "c", "d"];
    const parts = fc.uniqueArray(fc.record({ id: fc.string(), label: fc.string(), level: fc.constantFrom("link", "tcp"), lenses: fc.subarray(names) }), { selector: ({ id }) => id });
    fc.assert(
      fc.property(parts, fc.subarray(names), (list, lenses) => {
        const coverage = lensCoverage({ levels: CATALOG.levels, parts: list }, lenses);
        expect(coverage.parts).toBe(list.length);
        expect(coverage.shown + coverage.levels.reduce((sum, { gaps }) => sum + gaps.length, 0)).toBe(list.length);
        for (const lens of lenses) expect(lensCoverage({ levels: CATALOG.levels, parts: list }, lenses.filter((name) => name !== lens)).shown).toBeLessThanOrEqual(coverage.shown);
      }),
      { seed: seedOf("lens-coverage") },
    );
  });
});

describe("the sources of a lens", () => {
  it("counts the computed bands, the measured medians and the facts of a diagnosis", () => {
    expect(lensSources(LANES)).toEqual({ bands: 3, measured: 1, diagnosis: 0 });
    expect(lensSources(LANES.map((lane) => (lane.id === "tcp" ? withDiagnosis(lane, [{ label: "loss", value: "2%" }]) : lane)))).toEqual({ bands: 3, measured: 1, diagnosis: 1 });
  });
});

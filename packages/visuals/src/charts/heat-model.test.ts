import { readFileSync } from "node:fs";
import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  HEAT_FAULT_CODES,
  HEAT_LEVELS,
  HEAT_ROW,
  HEAT_STEP_RANGE,
  checkHeat,
  heatAt,
  heatLegend,
  heatLevel,
  heatModel,
  heatOmissions,
  heatScale,
  heatSet,
  heatStep,
  type HeatData,
  type HeatFaultCode,
  type HeatModelOptions,
} from "./heat-model.ts";

const SIZE = { width: 640, height: 0 };

/** The jobs of each step on each system. The step `Docs` has no value on Windows. */
const JOBS: HeatData = {
  cells: [
    { row: "Build", column: "Linux", value: 42 },
    { row: "Build", column: "Windows", value: 21 },
    { row: "Test", column: "Linux", value: 64 },
    { row: "Test", column: "Windows", value: 33 },
    { row: "Docs", column: "Linux", value: 12 },
  ],
};

/** The sets of values of the property tests: small counts, values on the two sides of 0, and values near the ends of the numbers of the computer. */
const VALUES: readonly fc.Arbitrary<number>[] = [fc.integer({ min: 0, max: 100 }), fc.integer({ min: -1000, max: 1000 }), uniformDouble({ min: -1e9, max: 1e9 }), fc.double({ min: -1e300, max: 1e300, noNaN: true })];

const NAME = fc.oneof(fc.string({ minLength: 1, maxLength: 6 }), fc.string({ minLength: 1, maxLength: 40 }), fc.constantFrom("Mon", "Tue", "Wed", "09:00", "漢字", "Wi"));

/** Data with unique pairs: a grid of names, and a value or no value for each pair. */
const DATA: fc.Arbitrary<HeatData> = fc.constantFrom(...VALUES).chain((value) =>
  fc
    .record({
      rows: fc.uniqueArray(NAME, { minLength: 1, maxLength: 8 }),
      columns: fc.uniqueArray(NAME, { minLength: 1, maxLength: 8 }),
      values: fc.array(fc.option(value, { nil: undefined, freq: 4 }), { minLength: 64, maxLength: 64 }),
    })
    .map(({ rows, columns, values }) => ({
      cells: rows.flatMap((row, r) => columns.flatMap((column, c) => [values[r * 8 + c]].flatMap((one) => (one === undefined ? [] : [{ row, column, value: one }])))),
    })),
);

const OPTIONS: fc.Arbitrary<HeatModelOptions> = fc.record({
  size: fc.record({ width: fc.integer({ min: 0, max: 1600 }), height: fc.constant(0) }),
  steps: fc.option(fc.integer({ min: 0, max: 9 }), { nil: undefined }),
  whole: fc.boolean(),
});

const RUNS = { numRuns: 300 } as const;

describe("checkHeat", () => {
  it("gives no fault for good data, and none for data with no item", () => {
    expect(checkHeat(JOBS)).toEqual([]);
    expect(checkHeat({ cells: [] })).toEqual([]);
  });

  it("gives each code of a fault at its part", () => {
    const faults = checkHeat({
      cells: [
        { row: "Build", column: "Linux", value: Number.NaN },
        { row: " ", column: "Linux", value: 1 },
        { row: "Build", column: "", value: 1 },
        { row: "Build", column: "Linux", value: 2 },
      ],
    });
    expect(faults.map((fault) => [fault.code, fault.part])).toEqual([
      ["number", "cells[0].value"],
      ["name", "cells[1].row"],
      ["name", "cells[2].column"],
      ["pair", "cells[3]"],
    ]);
    const codes: readonly HeatFaultCode[] = faults.map((fault) => fault.code);
    expect(new Set(codes)).toEqual(new Set(HEAT_FAULT_CODES));
  });

  it("accepts the data of the shape matrix of splay", () => {
    expect(checkShape(shapeById("matrix")!, JOBS)).toMatchObject({ tag: "ok" });
  });
});

describe("heatModel", () => {
  it("gives one cell for each pair of a row and a column, also for a pair with no value", () => {
    const model = heatModel(JOBS, { size: SIZE });
    expect(model.rows.map((label) => label.name)).toEqual(["Build", "Test", "Docs"]);
    expect(model.columns.map((label) => label.name)).toEqual(["Linux", "Windows"]);
    expect(model.cells).toHaveLength(6);
    const docs = model.cells.find((cell) => cell.row === 2 && cell.column === 1)!;
    expect(docs).toMatchObject({ value: undefined, item: undefined, step: undefined, level: undefined, strong: false, fits: false, text: "No value", label: "Docs, Windows: No value" });
    expect(model.cells.find((cell) => cell.row === 1 && cell.column === 0)).toMatchObject({ value: 64, item: 2, text: "64", fits: true, label: "Test, Linux: 64" });
    expect(model.size.height).toBe(model.plot.y + 3 * HEAT_ROW);
  });

  it("has a scale of round steps with a legend, from the lightest color to the strongest", () => {
    const model = heatModel(JOBS, { size: SIZE, whole: true });
    expect(model.scale.steps.map((step) => [step.from, step.to])).toEqual([
      [0, 20],
      [20, 40],
      [40, 60],
      [60, 80],
    ]);
    expect(model.scale.steps.map((step) => step.level)).toEqual([1, 3, 5, 7]);
    expect(model.legend.map((entry) => entry.text)).toEqual(["0 to 20", "20 to 40", "40 to 60", "60 to 80"]);
    expect(heatLegend(model.scale, { value: (value) => `${String(value)} jobs` })[0]?.text).toBe("0 jobs to 20 jobs");
    // The cell of the largest value has the strongest color, and its number has the color of the surface.
    expect(model.cells.find((cell) => cell.value === 64)).toMatchObject({ step: 3, level: 7, strong: true });
    expect(model.cells.find((cell) => cell.value === 12)).toMatchObject({ step: 0, level: 1, strong: false });
  });

  it("shows a number only in a cell with space for it", () => {
    const wide = heatModel(JOBS, { size: SIZE });
    expect(wide.cells.filter((cell) => cell.fits)).toHaveLength(5);
    const narrow = heatModel({ cells: [{ row: "A", column: "B", value: 123_456_789 }] }, { size: { width: 80, height: 0 } });
    expect(narrow.cells[0]?.fits).toBe(false);
    expect(narrow.cells[0]?.label).toBe("A, B: 123456789");
  });

  it("makes a long name shorter, and keeps the full name", () => {
    const long = "A very long name of a row that does not fit";
    const model = heatModel({ cells: [{ row: long, column: "B", value: 1 }] }, { size: { width: 300, height: 0 } });
    expect(model.rows[0]?.name).toBe(long);
    expect(model.rows[0]?.text.endsWith("…")).toBe(true);
    expect(model.rows[0]!.box.w).toBeLessThanOrEqual(300 * 0.35 + 0.5);
  });

  it("gives a picture with no cell for data with no item", () => {
    const model = heatModel({ cells: [] }, { size: SIZE });
    expect(model).toMatchObject({ cells: [], rows: [], columns: [], legend: [], size: { width: 640, height: 0 } });
  });

  it("finds the cell at a place of the picture", () => {
    const model = heatModel(JOBS, { size: SIZE });
    const cell = model.cells[3]!;
    expect(heatAt(model, { x: cell.box.x + 1, y: cell.box.y + 1 })).toBe(3);
    expect(heatAt(model, { x: 0, y: 0 })).toBeUndefined();
  });

  it("tells a count of steps that it does not use", () => {
    expect(heatOmissions({ steps: 4 })).toEqual([]);
    expect(heatOmissions({})).toEqual([]);
    expect(heatOmissions({ steps: 1 })).toEqual([{ part: "steps", message: "steps is not a whole number from 2 to 6: 1" }]);
    expect(heatOmissions({ steps: 2.5 })).toHaveLength(1);
  });
});

describe("the properties of the heat map", () => {
  it("has one cell for each pair of a row and a column, with the value of its item", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const set = heatSet(data);
        const model = heatModel(data, options);
        expect(model.cells).toHaveLength(set.rows.length * set.columns.length);
        const pairs = new Set(model.cells.map((cell) => `${String(cell.row)}:${String(cell.column)}`));
        expect(pairs.size).toBe(model.cells.length);
        let items = 0;
        for (const cell of model.cells) {
          const item = cell.item === undefined ? undefined : data.cells[cell.item];
          expect(cell.value).toBe(item?.value);
          if (item === undefined) continue;
          items += 1;
          expect([item.row, item.column]).toEqual([set.rows[cell.row], set.columns[cell.column]]);
        }
        expect(items).toBe(data.cells.length);
      }),
      { seed: seedOf("charts/heat-cells"), ...RUNS },
    );
  });

  // The gate of the item: a larger value never has a lighter step of the scale.
  it("never gives a larger value a lighter step", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const { cells, scale } = heatModel(data, options);
        const filled = cells.filter((cell) => cell.value !== undefined);
        expect(scale.steps.length).toBeLessThanOrEqual(HEAT_LEVELS);
        for (const a of filled) {
          expect(a.level).toBeGreaterThanOrEqual(1);
          expect(a.level).toBeLessThanOrEqual(HEAT_LEVELS);
          for (const b of filled) {
            if (a.value! < b.value!) {
              expect(a.step!).toBeLessThanOrEqual(b.step!);
              expect(a.level!).toBeLessThanOrEqual(b.level!);
            }
          }
        }
      }),
      { seed: seedOf("charts/heat-steps"), ...RUNS },
    );
  });

  it("puts each value in the range of its step", () => {
    fc.assert(
      fc.property(fc.constantFrom(...VALUES).chain((value) => fc.array(value, { minLength: 1, maxLength: 40 })), OPTIONS, (values, options) => {
        const scale = heatScale(values, options);
        for (const value of values) {
          const step = scale.steps[heatStep(scale, value)!]!;
          expect(value).toBeGreaterThanOrEqual(step.from);
          expect(value).toBeLessThanOrEqual(step.to);
        }
      }),
      { seed: seedOf("charts/heat-ranges"), ...RUNS },
    );
  });

  it("gives each step a stronger color than the step before it", () => {
    for (let count = 1; count <= HEAT_LEVELS; count += 1) {
      const levels = Array.from({ length: count }, (_, index) => heatLevel(index, count));
      expect(levels.every((level, at) => at === 0 || level > (levels[at - 1] ?? 0))).toBe(true);
      if (count > 1) expect([levels[0], levels.at(-1)]).toEqual([1, HEAT_LEVELS]);
    }
    expect(HEAT_STEP_RANGE.max + 1).toBeLessThanOrEqual(HEAT_LEVELS);
  });
});

describe("the colors of the heat map in the style sheet", () => {
  const sheet = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  /** This function gives the part of the strong color in the color of a level, from 0 to 100. */
  const strongPart = (level: number): number => {
    const rule = new RegExp(`\\.visuals-heat \\[data-level="${String(level)}"\\] \\{\\s*--_heat: ([^;]+);`).exec(sheet)?.[1];
    if (rule === undefined) throw new Error(`The style sheet has no color of the level ${String(level)}.`);
    if (rule.trim() === "var(--_heat-low)") return 0;
    if (rule.trim() === "var(--_heat-high)") return 100;
    const part = /color-mix\(in oklab, var\(--_heat-high\) (\d+)%, var\(--_heat-low\)\)/.exec(rule)?.[1];
    if (part === undefined) throw new Error(`The color of the level ${String(level)} is not a mix of the two colors: ${rule}`);
    return Number(part);
  };

  it("has one color for each level, with more of the strong color at each level", () => {
    const parts = Array.from({ length: HEAT_LEVELS }, (_, at) => strongPart(at + 1));
    expect(parts[0]).toBe(0);
    expect(parts.at(-1)).toBe(100);
    expect(parts.every((part, at) => at === 0 || part > (parts[at - 1] ?? 0))).toBe(true);
  });
});

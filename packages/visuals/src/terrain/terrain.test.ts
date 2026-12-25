import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkTerrain, ridgeText, TERRAIN_SIZE, TERRAIN_STEPS, terrainCorners, terrainOf, terrainTable, terrainText, type TerrainData } from "./terrain.ts";

const DATA: TerrainData = {
  unit: "GB",
  rows: [{ id: "a", label: "Build", limit: 8 }, { id: "b", label: "Index", limit: 4 }, { id: "c", label: "Docs" }, { id: "d", label: "Idle", limit: 2 }],
  columns: [{ id: 1, label: "08:00" }, { id: 2, label: "09:00" }, { id: 3, label: "10:00" }],
  cells: [
    { row: "a", column: 3, value: 7.6 },
    { row: "a", column: 1, value: 2 },
    { row: "b", column: 2, value: 10 },
    { row: "b", column: 3, value: 4.5 },
    { row: "b", column: 1, value: 4 },
    { row: "c", column: 2, value: 0 },
  ],
};

/** The data of a terrain with no fault. */
const good: fc.Arbitrary<TerrainData> = fc
  .record({ rows: fc.array(fc.option(fc.integer({ min: 0, max: 50 }), { nil: undefined }), { minLength: 1, maxLength: 12 }), columns: fc.integer({ min: 1, max: 9 }), values: fc.array(fc.option(fc.double({ min: 0, max: 1e6, noNaN: true }), { nil: undefined }), { maxLength: 108 }) })
  .map(({ rows, columns, values }) => ({
    rows: rows.map((limit, id) => ({ id, label: `Row ${String(id)}`, limit })),
    columns: Array.from({ length: columns }, (_, id) => ({ id, label: `Step ${String(id)}` })),
    cells: values.slice(0, rows.length * columns).flatMap((value, at) => (value === undefined ? [] : [{ row: Math.floor(at / columns), column: at % columns, value }])),
  }));

describe("the ridges of a terrain", () => {
  it("have one block for each cell, in the order of the columns, and no block for a pair with no cell", () => {
    const { blocks, ridges } = terrainOf(DATA);
    expect(blocks.map(({ ridge, column, value }) => [ridge, column, value])).toEqual([[0, 0, 2], [0, 2, 7.6], [1, 0, 4], [1, 1, 10], [1, 2, 4.5], [2, 1, 0]]);
    expect(ridges.map(({ values }) => values)).toEqual([2, 3, 1, 0]);
  });

  it("share one scale: the largest value or limit has the full height", () => {
    const { blocks, ridges, top } = terrainOf(DATA);
    expect(top).toBe(10);
    expect(blocks[3]).toMatchObject({ h: TERRAIN_SIZE.height, step: TERRAIN_STEPS - 1, x: TERRAIN_SIZE.width / 3 });
    expect(ridges[0]?.rail).toBeCloseTo(0.8 * TERRAIN_SIZE.height, 9);
    expect(terrainOf({ ...DATA, cells: [], rows: [{ id: 1, label: "One", limit: 6 }] })).toMatchObject({ top: 6, ridges: [{ rail: TERRAIN_SIZE.height, peak: undefined, level: "unknown" }] });
  });

  it("tell the level of a value: over a limit, near it from 0.9 of it, or ok", () => {
    const { blocks, ridges } = terrainOf(DATA);
    // The value 4 of the second ridge is at its limit of 4, and 7.6 is more than 0.9 of 8.
    expect(blocks.map(({ level }) => level)).toEqual(["ok", "near", "near", "over", "over", "unknown"]);
    expect(ridges.map(({ level, over }) => [level, over])).toEqual([["near", 0], ["over", 2], ["unknown", 0], ["unknown", 0]]);
  });

  it("do not overlap, stay in the size of the scene and keep the order of the values in the heights and the steps", () => {
    fc.assert(
      fc.property(good, (data) => {
        expect(checkTerrain(data)).toEqual([]);
        const { ridges, blocks, width, depth, top } = terrainOf(data);
        expect(blocks).toHaveLength(data.cells.length);
        expect(depth).toBeLessThanOrEqual(TERRAIN_SIZE.depth + 1e-9);
        ridges.slice(1).forEach(({ z }, at) => expect(z).toBeGreaterThan(ridges[at]!.z + ridges[at]!.d));
        expect(ridges.at(-1)!.z + ridges.at(-1)!.d).toBeCloseTo(depth, 9);
        for (const { x, w, h, step, value } of blocks) {
          expect(x + w).toBeLessThanOrEqual(width + 1e-9);
          expect(h).toBeLessThanOrEqual(TERRAIN_SIZE.height + 1e-9);
          expect(h * top).toBeCloseTo(value * TERRAIN_SIZE.height, 3);
          expect(step).toBeLessThan(TERRAIN_STEPS);
        }
        const sorted = [...blocks].sort((a, b) => a.value - b.value);
        sorted.slice(1).forEach(({ step }, at) => expect(step).toBeGreaterThanOrEqual(sorted[at]!.step));
      }),
      { seed: seedOf("the ridges of a terrain"), numRuns: 200 },
    );
  });

  it("give the corners of the highest part of each ridge, so a view has no empty space above a low ridge", () => {
    const terrain = terrainOf(DATA);
    const corners = terrainCorners(terrain);
    expect(corners).toHaveLength(32);
    const highest = [0, 1, 2, 3].map((ridge) => Math.max(...corners.slice(ridge * 8, ridge * 8 + 8).map(({ y }) => y)));
    // The limit of the first ridge is above its values, and the third ridge has only the value 0.
    expect(highest.map((y) => Math.round(y))).toEqual([144, 180, 0, 36]);
    expect(terrainCorners(terrainOf({ rows: [], columns: [], cells: [] }))).toEqual([]);
  });
});

describe("the texts of a terrain", () => {
  it("tell the largest value of each ridge, its column and its state against its limit", () => {
    expect(terrainText(terrainOf(DATA)).split("\n")).toEqual([
      "Build: at most 7.6 GB at 10:00, near its limit of 8 GB.",
      "Index: at most 10 GB at 09:00, over its limit of 4 GB in 2 of 3.",
      "Docs: at most 0 GB at 09:00.",
      "Idle: no value, with a limit of 2 GB.",
    ]);
    const [low, none] = terrainOf({ ...DATA, unit: undefined, rows: [{ id: "a", label: "A", limit: 100 }, { id: "z", label: "Z" }] }).ridges;
    expect([ridgeText(low!), ridgeText(none!)]).toEqual(["at most 7.6 at 10:00, in its limit of 100", "no value"]);
  });

  it("have a table with one row for each ridge and one column for each step", () => {
    expect(terrainTable(terrainOf(DATA))).toEqual({
      head: ["Row", "Limit", "08:00", "09:00", "10:00"],
      rows: [["Build", "8 GB", "2 GB", "", "7.6 GB"], ["Index", "4 GB", "4 GB", "10 GB", "4.5 GB"], ["Docs", "", "", "0 GB", ""], ["Idle", "2 GB", "", "", ""]],
    });
  });
});

describe("the check of a terrain", () => {
  it("names the part of each fault", () => {
    const faults = checkTerrain({
      rows: [{ id: 1, label: " ", limit: -1 }, { id: 1, label: "Two" }],
      columns: [{ id: "x", label: "X" }, { id: "x", label: "Y" }],
      cells: [{ row: 1, column: "x", value: 1 }, { row: 1, column: "x", value: NaN }, { row: "1", column: "y", value: -2 }],
    });
    expect(faults.map(({ code, part }) => `${code} ${part}`)).toEqual(["name rows[0].label", "id rows[1].id", "id columns[1].id", "number rows[0].limit", "pair cells[1]", "number cells[1].value", "ref cells[2].row", "ref cells[2].column", "number cells[2].value"]);
    expect(faults[0]?.message).toBe("rows[0].label is empty");
    expect(checkTerrain(DATA)).toEqual([]);
  });
});

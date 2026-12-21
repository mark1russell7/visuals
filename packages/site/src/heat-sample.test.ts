import { checkHeat, heatModel, heatSet } from "@mark1russell7/visuals/charts/heat";
import { describe, expect, it } from "vitest";
import { HEAT_SAMPLES } from "./heat-sample.ts";

const sampleOf = (id: string) => HEAT_SAMPLES.find((sample) => sample.id === id)!;

describe("the samples of the heat map", () => {
  it("have no fault, one name each, and a title", () => {
    for (const { data } of HEAT_SAMPLES) expect(checkHeat(data)).toEqual([]);
    expect(new Set(HEAT_SAMPLES.map((sample) => sample.id)).size).toBe(HEAT_SAMPLES.length);
    for (const sample of HEAT_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with a full week of days and hours, with a number in each cell on a wide page", () => {
    const { data } = sampleOf("week");
    const set = heatSet(data);
    expect([set.rows.length, set.columns.length]).toEqual([7, 8]);
    expect(heatModel(data, { size: { width: 720, height: 0 } }).cells.every((cell) => cell.fits)).toBe(true);
  });

  it("have a sample with a pair that has no value, as its text tells", () => {
    const sample = sampleOf("systems");
    const empty = heatModel(sample.data, { size: { width: 720, height: 0 } }).cells.filter((cell) => cell.value === undefined);
    expect(empty.map((cell) => cell.label)).toEqual(["Documentation of the stage, Windows: No value"]);
    expect(sample.read).toContain("no color");
  });
});

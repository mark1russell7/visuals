import { barsModel, barsSet, barsTable, checkBars } from "@mark1russell7/visuals/charts/bars";
import { describe, expect, it } from "vitest";
import { BARS_SAMPLES } from "./bars-sample.ts";

const sampleOf = (id: string) => BARS_SAMPLES.find((sample) => sample.id === id)!;

describe("the samples of the bar chart", () => {
  it("have no fault", () => {
    for (const { data } of BARS_SAMPLES) expect(checkBars(data)).toEqual([]);
  });

  it("have one name each, and a title", () => {
    expect(new Set(BARS_SAMPLES.map((sample) => sample.id)).size).toBe(BARS_SAMPLES.length);
    for (const sample of BARS_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with a step that has jobs on one system only", () => {
    const docs = barsSet(sampleOf("groups").data).categories.at(-1)!;
    expect(docs.names).toEqual(["Docs"]);
    expect(docs.cells.filter((cell) => cell !== undefined)).toHaveLength(1);
  });

  it("have a sample with five names in the last bar, and each name in the table", () => {
    const sample = sampleOf("names");
    const other = barsSet(sample.data, sample).categories.at(-1)!;
    expect(other.other).toBe(true);
    expect(other.names).toHaveLength(5);
    expect(barsTable(sample.data).rows).toHaveLength(sample.data.items.length);
    // Its text tells that the bars are flat, also on a wide page.
    expect(barsModel(sample.data, { ...sample, size: { width: 720, height: 300 } }).direction).toBe("flat");
  });

  it("have a sample with values on the two sides of zero", () => {
    const { axis } = barsModel(sampleOf("change").data, { size: { width: 720, height: 300 } });
    expect(axis.min).toBeLessThan(0);
    expect(axis.max).toBeGreaterThan(0);
  });
});

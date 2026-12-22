import { axisPart } from "@mark1russell7/visuals/charts/core";
import { checkRanges, rangeAxes, rangeTable, rangeText } from "@mark1russell7/visuals/charts/ranges";
import { describe, expect, it } from "vitest";
import { RANGES_SAMPLES, shortNumber, unitFormat } from "./ranges-sample.ts";

/** This function gives a sample by its name. */
const sampleOf = (id: string): (typeof RANGES_SAMPLES)[number] => {
  const sample = RANGES_SAMPLES.find((item) => item.id === id);
  if (sample === undefined) throw new Error(`The page has no sample ${id}.`);
  return sample;
};

describe("the texts of the values", () => {
  it("give at most three significant digits", () => {
    expect([shortNumber(0.25), shortNumber(12), shortNumber(1234), shortNumber(0.123456)]).toEqual(["0.25", "12", "1230", "0.123"]);
  });

  it("give the unit of each measure, and no unit for a measure with no unit", () => {
    const text = unitFormat(["s", "GB"]).value;
    expect([text?.(4.5, 0), text?.(2, 1), text?.(3, 2)]).toEqual(["4.5 s", "2 GB", "3"]);
  });
});

describe("the samples of the range cards", () => {
  it("have no fault, and each id is used one time", () => {
    for (const sample of RANGES_SAMPLES) expect(checkRanges(sample.data)).toEqual([]);
    expect(new Set(RANGES_SAMPLES.map((sample) => sample.id)).size).toBe(RANGES_SAMPLES.length);
  });

  it("start each linear axis at 0, because no measure is below 0", () => {
    for (const sample of RANGES_SAMPLES) for (const axis of rangeAxes(sample.data)) if (axis.log === undefined) expect(axis.min).toBe(0);
  });

  it("have waits from a second to 40 minutes on log axes, and each middle value of a wait has its own place", () => {
    const { data } = sampleOf("waits");
    const [wait, run] = rangeAxes(data);
    expect(wait).toMatchObject({ min: 0, max: 5000, ticks: [0, 10, 100, 1000] });
    expect(run).toMatchObject({ min: 2, max: 2000, log: 0, ticks: [10, 100, 1000] });
    if (wait === undefined) return;
    const places = data.cards.map((card) => axisPart(wait, card.ranges[0]?.mid ?? 0)).sort((a, b) => a - b);
    // On a linear axis, the two shortest waits have places nearer than 1 part in 300.
    places.slice(1).forEach((place, at) => expect(place - (places[at] ?? 0)).toBeGreaterThan(0.1));
  });

  it("give one row of the table for each card, with the unit of each value", () => {
    for (const sample of RANGES_SAMPLES) {
      const table = rangeTable(sample.data, sample.format);
      expect(table.rows.map((row) => row[0])).toEqual(sample.data.cards.map((card) => card.name));
      expect(table.rows.every((row) => row.length === table.head.length)).toBe(true);
    }
    const levels = rangeTable(sampleOf("levels").data, sampleOf("levels").format);
    expect(levels.head).toEqual(["Card", "Wait p10", "Wait p50", "Wait p90", "Run p10", "Run p50", "Run p90", "Share", "Jobs"]);
    expect(levels.rows[3]).toEqual(["L3 heavy", "60 s", "", "600 s", "5 s", "12 s", "30 s", "3%", "9"]);
  });

  it("tell the smallest and the largest middle value of each measure", () => {
    expect(rangeText(sampleOf("routes").data, sampleOf("routes").format)).toBe(
      "5 cards. Time p50 from 9 ms (GET /items/:id) to 180 ms (POST /upload). Size p50 from 0.6 KB (POST /items) to 25 KB (GET /search).",
    );
  });

  it("have a card with no data of a measure, and a range with no middle value", () => {
    expect(sampleOf("routes").data.cards.some((card) => card.ranges.includes(undefined))).toBe(true);
    expect(sampleOf("levels").data.cards.some((card) => card.ranges.some((range) => range !== undefined && range.mid === undefined))).toBe(true);
  });
});

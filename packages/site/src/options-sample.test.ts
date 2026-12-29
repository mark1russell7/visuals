import { readFileSync } from "node:fs";
import { barsModel, barsTable, checkBars } from "@mark1russell7/visuals/charts/bars";
import { checkLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { describe, expect, it } from "vitest";
import { NARROW_WIDTH, OPTION_SAMPLES, barsOf, lineOf } from "./options-sample.ts";

const page = readFileSync(new URL("../charts/index.html", import.meta.url), "utf8");
const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const site = JSON.parse(readFileSync(new URL("../../../.github/site.json", import.meta.url), "utf8")) as Readonly<Record<string, string>>;

/** The widths of the plot of the narrow example: its box at 1280 and at 390 pixels, and the box of a page of 360 pixels. */
const NARROW = [NARROW_WIDTH, 320];
const directionsOf = (id: string): readonly string[] => {
  const { data, choice } = barsOf(id);
  return NARROW.map((width) => barsModel(data, { ...choice, size: { width, height: 300 } }).direction);
};

describe("the examples of the options of the charts", () => {
  it("have one example for each option", () => {
    expect(OPTION_SAMPLES.map(({ id }) => id)).toEqual(["eight-lines", "axis-titles", "steps", "same-time", "eight-bars", "telemetry", "narrow-columns", "narrow-rows"]);
  });

  it("have no fault", () => {
    for (const sample of OPTION_SAMPLES) expect([sample.id, sample.kind === "line" ? checkLine(sample.data, sample.choice) : checkBars(sample.data)]).toEqual([sample.id, []]);
  });

  it("show eight series in a line chart and in a bar chart", () => {
    const { data, choice } = lineOf("eight-lines");
    expect(lineSet(data, choice).series).toHaveLength(8);
    expect(new Set(barsOf("eight-bars").data.items.map(({ series }) => series)).size).toBe(8);
  });

  it("have the titles of the axes as the heads of the table", () => {
    const { data, choice } = lineOf("axis-titles");
    expect(lineTable(lineSet(data, choice), choice.format).head).toEqual(["Hour of the day (UTC)", "Air temperature (°C)"]);
    const bars = barsOf("eight-bars");
    expect(barsTable(bars.data, bars.choice.format, undefined, bars.choice).head.slice(0, 2)).toEqual(["Season", "Energy (GWh): Wind"]);
  });

  it("have one line with steps and one straight line", () => {
    const { data, choice } = lineOf("steps");
    expect(lineSet(data, choice).series.map(({ name, stepped }) => [name, stepped === true])).toEqual([["Limit", true], ["Load", false]]);
  });

  it("have two values at each time at which the tank gets water", () => {
    const { data, choice } = lineOf("same-time");
    const { times } = lineSet(data, choice);
    expect(times.length - new Set(times).size).toBe(3);
    expect(lineTable(lineSet(data, choice)).rows).toHaveLength(data.points.length);
  });

  it("keep the columns of a narrow chart that fit, and have flat rows only for columns that do not fit", () => {
    expect(directionsOf("narrow-columns")).toEqual(["up", "up"]);
    expect(directionsOf("narrow-rows")).toEqual(["flat", "flat"]);
    expect(readFileSync(new URL("catalog.css", import.meta.url), "utf8")).toContain(`max-width: ${String(NARROW_WIDTH)}px;`);
  });

  it("are on a page that the check of the site opens at 390 and at 1280 pixels, and the home page has a link to it", () => {
    expect(page).toContain('id="options-examples"');
    expect(page).toContain("Sample data. Each value of the charts is made up.");
    expect(home).toContain('href="./charts/"');
    expect(site["site-check-pages"]?.split(",")).toContain("/charts/");
    expect(site["site-check-widths"]?.split(",")).toEqual(expect.arrayContaining(["390", "1280"]));
  });
});

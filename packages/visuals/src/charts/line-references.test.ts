import { readFileSync } from "node:fs";
import type { Rect } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { mountLine, type LineProps } from "./line-mount.ts";
import { LINE_SERIES_LIMIT, checkLine, lineModel, lineNames, lineOmissions, lineReadout, lineSet, lineTable, lineText, type LineData, type LinePoint } from "./line-model.ts";

const DAY = 86_400_000;
const START = Date.UTC(2026, 11, 1);
const SIZE = { width: 480, height: 320 };

/** A chart with two series of the data, a target line and a limit line. */
const TARGET_AND_LIMIT: LineData = {
  points: [0, 1, 2, 3].flatMap((day): LinePoint[] => [
    { series: "Open", time: START + day * DAY, value: 10 + day * 2 },
    { series: "Done", time: START + day * DAY, value: day * 3 },
  ]),
};
const TARGET_AND_LIMIT_PROPS: LineProps = {
  label: "Open and done items",
  references: [
    { name: "Target", value: 12 },
    { name: "Limit", value: 20, alert: true },
  ],
};

/** This function mounts a line chart in a new page, and gives the function that finds a part. */
function mounted(props: LineProps, rows: LineData = TARGET_AND_LIMIT) {
  const host = fakeHost();
  const mount = mountLine(host as unknown as HTMLElement, { props, rows });
  return { host, mount, one: (name: string): FakeElement => host.all(name)[0]! };
}

/** This function gives the declarations of the rules of the style sheet of the charts that have a selector, as one text for each rule. */
function cssRule(selector: string): string {
  const sheet = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...sheet.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, head]) => head!.split(",").some((part) => part.trim() === selector));
  return rules.map(([, , body]) => body).join("\n");
}

/** This function tells if a `y` is in a plot, with the error of a binary number. */
const within = (plot: Rect, y: number): boolean => y >= plot.y - 1e-6 && y <= plot.y + plot.h + 1e-6;

describe("two series with a target line and a limit line", () => {
  it("draws the four lines, and the two reference lines are dashed", () => {
    const { one } = mounted(TARGET_AND_LIMIT_PROPS);
    const picture = one("visuals-line-picture");
    expect(one("visuals-line").getAttribute("data-state")).toBe("ready");
    // The two lines of the data.
    expect(picture.all("visuals-line-line").map((line) => line.getAttribute("data-series"))).toEqual(["1", "2"]);
    // The two reference lines, each with a path and its name at its end.
    const references = picture.all("visuals-line-reference");
    expect(references).toHaveLength(2);
    expect(references.every((line) => /^M[\d.]+ [\d.]+H[\d.]+$/.test(line.getAttribute("d") ?? ""))).toBe(true);
    expect(references.map((line) => line.getAttribute("data-alert"))).toEqual([null, ""]);
    expect(picture.all("visuals-line-reference-name").map((name) => name.textContent)).toEqual(["Target", "Limit"]);
    // The style sheet draws each reference line dashed, and the lines of the data are not dashed.
    expect(cssRule(".visuals-line-reference")).toMatch(/stroke-dasharray:\s*\d/);
    expect(cssRule(".visuals-line-line")).not.toMatch(/stroke-dasharray/);
    // The legend has the four lines.
    expect(one("visuals-chart-legend").all("visuals-chart-entry").map((entry) => entry.textContent)).toEqual(["Open", "Done", "Target", "Limit"]);
  });

  it("puts each reference line in the plot, also a line above each value", () => {
    const model = lineModel(TARGET_AND_LIMIT, { size: SIZE, references: TARGET_AND_LIMIT_PROPS.references });
    expect(model.lines).toHaveLength(2);
    expect(model.references.map((line) => [line.name, line.value, line.alert])).toEqual([
      ["Target", 12, false],
      ["Limit", 20, true],
    ]);
    // The highest value of the data is 16, so the axis grows to the limit.
    expect(model.y.max).toBeGreaterThanOrEqual(20);
    for (const line of model.references) expect(within(model.plot, line.y)).toBe(true);
    // A higher value is higher in the picture.
    expect(model.references[1]!.y).toBeLessThan(model.references[0]!.y);
  });

  it("has the reference lines in the table and in the text for a screen reader", () => {
    const set = lineSet(TARGET_AND_LIMIT, TARGET_AND_LIMIT_PROPS);
    expect(lineNames(set).references).toEqual(["Target", "Limit"]);
    const table = lineTable(set);
    expect(table.head).toEqual(["Time", "Open", "Done", "Target", "Limit"]);
    expect(table.rows.every((row) => row[3] === "12" && row[4] === "20")).toBe(true);
    expect(lineText(set, lineReadout(set, 0)!)).toBe("Dec 1, 2026. Open: 10. Done: 0. Target: 12. Limit: 20.");
  });
});

describe("reference lines are not series", () => {
  it("do not count toward LINE_SERIES_LIMIT", () => {
    const full: LineData = { points: Array.from({ length: LINE_SERIES_LIMIT }, (_, at) => String(at)).flatMap((series, at) => [{ series, time: START, value: at }, { series, time: START + DAY, value: at + 1 }]) };
    const choice = { references: [{ name: "Target", value: 2 }, { name: "Limit", value: 5 }] };
    expect(checkLine(full, choice)).toEqual([]);
    const model = lineModel(full, { size: SIZE, ...choice });
    expect(model.lines).toHaveLength(LINE_SERIES_LIMIT);
    expect(model.references).toHaveLength(2);
  });

  it("are not drawn with an empty name or with no finite value, and lineOmissions tells each one", () => {
    const references = [{ name: "Target", value: 12 }, { name: " ", value: 3 }, { name: "Limit", value: Number.NaN }];
    const set = lineSet(TARGET_AND_LIMIT, { references });
    expect(set.references.map((line) => line.name)).toEqual(["Target"]);
    expect(lineOmissions(set, { references }).map((omission) => omission.part)).toEqual(["references[1]", "references[2]"]);
  });
});

describe("a dashed series", () => {
  it("has a dashed line in the picture and in the legend", () => {
    const model = lineModel(TARGET_AND_LIMIT, { size: SIZE, dashed: ["Open"] });
    expect(model.lines.map((line) => line.dashed)).toEqual([true, false]);
    const { one } = mounted({ dashed: ["Open"] });
    expect(one("visuals-line-picture").all("visuals-line-line").map((line) => line.getAttribute("data-dash"))).toEqual(["", null]);
    expect(one("visuals-chart-legend").all("visuals-line-line").map((line) => line.getAttribute("data-dash"))).toEqual(["", null]);
    expect(cssRule(".visuals-line-line[data-dash]")).toMatch(/stroke-dasharray/);
  });

  it("is a part that the chart does not draw when the data has no such series", () => {
    const set = lineSet(TARGET_AND_LIMIT);
    expect(lineOmissions(set, { dashed: ["Plan"] })).toEqual([{ part: "dashed[0]", message: "dashed[0] names a series that the data does not have: Plan" }]);
  });
});

describe("the limits of the axes", () => {
  it("start and end the axis of the time at the limits", () => {
    const min = START - DAY, max = START + 10 * DAY;
    const model = lineModel(TARGET_AND_LIMIT, { size: SIZE, times: { min, max } });
    expect([model.x.min, model.x.max]).toEqual([min, max]);
    // The first point is one day after the start of the axis.
    expect(model.lines[0]!.places[0]!.x).toBeGreaterThan(model.plot.x);
    expect(lineOmissions(lineSet(TARGET_AND_LIMIT), { times: { min, max } })).toEqual([]);
  });

  it("end the axis of the values at the limit, with no tick above it", () => {
    const model = lineModel(TARGET_AND_LIMIT, { size: SIZE, values: { max: 25 } });
    expect(model.y.max).toBe(25);
    expect(model.y.ticks.every((tick) => tick <= 25)).toBe(true);
    expect(model.yTicks.length).toBeGreaterThan(1);
  });

  it("do not cut a value: a limit inside the data is not used, and lineOmissions tells it", () => {
    const set = lineSet(TARGET_AND_LIMIT);
    const options = { times: { min: START + DAY }, values: { max: 12 } };
    const model = lineModel(TARGET_AND_LIMIT, { size: SIZE, ...options });
    expect(model.x.min).toBe(START);
    expect(model.y.max).toBeGreaterThanOrEqual(16);
    expect(lineOmissions(set, options).map((omission) => omission.part)).toEqual(["times.min", "values.max"]);
  });

  it("do not cut a reference line", () => {
    const options = { references: [{ name: "Limit", value: 30 }], values: { max: 20 } };
    const model = lineModel(TARGET_AND_LIMIT, { size: SIZE, ...options });
    expect(model.y.max).toBeGreaterThanOrEqual(30);
    expect(lineOmissions(lineSet(TARGET_AND_LIMIT, options), options).map((omission) => omission.part)).toEqual(["values.max"]);
  });

  it("put each point and each reference line in the plot, for any data, lines and limits", () => {
    const value = fc.double({ min: -1e6, max: 1e6, noNaN: true });
    const anyCase = fc.record({
      points: fc.array(fc.record({ day: fc.integer({ min: 0, max: 30 }), value, series: fc.constantFrom("A", "B") }), { minLength: 1, maxLength: 20 }),
      references: fc.array(fc.record({ name: fc.constantFrom("Target", "Limit"), value }), { maxLength: 3 }),
      min: fc.option(value, { nil: undefined }),
      max: fc.option(value, { nil: undefined }),
      from: fc.option(fc.integer({ min: -10, max: 40 }), { nil: undefined }),
      to: fc.option(fc.integer({ min: -10, max: 40 }), { nil: undefined }),
    });
    fc.assert(
      fc.property(anyCase, ({ points, references, min, max, from, to }) => {
        // One point for each day of a series.
        const unique = new Map(points.map((point) => [`${point.series} ${String(point.day)}`, { series: point.series, time: START + point.day * DAY, value: point.value }]));
        const data: LineData = { points: [...unique.values()] };
        const options = { size: SIZE, references, values: { min, max }, times: { min: from === undefined ? undefined : START + from * DAY, max: to === undefined ? undefined : START + to * DAY } };
        const model = lineModel(data, options);
        for (const line of model.lines) {
          for (const place of line.places) {
            expect(within(model.plot, place.y)).toBe(true);
            expect(place.x).toBeGreaterThanOrEqual(model.plot.x - 1e-6);
            expect(place.x).toBeLessThanOrEqual(model.plot.x + model.plot.w + 1e-6);
          }
        }
        expect(model.references).toHaveLength(references.length);
        for (const line of model.references) expect(within(model.plot, line.y)).toBe(true);
        // A limit is used, or lineOmissions tells it.
        const told = new Set(lineOmissions(lineSet(data, options), options).map((omission) => omission.part));
        if (min !== undefined && !told.has("values.min")) expect(model.y.min).toBe(min);
        if (max !== undefined && !told.has("values.max")) expect(model.y.max).toBe(max);
      }),
      { seed: seedOf("charts/line-references"), numRuns: 300 },
    );
  });
});

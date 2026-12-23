import { readFileSync } from "node:fs";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { areaUnder, highestFirst, lowestFirst, nearestLine, noLine, seriesNames, timeMarks } from "./line-layers.ts";
import { LINE_SERIES_LIMIT, checkLine, lineOmissions, lineSet, type LineData, type LinePoint } from "./line-model.ts";
import { createLine, type LineOptions } from "./line-view.ts";

const HOUR = 3_600_000;
const START = Date.UTC(2026, 11, 1);

/** This function gives one series with a value at each hour. */
const series = (name: string, ...values: number[]): LinePoint[] => values.map((value, at) => ({ series: name, time: START + at * HOUR, value }));

const DATA: LineData = { points: [...series("Low", 1, 2, 1), ...series("High", 9, 8, 9), ...series("Middle", 5, 5, 4)] };

/** This function draws a line chart in a new page. */
function drawn(options: Omit<Partial<LineOptions>, "data"> = {}, data: LineData = DATA) {
  const host = fakeHost();
  const chart = createLine(host as unknown as HTMLElement, { label: "Load", ...options, data });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  const all = (name: string): readonly FakeElement[] => host.all(name);
  const point = (clientX: number, clientY: number): void => {
    one("visuals-line-plot").dispatchEvent(Object.assign(new Event("pointermove"), { clientX, clientY, pointerType: "mouse" }));
  };
  const readout = (): (string | null)[] => one("visuals-line-readout").all("visuals-line-item").map((item) => item.textContent);
  return { host, chart, one, all, point, readout };
}

const attributes = (parts: readonly FakeElement[], name: string): (string | null)[] => parts.map((part) => part.getAttribute(name));

/** This function gives the numbers of a path. */
const numbersOf = (path: string | null): number[] => (path ?? "").match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];

describe("timeMarks", () => {
  const marks = [{ name: "1.4.0", time: START + HOUR * 0.9 }, { name: "Fault", time: START + HOUR * 2 }];

  it("draws a vertical line with a name at each time of the axis", () => {
    const { all, one } = drawn({ layers: [timeMarks([...marks, { name: "Later", time: START + HOUR * 30 }])] });
    const lines = all("visuals-line-mark");
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => /^M[\d.]+ [\d.]+V[\d.]+$/.test(line.getAttribute("d") ?? ""))).toBe(true);
    expect(all("visuals-line-name").map((name) => name.textContent)).toEqual(["1.4.0", "Fault"]);
    // The last mark is at the right side of the plot, so its name goes to the left.
    expect(attributes(all("visuals-line-name"), "text-anchor")).toEqual(["start", "end"]);
    // The marks are above the lines of the data.
    const order = one("visuals-line-picture").children.map((part) => (part as FakeElement).getAttribute("class"));
    expect(order.indexOf("visuals-line-mark")).toBeGreaterThan(order.lastIndexOf("visuals-line-line"));
  });

  it("tells each mark at the nearest time of the data, to a person and to a screen reader", () => {
    const { chart, one, readout } = drawn({ layers: [timeMarks(marks, { label: "Release" })] });
    chart.setTime(START + HOUR);
    expect(readout()).toEqual(["Low 2", "High 8", "Middle 5", "Release 1.4.0 (Dec 1, 2026, 00:54 UTC)"]);
    expect(one("visuals-line-range").getAttribute("aria-valuetext")).toMatch(/Middle: 5\. Release: 1\.4\.0 \(Dec 1, 2026, 00:54 UTC\)\.$/);
    chart.setTime(START);
    expect(readout()).toEqual(["Low 1", "High 9", "Middle 5"]);
  });

  it("draws the line of each mark, and leaves out a name that touches the name before it", () => {
    fc.assert(
      fc.property(fc.array(fc.record({ name: fc.string({ minLength: 1, maxLength: 12, unit: fc.constantFrom("a", "b", "c") }), part: fc.double({ min: 0, max: 1, noNaN: true }) }), { maxLength: 12 }), (list) => {
        const { all } = drawn({ layers: [timeMarks(list.map(({ name, part }) => ({ name, time: START + part * 2 * HOUR })))] });
        expect(all("visuals-line-mark")).toHaveLength(list.length);
        const spans = all("visuals-line-name").map((text) => {
          const x = Number(text.getAttribute("x")), width = (text.textContent ?? "").length * 6.6;
          return text.getAttribute("text-anchor") === "end" ? [x - width, x] : [x, x + width];
        });
        for (const [at, span] of spans.entries()) if (at > 0) expect(span[0]!).toBeGreaterThanOrEqual(spans[at - 1]![1]! - 0.01);
      }),
      { seed: seedOf("line-layers/time-marks"), numRuns: 60 },
    );
  });

  it("logs a mark with no name or with no time of a date, and draws the other marks", () => {
    const layer = timeMarks([{ name: " ", time: START }, { name: "Bad", time: Number.NaN }, marks[1]!]);
    expect(layer.omissions?.(lineSet(DATA))).toEqual([
      { part: "marks[0]", message: "marks[0] has an empty name" },
      { part: "marks[1]", message: "marks[1].time is not a time of a date: NaN" },
    ]);
    const logged: unknown[] = [];
    const { all } = drawn({ layers: [layer], logger: { warn: (...record: unknown[]) => logged.push(record) } as never });
    expect(all("visuals-line-mark")).toHaveLength(1);
    expect(JSON.stringify(logged)).toContain("marks[0] has an empty name");
  });
});

describe("areaUnder", () => {
  it("fills the space from each line to the value 0, below the lines", () => {
    // A value below 0 puts the line of the value 0 in the plot.
    const { all, one } = drawn({ layers: [areaUnder()] }, { points: [...DATA.points, ...series("Low", -4).map((point) => ({ ...point, time: START - HOUR }))] });
    const areas = all("visuals-line-area");
    expect(attributes(areas, "data-series")).toEqual(["1", "2", "3"]);
    // Each area ends on the line of the value 0.
    const foot = numbersOf(one("visuals-chart-zero").getAttribute("d"))[1];
    for (const area of areas) expect(numbersOf(area.getAttribute("d")).slice(-1)).toEqual([foot]);
    const order = one("visuals-line-picture").children.map((part) => (part as FakeElement).getAttribute("class"));
    expect(order.lastIndexOf("visuals-line-area")).toBeLessThan(order.indexOf("visuals-line-line"));
  });

  it("goes to the low side of the plot when each value is above 0", () => {
    const { all, one } = drawn({ zero: true, layers: [areaUnder(["Low"])] });
    const low = Math.max(...one("visuals-line-picture").all("visuals-chart-grid").flatMap((grid) => [...(grid.getAttribute("d") ?? "").matchAll(/M[\d.]+ ([\d.]+)H/g)].map((line) => Number(line[1]))));
    expect(numbersOf(all("visuals-line-area")[0]!.getAttribute("d")).slice(-1)).toEqual([low]);
  });

  it("fills the named series only, and logs a name that the data does not have", () => {
    const layer = areaUnder(["High", "Gone"]);
    expect(attributes(drawn({ layers: [layer] }).all("visuals-line-area"), "data-series")).toEqual(["2"]);
    expect(layer.omissions?.(lineSet(DATA))).toEqual([{ part: "areas[1]", message: "areas[1] names a series that the data does not have: Gone" }]);
  });

  it("gives no area to a muted series or to a series with one point", () => {
    const data = { points: [...DATA.points, ...series("One", 3)] };
    expect(attributes(drawn({ muted: ["Low", "Middle"], layers: [areaUnder()] }, data).all("visuals-line-area"), "data-series")).toEqual(["1"]);
  });
});

describe("muted series", () => {
  const many: LineData = { points: Array.from({ length: 12 }, (_, at) => series(`Host ${String(at)}`, at, at + 1)).flat() };
  const quiet = Array.from({ length: 11 }, (_, at) => `Host ${String(at)}`);

  it("lets a chart have more lines than colors", () => {
    expect(checkLine(many).map((fault) => fault.code)).toEqual(["series"]);
    expect(checkLine(many, { muted: quiet })).toEqual([]);
    const { all, one } = drawn({ muted: quiet }, many);
    expect(one("visuals-line").getAttribute("data-state")).toBe("ready");
    // The line with a color is the last line, so it is above the muted lines.
    expect(attributes(one("visuals-line-picture").all("visuals-line-line"), "data-series")).toEqual([...quiet.map(() => "muted"), "1"]);
    expect(all("visuals-chart-legend")[0]!.all("visuals-chart-entry")).toHaveLength(12);
  });

  it("still has a fault for more lines with a color than colors", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 0, max: 12 }), (count, muted) => {
        const data = { points: Array.from({ length: count }, (_, at) => series(`S${String(at)}`, at)).flat() };
        const names = Array.from({ length: Math.min(muted, count) }, (_, at) => `S${String(at)}`);
        expect(checkLine(data, { muted: names }).length > 0).toBe(count - names.length > LINE_SERIES_LIMIT);
      }),
      { seed: seedOf("line-layers/muted"), numRuns: 60 },
    );
  });

  it("logs a muted name that the data does not have", () => {
    const options = { muted: ["Gone"] };
    expect(lineOmissions(lineSet(DATA, options), options).map((omission) => omission.message)).toEqual([expect.stringContaining("Gone")]);
  });
});

describe("seriesNames", () => {
  it("puts the name of each line at its end, and names at one height do not touch", () => {
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 10, noNaN: true }), { minLength: 1, maxLength: 10 }), (ends) => {
        const names = ends.map((_, at) => `Host ${String(at)}`);
        const { all } = drawn({ muted: names, layers: [seriesNames()] }, { points: ends.flatMap((end, at) => series(names[at]!, 0, end)) });
        const texts = all("visuals-line-name");
        expect(texts.map((text) => text.textContent).sort()).toEqual([...names].sort());
        const ys = texts.map((text) => Number(text.getAttribute("y")));
        for (const [at, y] of ys.entries()) if (at > 0) expect(y - ys[at - 1]!).toBeGreaterThanOrEqual(12.9);
      }),
      { seed: seedOf("line-layers/names"), numRuns: 60 },
    );
  });

  it("names the given series only", () => {
    const layer = seriesNames(["High", "Gone"]);
    expect(drawn({ layers: [layer] }).all("visuals-line-name").map((name) => name.textContent)).toEqual(["High"]);
    expect(layer.omissions?.(lineSet(DATA)).map((omission) => omission.part)).toEqual(["names[1]"]);
  });
});

describe("the lines of the readout", () => {
  it("shows the line that is nearest to the pointer, also at the same time", () => {
    const { one, point, readout } = drawn({ shown: nearestLine });
    const [, top, , bottom] = numbersOf(one("visuals-line-line").getAttribute("d"));
    point(0, 0);
    expect(readout()).toEqual(["High 9"]);
    expect(attributes(one("visuals-line-cross").all("visuals-line-dot"), "data-series")).toEqual(["2"]);
    point(0, Math.max(top!, bottom!));
    expect(readout()).toEqual(["Low 1"]);
  });

  it("shows each line for a time from the page or from a key", () => {
    const { chart, readout } = drawn({ shown: nearestLine });
    chart.setTime(START);
    expect(readout()).toEqual(["Low 1", "High 9", "Middle 5"]);
  });

  it("gives the sequence of the values", () => {
    const high = drawn({ shown: highestFirst }), low = drawn({ shown: lowestFirst });
    high.chart.setTime(START);
    low.chart.setTime(START);
    expect(high.readout()).toEqual(["High 9", "Middle 5", "Low 1"]);
    expect(low.readout()).toEqual(["Low 1", "Middle 5", "High 9"]);
  });

  it("can be empty, and a screen reader still has each line", () => {
    const { chart, one } = drawn({ shown: noLine });
    chart.setTime(START);
    expect(one("visuals-line-readout").textContent).toBe("");
    expect(one("visuals-line-range").getAttribute("aria-valuetext")).toBe("Dec 1, 2026, 00:00 UTC. Low: 1. High: 9. Middle: 5.");
  });
});

describe("the tone of a reference line", () => {
  it("gives each level its color, in the picture and in the legend", () => {
    const tones = ["good", "warning", "serious", "critical"] as const;
    const { all, one } = drawn({ references: tones.map((tone, at) => ({ name: tone, value: at + 1, tone })) });
    expect(attributes(one("visuals-line-picture").all("visuals-line-reference"), "data-tone")).toEqual([...tones]);
    expect(attributes(all("visuals-chart-legend")[0]!.all("visuals-line-reference"), "data-tone")).toEqual([...tones]);
    const sheet = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8");
    for (const tone of tones) for (const chart of ["line", "bars"]) expect(sheet).toMatch(new RegExp(`\\.visuals-${chart}-reference\\[data-tone="${tone}"\\][^{]*\\{\\s*stroke: var\\(--_${tone}\\)`));
  });
});

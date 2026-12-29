import { readFileSync } from "node:fs";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { timeMarks } from "./line-layers.ts";
import { checkLine, lineAt, lineModel, lineReadout, lineSet, lineTable, lineText, lineTimeAt, type LineData, type LinePoint } from "./line-model.ts";
import { createLine, type LineOptions } from "./line-view.ts";
import { createSelection } from "./selection.ts";

const HOUR = 3_600_000;
const START = Date.UTC(2026, 11, 1);
const at = (hour: number, value: number, series?: string): LinePoint => ({ time: START + hour * HOUR, value, ...(series !== undefined && { series }) });

/** The minutes of the runs of a check. Two runs start at 01:00, and the series "Plan" has one point at each time. */
const RUNS: LineData = { points: [at(0, 4, "Run"), at(1, 9, "Run"), at(1, 2, "Run"), at(2, 6, "Run"), at(0, 5, "Plan"), at(1, 5, "Plan"), at(2, 5, "Plan")] };
const SIZE = { width: 480, height: 320 };

/** This function draws a line chart in a new page, and gives the parts that a person sees and uses. */
function drawn(data: LineData = RUNS, options: Omit<Partial<LineOptions>, "data"> = {}) {
  const host = fakeHost(480);
  const told: (number | undefined)[] = [];
  const chart = createLine(host as unknown as HTMLElement, { label: "Runs", onTime: (time) => void told.push(time), ...options, data });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  const plot = one("visuals-line-plot"), range = one("visuals-line-range") as FakeElement & { value: string; max: string };
  return {
    chart, told, one, range,
    all: (name: string): readonly FakeElement[] => host.all(name),
    point: (clientX: number, clientY: number): void => void plot.dispatchEvent(Object.assign(new Event("pointermove"), { clientX, clientY, pointerType: "mouse" })),
    click: (clientX: number, clientY: number): void => void plot.dispatchEvent(Object.assign(new Event("click", { cancelable: true }), { clientX, clientY })),
    slide: (stop: number): void => {
      range.value = String(stop);
      range.dispatchEvent(new Event("input"));
    },
    readout: (): (string | null)[] => one("visuals-line-readout").all("visuals-line-item").map((item) => item.textContent),
  };
}

/** This function gives the places of the dots that the picture always shows. */
const dotsOf = (parts: readonly FakeElement[]): readonly (readonly string[])[] => parts.map((part) => [...(part.getAttribute("d") ?? "").matchAll(/M([^h]+)h0/g)].map(([, place]) => place!));

/** This function gives the place of a point of a line in the picture of the view. */
const placeIn = (page: ReturnType<typeof drawn>, line: number, index: number): readonly [number, number] => {
  const path = page.one("visuals-line-picture").all("visuals-line-line").filter((part) => part.getAttribute("data-series") === String(line + 1)).at(-1)!.getAttribute("d")!;
  const [, x, y] = [...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)][index]!;
  return [Number(x), Number(y)];
};

describe("two points at one time", () => {
  it("are not a fault, and each of them is a stop of the chart", () => {
    expect(checkLine(RUNS)).toEqual([]);
    expect(lineSet(RUNS).times.map((time) => (time - START) / HOUR)).toEqual([0, 1, 1, 2]);
  });

  it("have a readout and a row of the table each, in the sequence of the data", () => {
    const set = lineSet(RUNS, { difference: ["Run", "Plan"] });
    expect([0, 1, 2, 3].map((index) => lineReadout(set, index)?.values.map((knot) => knot?.value))).toEqual([[4, 5], [9, 5], [2, 5], [6, 5]]);
    expect([0, 1, 2, 3].map((index) => lineReadout(set, index)?.difference)).toEqual([-1, 4, -3, 1]);
    expect(lineText(set, lineReadout(set, 2)!)).toContain("Run: 2. Plan: 5.");
    // The series "Plan" has one point at that time, so its second cell is empty.
    expect(lineTable(set).rows.map((row) => row.slice(1))).toEqual([["4", "5", "-1"], ["9", "5", "+4"], ["2", "", "-3"], ["6", "5", "+1"]]);
  });

  it("have a line that goes to the first point and leaves from the last point", () => {
    const [run] = lineSet(RUNS).series;
    expect(lineAt(run!, START + HOUR / 2)?.value).toBe(6.5);
    expect(lineAt(run!, START + 1.5 * HOUR)?.value).toBe(4);
    expect([0, 1, 2].map((turn) => lineAt(run!, START + HOUR, turn)?.value)).toEqual([9, 2, 2]);
  });

  it("each have a dot in the picture, and a point that is alone at its time has none", () => {
    const page = drawn();
    const [run] = dotsOf(page.all("visuals-line-points"));
    expect(page.all("visuals-line-points")).toHaveLength(1);
    expect(page.one("visuals-line-points").getAttribute("data-series")).toBe("1");
    expect(run).toEqual([placeIn(page, 0, 1), placeIn(page, 0, 2)].map((place) => place.join(" ")));
    expect(new Set(run).size).toBe(2);
    const sheet = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8");
    expect(sheet).toMatch(/\.visuals-line-points \{[^}]*stroke-linecap: round/);
    expect(drawn({ points: RUNS.points.filter((point) => point.value !== 2) }).all("visuals-line-points")).toHaveLength(0);
  });

  it("each come under the pointer at their height", () => {
    const page = drawn();
    const [first, second] = [placeIn(page, 0, 1), placeIn(page, 0, 2)];
    page.point(...first);
    expect(page.readout()).toEqual(["Run 9", "Plan 5"]);
    page.point(...second);
    expect(page.readout()).toEqual(["Run 2", "Plan 5"]);
    expect(page.one("visuals-line-cross").all("visuals-line-dot")[0]!.getAttribute("cy")).toBe(String(second[1]));
    page.point(...first);
    expect(page.readout()).toEqual(["Run 9", "Plan 5"]);
  });

  it("each come under the keys, and a screen reader tells each of them", () => {
    const page = drawn();
    expect(page.range.max).toBe("3");
    const told = [1, 2].map((stop) => {
      page.slide(stop);
      return page.range.getAttribute("aria-valuetext");
    });
    expect(told).toEqual(["Dec 1, 2026, 01:00 UTC. Run: 9. Plan: 5.", "Dec 1, 2026, 01:00 UTC. Run: 2. Plan: 5."]);
  });

  it("keep the chosen point when the page gives its time back, or gives new data", () => {
    const page: ReturnType<typeof drawn> = drawn(RUNS, { onTime: (time) => void page.chart.setTime(time) });
    page.slide(2);
    expect(page.readout()).toEqual(["Run 2", "Plan 5"]);
    page.chart.setData({ points: [at(-1, 3, "Run"), ...RUNS.points] });
    expect([page.range.value, ...page.readout()]).toEqual(["3", "Run 2", "Plan 5"]);
    // The new data has one point at the time, so the choice goes to it.
    page.chart.setData({ points: RUNS.points.filter((point) => point.value !== 2) });
    expect([page.range.value, ...page.readout()]).toEqual(["1", "Run 9", "Plan 5"]);
  });

  it("each have their own records in a selection", () => {
    const model = createSelection();
    const page = drawn(RUNS, { selection: { model, keys: (_, index) => [`row ${String(index)}`] } });
    page.click(...placeIn(page, 0, 2));
    expect([...model.keys()]).toEqual(["row 2"]);
    const picked = page.one("visuals-line-picked").all("visuals-line-dot");
    expect(picked.map((dot) => dot.getAttribute("cy"))).toEqual([String(placeIn(page, 0, 2)[1])]);
  });

  it("each show the time mark at their time", () => {
    const page = drawn(RUNS, { layers: [timeMarks([{ name: "1.4.0", time: START + HOUR }], { label: "Release" })] });
    const marked = [0, 1, 2, 3].filter((stop) => {
      page.slide(stop);
      return page.readout().some((text) => text?.startsWith("Release"));
    });
    expect(marked).toEqual([1, 2]);
  });

  it("hold the last value on a line with steps", () => {
    const set = lineSet({ points: [at(0, 1), at(1, 5), at(1, 3), at(2, 4)] }, { stepped: true });
    expect([0.5, 1.5].map((hour) => lineAt(set.series[0]!, START + hour * HOUR)?.value)).toEqual([1, 3]);
    expect([1, 2].map((stop) => lineReadout(set, stop)?.values[0]?.value)).toEqual([5, 3]);
  });

  it("each show, for each data: the readouts and the table have the values of all the points", () => {
    const row = fc.record({ hour: fc.integer({ min: 0, max: 4 }), value: fc.integer({ min: -20, max: 20 }), series: fc.constantFrom("A", "B") });
    fc.assert(
      fc.property(fc.array(row, { minLength: 1, maxLength: 24 }), (rows) => {
        const data: LineData = { points: rows.map(({ hour, value, series }) => at(hour, value, series)) };
        const set = lineSet(data), model = lineModel(data, { size: SIZE });
        expect(checkLine(data)).toEqual([]);
        expect(lineTable(set).rows).toHaveLength(set.times.length);
        set.series.forEach((series, line) => {
          expect(lineTable(set, { y: String }).rows.flatMap((cells) => (cells[line + 1] === "" ? [] : [Number(cells[line + 1])]))).toEqual(series.knots.map((knot) => knot.value));
          series.knots.forEach((knot, index) => {
            // The pointer at a point chooses a stop with the time and the value of that point, or of a point of the other line at the same place.
            const { x, y } = model.lines[line]!.places[index]!;
            const found = lineReadout(set, lineTimeAt(model, x, y)!)!;
            expect(found.time).toBe(knot.time);
            expect(found.values.map((value) => value?.value)).toContain(knot.value);
          });
        });
      }),
      { seed: seedOf("line/same-time"), numRuns: 200 },
    );
  });

  it("draw with no error for 10,000 points at one time", () => {
    const page = drawn({ points: Array.from({ length: 10_000 }, (_, index) => at(1, index)) });
    expect(page.one("visuals-line").getAttribute("data-state")).toBe("ready");
    expect(page.range.max).toBe("9999");
    page.slide(9_998);
    expect(page.readout()).toEqual(["Value 9998"]);
    expect(lineTable(lineSet(page.chart.data())).rows).toHaveLength(10_000);
  });
});

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { checkLine, lineAt, lineModel, lineOmissions, lineReadout, lineSet, lineTable, type LineData, type LineModelOptions } from "./line-model.ts";
import { mountLine } from "./line-mount.ts";

const SIZE = { width: 480, height: 320 };
/** The price of two plans. A price holds until its next change. */
const PRICES: LineData = {
  points: [
    { series: "Basic", time: 0, value: 10 },
    { series: "Basic", time: 40, value: 20 },
    { series: "Basic", time: 100, value: 15 },
    { series: "Full", time: 0, value: 30 },
    { series: "Full", time: 70, value: 50 },
    { series: "Full", time: 100, value: 50 },
  ],
};

/** This function gives the places that a path goes through. */
const placesOf = (path: string): readonly (readonly [number, number])[] => [...path.matchAll(/[ML]?(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)] as const);
const modelOf = (data: LineData, options: Partial<LineModelOptions>) => lineModel(data, { size: SIZE, ...options });

describe("a line with steps", () => {
  it("holds the value of a point until the next point", () => {
    const [basic, full] = lineSet(PRICES, { stepped: ["Basic"] }).series;
    expect([0, 39, 40, 99, 100].map((time) => lineAt(basic!, time)?.value)).toEqual([10, 10, 20, 20, 15]);
    expect([lineAt(basic!, -1), lineAt(basic!, 101)]).toEqual([undefined, undefined]);
    // A series that is not in the list stays straight between its points.
    expect(lineAt(full!, 35)?.value).toBe(40);
  });

  it("has only horizontal and vertical parts, and it goes through each point", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.record({ time: fc.integer({ min: 0, max: 200 }), value: fc.integer({ min: -50, max: 50 }) }), { selector: (point) => point.time, minLength: 2, maxLength: 30 }), (points) => {
        const [line] = modelOf({ points }, { stepped: true }).lines;
        const places = placesOf(line!.path);
        places.slice(1).forEach(([x, y], at) => {
          expect(x === places[at]![0] || y === places[at]![1]).toBe(true);
        });
        const text = places.map((place) => place.join(" "));
        for (const { x, y } of line!.places) expect(text).toContain(`${String(Math.round(x * 10) / 10)} ${String(Math.round(y * 10) / 10)}`);
      }),
      { numRuns: 100 },
    );
  });

  it("holds the band of a point until the next point", () => {
    const data: LineData = { points: [{ time: 0, value: 5, lo: 4, hi: 6 }, { time: 10, value: 9, lo: 7, hi: 12 }, { time: 20, value: 9 }] };
    const [series] = lineSet(data, { stepped: true }).series;
    expect(lineAt(series!, 5)?.band).toEqual({ from: 4, to: 6 });
    expect(lineAt(series!, 15)?.band).toEqual({ from: 7, to: 12 });
    const model = modelOf(data, { stepped: true });
    // The band goes to the time of the last point, which has no band.
    expect(Math.max(...placesOf(model.lines[0]!.band).map(([x]) => x))).toBeCloseTo(model.times[2]!, 0);
    expect(model.lines[0]!.edges).toHaveLength(2);
  });

  it("gives the steps to the difference curve", () => {
    const difference = ["Full", "Basic"] as const;
    const both = lineSet(PRICES, { difference, stepped: true }).difference!;
    expect(both.points.map(({ time, value }) => [time, value])).toEqual([[0, 20], [40, 20], [40, 10], [70, 10], [70, 30], [100, 30], [100, 35]]);
    // Of a line with steps and a straight line, only the steps make a jump.
    const one = lineSet(PRICES, { difference, stepped: ["Basic"] });
    expect(one.difference!.points.filter(({ time }) => time === 40).map(({ value }) => Math.round(value * 10) / 10)).toEqual([31.4, 21.4]);
    expect(lineReadout(one, 1)?.difference).toBeCloseTo(21.43, 2);
  });

  it("changes no picture and no table of a chart without steps", () => {
    expect(modelOf(PRICES, { stepped: false })).toEqual(modelOf(PRICES, {}));
    expect(modelOf(PRICES, { stepped: [] })).toEqual(modelOf(PRICES, {}));
    expect(lineTable(lineSet(PRICES, { stepped: true })).rows).toEqual(lineTable(lineSet(PRICES)).rows);
  });

  it("tells a name of the list that the data does not have", () => {
    expect(lineOmissions(lineSet(PRICES), { stepped: ["Basic", "Gone"] }).map((omission) => omission.part)).toEqual(["stepped[1]"]);
    expect(lineOmissions(lineSet(PRICES), { stepped: true })).toEqual([]);
  });

  it("is a prop of the mount, and new props with no steps remove it", () => {
    const host = fakeHost();
    const mount = mountLine(host as unknown as HTMLElement, { props: { stepped: ["Basic"] }, rows: PRICES });
    const paths = (): readonly number[] => host.all("visuals-line-picture")[0]!.all("visuals-line-line").map((line) => placesOf(line.getAttribute("d")!).length);
    expect(paths()).toEqual([5, 3]);
    mount.update(PRICES, {});
    expect(paths()).toEqual([3, 3]);
  });
});

describe("a chart with 0 points, 1 point and 10,000 points", () => {
  const eight = (count: number): LineData => ({ points: Array.from({ length: count }, (_, at) => ({ series: `s${String(at % 8)}`, time: Math.floor(at / 8) * 1000, value: Math.sin(at) * 10 })) });

  it.each([0, 1, 10_000])("draws %i points of eight series with steps and with titles", (count) => {
    const data = eight(count);
    const host = fakeHost();
    expect(checkLine(data)).toEqual([]);
    mountLine(host as unknown as HTMLElement, { props: { stepped: true, titles: { x: "Time (UTC)", y: "Load (jobs)" } }, rows: data });
    const one = (name: string): FakeElement => host.all(name)[0]!;
    expect(one("visuals-line").getAttribute("data-state")).toBe(count === 0 ? "empty" : "ready");
    const lines = host.all("visuals-line-picture")[0]!.all("visuals-line-line");
    expect(lines).toHaveLength(Math.min(count, 8));
    for (const line of lines) expect(line.getAttribute("d")).not.toMatch(/NaN|Infinity|undefined/);
    expect(new Set(lines.map((line) => line.getAttribute("data-series"))).size).toBe(Math.min(count, 8));
    expect(lineTable(lineSet(data)).rows).toHaveLength(Math.ceil(count / 8));
  });

  it("gives a fault for nine series with a color, and none for eight", () => {
    const names = Array.from({ length: 9 }, (_, at) => ({ series: `s${String(at)}`, time: 0, value: at }));
    expect(checkLine({ points: names }).map((fault) => fault.code)).toEqual(["series"]);
    expect(checkLine({ points: names }, { muted: ["s8"] })).toEqual([]);
  });
});

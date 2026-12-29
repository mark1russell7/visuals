import type { Point, Rect } from "@mark1russell7/layout-contract";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  LINE_FAULT_CODES,
  LINE_SERIES_LIMIT,
  LINE_WORDS,
  checkLine,
  lineAt,
  lineFormat,
  lineModel,
  lineNames,
  linePicture,
  lineReadout,
  lineSet,
  lineTable,
  lineText,
  lineTimeAt,
  type LineData,
  type LineFaultCode,
  type LineModel,
  type LinePair,
  type LinePoint,
} from "./line-model.ts";

const DAY = 86_400_000;
const START = Date.UTC(2026, 11, 1);
const SIZE = { width: 480, height: 320 };

/** A plan with a band and an actual line, in a mixed sequence. The actual line starts one day later and has no point on the last day. */
const DATA: LineData = {
  points: [
    { series: "Plan", time: START + 2 * DAY, value: 30, lo: 20, hi: 45 },
    { series: "Actual", time: START + DAY, value: 20 },
    { series: "Plan", time: START, value: 10, lo: 10, hi: 10 },
    { series: "Plan", time: START + DAY, value: 20, lo: 15, hi: 25 },
    { series: "Actual", time: START + 2 * DAY, value: 24 },
    { series: "Plan", time: START + 3 * DAY, value: 40, lo: 25, hi: 60 },
  ],
};
const PAIR: LinePair = ["Plan", "Actual"];

/** This function gives the codes of the faults of data, with the part of each fault. */
const faultsOf = (points: readonly LinePoint[], difference?: LinePair): readonly (readonly [LineFaultCode, string])[] => checkLine({ points }, { difference }).map((fault) => [fault.code, fault.part] as const);

/** The space, in CSS pixels, that an error of a binary number can use. */
const NEAR = 1e-6;

/** This function tells if a place is in a box. */
const inside = (box: Rect, place: Point): boolean => place.x >= box.x - NEAR && place.x <= box.x + box.w + NEAR && place.y >= box.y - NEAR && place.y <= box.y + box.h + NEAR;

/** This function gives each number of a path. */
const numbersOf = (path: string): readonly number[] => (path.match(/-?[\d.]+(?:e[+-]?\d+)?/g) ?? []).map(Number);

/** The kinds of the values of a test: small numbers, numbers with decimals, and the small changes of a large number, as a counter of bytes has. */
const VALUES: readonly fc.Arbitrary<number>[] = [
  fc.integer({ min: -1000, max: 1000 }),
  fc.double({ min: -1e9, max: 1e9, noNaN: true }),
  fc.integer({ min: 0, max: 50 }).map((more) => 1_234_567_890_123 + more),
];

/** Data with no fault: one to eight series of one kind of value. Each point of a series has its own time, and some points have a band. */
const anyData: fc.Arbitrary<LineData> = fc
  .constantFrom(...VALUES)
  .chain((value) =>
    fc.record({
      start: fc.integer({ min: -4e12, max: 4e12 }),
      unit: fc.constantFrom(1, 250, 1000, 60_000, 3_600_000, DAY, 31 * DAY, 900 * DAY),
      series: fc.array(
        fc.uniqueArray(fc.record({ at: fc.integer({ min: 0, max: 60 }), value, band: fc.option(fc.record({ low: fc.double({ min: 0, max: 500, noNaN: true }), high: fc.double({ min: 0, max: 500, noNaN: true }) })) }), {
          selector: (point) => point.at,
          minLength: 1,
          maxLength: 20,
        }),
        { minLength: 1, maxLength: LINE_SERIES_LIMIT },
      ),
    }),
  )
  .map(({ start, unit, series }) => ({
    points: series.flatMap((points, index) =>
      points.map(
        ({ at, value, band }): LinePoint => ({
          series: `s${String(index)}`,
          time: start + at * unit,
          value,
          ...(band === null ? {} : { lo: value - band.low, hi: value + band.high }),
        }),
      ),
    ),
  }));

const anySize = fc.record({ width: fc.integer({ min: 0, max: 1600 }), height: fc.integer({ min: 0, max: 900 }) });
const anyRule = fc.record({ zero: fc.boolean(), whole: fc.boolean(), floor: fc.constantFrom(undefined, 0) });

/** This function gives the difference of the first two series, or no difference for data with one series. */
const pairOf = (data: LineData): LinePair | undefined => (data.points.some((point) => point.series === "s1") ? ["s0", "s1"] : undefined);

describe("the model of each line chart", () => {
  it("has each point, each end of a band and each tick in its plot box", () => {
    fc.assert(
      fc.property(anyData, anySize, anyRule, (data, size, rule) => {
        const model = lineModel(data, { size, difference: pairOf(data), ...rule });
        for (const line of model.lines) {
          for (const place of line.places) expect(inside(model.plot, place)).toBe(true);
          for (const edge of line.edges) expect(inside(model.plot, { x: edge.x, y: edge.top }) && inside(model.plot, { x: edge.x, y: edge.bottom })).toBe(true);
        }
        for (const tick of model.yTicks) expect(inside(model.plot, { x: model.plot.x, y: tick.at })).toBe(true);
        for (const tick of model.xTicks) expect(inside(model.plot, { x: tick.at, y: model.plot.y })).toBe(true);
        for (const place of model.difference?.places ?? []) expect(inside(model.difference!.plot, place)).toBe(true);
        for (const tick of model.difference?.yTicks ?? []) expect(inside(model.difference!.plot, { x: model.plot.x, y: tick.at })).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it("has only finite numbers in its paths", () => {
    fc.assert(
      fc.property(anyData, anySize, (data, size) => {
        const model = lineModel(data, { size, difference: pairOf(data) });
        const paths = [...model.lines.flatMap((line) => [line.path, line.band]), model.difference?.path ?? ""];
        for (const path of paths) expect(path).not.toMatch(/NaN|Infinity|undefined/);
      }),
    );
  });

  it("has each line in its band, at its points and between its points", () => {
    fc.assert(
      fc.property(anyData, fc.double({ min: 0, max: 1, noNaN: true }), (data, part) => {
        const set = lineSet(data);
        const model = lineModel(data, { size: SIZE });
        set.series.forEach((series, index) => {
          const mark = model.lines[index]!;
          const placeAt = new Map(mark.places.map((place) => [place.x, place.y]));
          expect(mark.edges).toHaveLength(series.knots.filter((knot) => knot.band !== undefined).length);
          for (const edge of mark.edges) {
            const y = placeAt.get(edge.x)!;
            expect(edge.top <= y + NEAR && y <= edge.bottom + NEAR).toBe(true);
          }
          series.knots.slice(1).forEach((knot, at) => {
            const before = series.knots[at]!;
            const point = lineAt(series, before.time + part * (knot.time - before.time));
            if (point?.band === undefined) return;
            const error = Math.max(1, Math.abs(point.value)) * 1e-12;
            expect(point.band.from <= point.value + error && point.value <= point.band.to + error).toBe(true);
          });
        });
      }),
      { numRuns: 300 },
    );
  });

  it("has a difference curve that is zero where the two series are equal, and only there", () => {
    const anyPairs = fc.uniqueArray(fc.record({ at: fc.integer({ min: 0, max: 99 }), a: fc.integer({ min: -50, max: 50 }), b: fc.integer({ min: -50, max: 50 }), same: fc.boolean() }), {
      selector: (point) => point.at,
      minLength: 1,
      maxLength: 25,
    });
    fc.assert(
      fc.property(anyPairs, (rows) => {
        const points = rows.flatMap(({ at, a, b, same }): LinePoint[] => [
          { series: "Plan", time: START + at * DAY, value: a / 4 },
          { series: "Actual", time: START + at * DAY, value: same ? a / 4 : b / 4 },
        ]);
        const set = lineSet({ points }, { difference: PAIR });
        const below = lineModel({ points }, { size: SIZE, difference: PAIR }).difference!;
        const sorted = [...rows].sort((one, two) => one.at - two.at);
        expect(below.places).toHaveLength(rows.length);
        sorted.forEach(({ a, b, same }, index) => {
          const equal = same || a === b;
          const value = set.difference!.points[index]!.value;
          expect(value === 0).toBe(equal);
          expect(below.places[index]!.y === below.zero).toBe(equal);
          // A first series that is larger than the second series gives a point above the line of the value 0.
          if (!equal) expect(below.places[index]!.y < below.zero).toBe(a > b);
        });
      }),
      { numRuns: 300 },
    );
  });

  it("does not change with the sequence of the points of one series", () => {
    fc.assert(
      fc.property(anyData, (data) => {
        const bySeries = [...new Set(data.points.map((point) => point.series))];
        const turned: LineData = { points: bySeries.flatMap((name) => data.points.filter((point) => point.series === name).reverse()) };
        expect(lineModel(turned, { size: SIZE })).toEqual(lineModel(data, { size: SIZE }));
      }),
    );
  });

  it("gives the nearest time for each place of a pointer", () => {
    fc.assert(
      fc.property(anyData, fc.integer({ min: -100, max: 700 }), (data, x) => {
        const model = lineModel(data, { size: SIZE });
        const index = lineTimeAt(model, x)!;
        for (const at of model.times) expect(Math.abs(model.times[index]! - x)).toBeLessThanOrEqual(Math.abs(at - x));
      }),
    );
  });
});

describe("lineModel", () => {
  const model: LineModel = lineModel(DATA, { size: SIZE, difference: PAIR });

  it("puts the plot of the difference below the plot of the lines, on the same axis of the time", () => {
    const below = model.difference!;
    expect(below.plot.y).toBeGreaterThan(model.plot.y + model.plot.h);
    expect([below.plot.x, below.plot.w]).toEqual([model.plot.x, model.plot.w]);
    expect(below.plot.y + below.plot.h).toBe(SIZE.height - 26);
    // The curve starts where the second line starts, and it ends where the second line ends.
    expect(below.places.map((place) => place.x)).toEqual(model.lines[1]!.places.map((place) => place.x));
    expect(below.yTicks.map((tick) => tick.text)).toContain("0");
    expect(below.yTicks.at(-1)?.text).toMatch(/^\+/);
  });

  it("gives one plot to a chart with no difference, or with two series that have no time together", () => {
    expect(lineModel(DATA, { size: SIZE }).difference).toBeUndefined();
    const apart: LineData = { points: [{ series: "Plan", time: 0, value: 1 }, { series: "Actual", time: 10, value: 1 }] };
    const alone = lineModel(apart, { size: SIZE, difference: PAIR });
    expect(alone.difference).toBeUndefined();
    expect(alone.plot.h).toBe(SIZE.height - 8 - 26);
  });

  it("makes one part of a band for each run of points with a band", () => {
    const points: LinePoint[] = [0, 1, 2, 3, 4].map((at) => ({ time: START + at * DAY, value: 5, ...(at === 2 ? {} : { lo: 4, hi: 6 }) }));
    const line = lineModel({ points }, { size: SIZE }).lines[0]!;
    expect(line.band.match(/Z/g)).toHaveLength(2);
    expect(line.edges).toHaveLength(4);
    // A run of one point at the end of the plot is a box with a width, and the box stays in the plot.
    const last = lineModel({ points: points.slice(1) }, { size: SIZE });
    const xs = numbersOf(last.lines[0]!.band.split("Z")[0]!).filter((_, at) => at % 2 === 0);
    expect(new Set(xs)).toEqual(new Set([last.plot.x, last.plot.x + 3]));
  });

  it("gives no mark and no tick to data with no point", () => {
    const none = lineModel({ points: [] }, { size: SIZE, difference: PAIR });
    expect([none.lines, none.xTicks, none.yTicks, none.times, none.difference, none.zero]).toEqual([[], [], [], [], undefined, undefined]);
    expect(lineTimeAt(none, 5)).toBeUndefined();
  });

  it("puts one point in the middle of the plot", () => {
    const { lines, plot, xTicks } = lineModel({ points: [{ time: START, value: 3 }] }, { size: SIZE });
    expect(lines[0]!.places).toEqual([{ x: plot.x + plot.w / 2, y: plot.y + plot.h / 2 }]);
    expect(lines[0]!.path).toMatch(/h0$/);
    expect(xTicks.map((tick) => tick.text)).toEqual(["Dec 1"]);
  });

  it("uses the rules and the texts of the page", () => {
    const chart = lineModel(DATA, { size: SIZE, zero: true, floor: 0, format: { x: (time) => `d${String((time - START) / DAY)}`, y: (value) => `${String(value)} h` } });
    expect(chart.y.min).toBe(0);
    expect(chart.yTicks[0]?.text).toBe("0 h");
    expect(chart.xTicks[0]?.text).toBe("d0");
    expect(lineModel({ points: [{ time: 0, value: -1 }, { time: 1, value: 1 }] }, { size: SIZE }).zero).toBeDefined();
  });
});

describe("checkLine", () => {
  it("gives no fault for correct data, for data with no point and for a row with null", () => {
    expect(checkLine(DATA, { difference: PAIR })).toEqual([]);
    expect(checkLine({ points: [] }, { difference: PAIR })).toEqual([]);
    expect(checkLine({ points: [{ time: 0, value: 1, series: null, lo: null, hi: null }] })).toEqual([]);
  });

  it("gives no fault for each data that the properties use", () => {
    fc.assert(
      fc.property(anyData, (data) => {
        expect(checkLine(data, { difference: pairOf(data) })).toEqual([]);
      }),
    );
  });

  it("gives each code of a fault", () => {
    const at = (more: Partial<LinePoint>): LinePoint => ({ time: 0, value: 1, ...more });
    expect(faultsOf([at({ value: Number.NaN })])).toEqual([["number", "points[0].value"]]);
    expect(faultsOf([at({ lo: 0, hi: Infinity })])).toEqual([["number", "points[0].hi"]]);
    expect(faultsOf([at({ time: 9e15 }), at({ time: Number.NaN })])).toEqual([["time", "points[0].time"], ["time", "points[1].time"]]);
    expect(faultsOf([at({}), at({})])).toEqual([["time", "points[1].time"]]);
    expect(faultsOf([at({ lo: 0 })])).toEqual([["band", "points[0]"]]);
    expect(faultsOf([at({ lo: 2, hi: 3 }), at({ time: 1, lo: 3, hi: 0 })])).toEqual([["band", "points[0]"], ["band", "points[1]"]]);
    expect(faultsOf([at({ series: " " })])).toEqual([["series", "points[0].series"]]);
    expect(faultsOf(Array.from({ length: LINE_SERIES_LIMIT + 1 }, (_, index) => at({ series: String(index) })))).toEqual([["series", "points"]]);
    expect(faultsOf([at({ series: "a" })], ["a", "b"])).toEqual([["difference", "difference"]]);
    expect(faultsOf([at({ series: "a" })], ["a", "a"])).toEqual([["difference", "difference"]]);
    expect(LINE_FAULT_CODES).toEqual(["number", "time", "band", "series", "difference"]);
  });
});

describe("the texts of a line chart", () => {
  const set = lineSet(DATA, { difference: PAIR });

  it("reads each line, its band and the difference at a time", () => {
    const readout = lineReadout(set, 2)!;
    expect(readout.values.map((knot) => knot?.value)).toEqual([30, 24]);
    expect(readout.difference).toBe(6);
    expect(lineText(set, readout)).toBe("Dec 3, 2026. Plan: 30. Plan range: 20 to 45. Actual: 24. Plan minus Actual: +6.");
    // The second line has no value before its first point.
    expect(lineText(set, lineReadout(set, 0)!)).toBe("Dec 1, 2026. Plan: 10. Plan range: 10 to 10.");
    expect(lineReadout(set, 4)).toBeUndefined();
  });

  it("reads the line between its points, at the time of a different series", () => {
    const mixed = lineSet({ points: [{ series: "a", time: 0, value: 0, lo: -1, hi: 2 }, { series: "a", time: 10, value: 10, lo: 5, hi: 20 }, { series: "b", time: 5, value: 1 }] });
    expect(lineReadout(mixed, 1)!.values[0]).toEqual({ time: 5, value: 5, band: { from: 2, to: 11 } });
  });

  it("gives a table with the points of the data only", () => {
    expect(lineTable(set)).toEqual({
      head: ["Time", "Plan", "Plan range", "Actual", "Plan minus Actual"],
      rows: [
        ["Dec 1, 2026", "10", "10 to 10", "", ""],
        ["Dec 2, 2026", "20", "15 to 25", "20", "0"],
        ["Dec 3, 2026", "30", "20 to 45", "24", "+6"],
        ["Dec 4, 2026", "40", "25 to 60", "", ""],
      ],
    });
    const many = lineSet({ points: ["a", "b", "c", "d"].map((series) => ({ series, time: 0, value: 1 })) });
    expect(lineTable(many).head).toHaveLength(5);
  });

  it("uses the words and the texts of the page", () => {
    const words = { ...LINE_WORDS, value: "Wert", band: (name: string) => `${name} (Band)` };
    const one = lineSet({ points: [{ time: 0, value: 1, lo: 0, hi: 2 }] });
    expect(lineNames(one, words)).toEqual({ series: ["Wert"], bands: ["Wert (Band)"], difference: undefined, references: [] });
    const text = lineFormat(set, { x: String, y: (value) => `${String(value)} h` });
    expect([text.x(5), text.y(2), text.difference(2), text.difference(-2), text.difference(0)]).toEqual(["5", "2 h", "+2 h", "-2 h", "0 h"]);
  });
});

describe("the shape time-series of splay", () => {
  it("gives the data of a line chart after its check, with the ends of the bands", () => {
    const rows = { points: [{ time: "2026-12-01", value: 2, series: "Plan", lo: 1, hi: 3 }, { time: START + DAY, value: 4, series: "Plan" }] };
    const checked = checkShape(shapeById("time-series")!, rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the rows.");
    const data = checked.value as unknown as LineData;
    expect(data.points[0]).toEqual({ time: START, value: 2, series: "Plan", lo: 1, hi: 3 });
    expect(checkLine(data)).toEqual([]);
  });
});

describe("a fixed sequence of the series", () => {
  const point = (series: string, at: number) => ({ series, time: START + at * DAY, value: at });
  const series = ["Plan", "Actual", "Forecast"];

  it("keeps the place of each series when a filter removes the points of a different series", () => {
    const set = lineSet({ points: [point("Forecast", 0), point("Actual", 1)] }, { series });
    expect(set.series.map(({ name, knots }) => [name, knots.length])).toEqual([["Plan", 0], ["Actual", 1], ["Forecast", 1]]);
    const picture = linePicture(set, { width: 400, height: 200 });
    expect(picture.lines).toHaveLength(3);
    expect(picture.lines[0]!.path).toBe("");
  });

  it("puts a series that the list does not have after the list, and gives a fault for more series than colors", () => {
    expect(lineSet({ points: [point("New", 0)] }, { series: ["Plan"] }).series.map(({ name }) => name)).toEqual(["Plan", "New"]);
    const full = [...series, ...Array.from({ length: LINE_SERIES_LIMIT - series.length }, (_, at) => String(at))];
    expect(checkLine({ points: [point("Plan", 0)] }, { series: full })).toEqual([]);
    expect(checkLine({ points: [point("New", 0)] }, { series: full }).map((fault) => fault.code)).toEqual(["series"]);
  });

  it("has no difference curve, and no fault, when one series of the difference has no points", () => {
    const choice = { series, difference: ["Plan", "Actual"] } as const;
    const data = { points: [point("Actual", 0), point("Actual", 1)] };
    expect(checkLine(data, choice)).toEqual([]);
    const set = lineSet(data, choice);
    expect(linePicture(set, { width: 400, height: 200 }).lines).toHaveLength(3);
    expect(set.difference?.points ?? []).toEqual([]);
  });
});

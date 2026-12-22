import type { Point } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  FAN_FAULT_CODES,
  FAN_INSET,
  FAN_LINE_LIMIT,
  FAN_WORDS,
  checkFan,
  fanBands,
  fanFormat,
  fanLinePicture,
  fanMiddle,
  fanNames,
  fanPicture,
  fanPlace,
  fanReadout,
  fanStepAt,
  fanTable,
  fanText,
  lineValue,
  type Fan,
  type FanFaultCode,
  type FanPicture,
  type FanWords,
} from "./fan-model.ts";

/** A fan of five levels at three steps, with one line that ends before the last step. */
const FAN: Fan = {
  levels: [0.1, 0.25, 0.5, 0.75, 0.9],
  steps: [
    { x: 0, values: [2, 3, 4, 5, 6] },
    { x: 10, values: [1, 3, 5, 7, 9] },
    { x: 20, values: [0, 2, 6, 9, 12] },
  ],
  lines: [
    {
      name: "Real path",
      points: [
        { x: 0, y: 4 },
        { x: 10, y: 6 },
      ],
    },
  ],
};

/** A fan with no step. */
const EMPTY: Fan = { levels: [0.5], steps: [] };

const SIZE = { width: 400, height: 240 };

/** This function gives the codes of the faults of a fan, with the part of each fault. */
const faultsOf = (fan: Fan): readonly (readonly [FanFaultCode, string])[] => checkFan(fan).map((fault) => [fault.code, fault.part] as const);

/** A fan with no fault: an odd count of levels, steps in increasing order, and values that do not decrease. */
const anyFan: fc.Arbitrary<Fan> = fc
  .record({
    levels: fc.constantFrom([0.5], [0.1, 0.5, 0.9], [0.1, 0.25, 0.5, 0.75, 0.9], [0.05, 0.2, 0.4, 0.5, 0.6, 0.8, 0.95]),
    start: fc.integer({ min: -500, max: 500 }),
    base: fc.integer({ min: -2000, max: 2000 }),
    steps: fc.array(fc.record({ gap: fc.integer({ min: 1, max: 60 }), grow: fc.array(fc.integer({ min: 0, max: 400 }), { minLength: 7, maxLength: 7 }) }), { minLength: 1, maxLength: 24 }),
  })
  .map(({ levels, start, base, steps }) => {
    let x = start;
    return {
      levels,
      steps: steps.map((step) => {
        x += step.gap;
        let value = base;
        // Each value is the value before it plus an amount that is not negative. The amounts have two decimals or fewer.
        return { x: x / 4, values: levels.map((_, level) => (value += step.grow[level] ?? 0) / 100) };
      }),
    };
  });

describe("checkFan", () => {
  it("gives no fault for a fan with the correct values", () => {
    expect(checkFan(FAN)).toEqual([]);
    expect(checkFan({ levels: [0, 0.5, 1], steps: [{ x: -3, values: [-1, -1, -1] }] })).toEqual([]);
  });

  it("gives no fault for a fan with no step", () => {
    expect(checkFan(EMPTY)).toEqual([]);
    expect(checkFan({ levels: [0.1, 0.5, 0.9], steps: [], lines: [] })).toEqual([]);
  });

  it("tells a count of levels that is not odd", () => {
    expect(faultsOf({ levels: [0.1, 0.9], steps: [] })).toEqual([["levels", "levels"]]);
    expect(faultsOf({ levels: [], steps: [] })).toEqual([["levels", "levels"]]);
  });

  it("tells a level that is not from 0 to 1", () => {
    expect(faultsOf({ levels: [-0.1, 0.5, 1.2], steps: [] })).toEqual([
      ["levels", "levels[0]"],
      ["levels", "levels[2]"],
    ]);
  });

  it("tells a level that is not more than the level before it", () => {
    expect(faultsOf({ levels: [0.5, 0.5, 0.4], steps: [] })).toEqual([
      ["levels", "levels[1]"],
      ["levels", "levels[2]"],
    ]);
  });

  it("tells a step that does not have one value for each level", () => {
    const faults = checkFan({ levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [1, 2] }] });
    expect(faults).toEqual([{ code: "values", part: "steps[0].values", message: "steps[0] has 2 values, and the fan has 3 levels" }]);
  });

  it("tells a value that is less than the value before it", () => {
    const faults = checkFan({ levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [3, 2, 5] }] });
    expect(faults).toEqual([{ code: "values", part: "steps[0].values[1]", message: "steps[0].values[1] is less than the value before it: 2 after 3" }]);
  });

  it("tells each number that is not finite, and gives no second fault for it", () => {
    expect(
      faultsOf({
        levels: [Number.NaN, 0.5, 0.9],
        steps: [
          { x: Number.NaN, values: [1, Infinity, 3] },
          { x: 1, values: [1, 2, 3] },
        ],
        lines: [
          {
            name: "A",
            points: [
              { x: -Infinity, y: 1 },
              { x: 0, y: Number.NaN },
            ],
          },
        ],
      }),
    ).toEqual([
      ["number", "levels[0]"],
      ["number", "steps[0].x"],
      ["number", "steps[0].values[1]"],
      ["number", "lines[0].points[0].x"],
      ["number", "lines[0].points[1].y"],
    ]);
  });

  it("tells a step that is not after the step before it", () => {
    expect(
      faultsOf({
        levels: [0.5],
        steps: [
          { x: 0, values: [1] },
          { x: 0, values: [1] },
          { x: -1, values: [1] },
        ],
      }),
    ).toEqual([
      ["order", "steps[1].x"],
      ["order", "steps[2].x"],
    ]);
  });

  it("tells a point of a line that is not after the point before it", () => {
    const points = [
      { x: 2, y: 1 },
      { x: 2, y: 3 },
    ];
    expect(faultsOf({ levels: [0.5], steps: [], lines: [{ name: "A", points }] })).toEqual([["order", "lines[0].points[1].x"]]);
  });

  it("tells a line with no name, and a line with the name of a line before it", () => {
    const line = { points: [] };
    expect(faultsOf({ levels: [0.5], steps: [], lines: [{ ...line, name: " " }] })).toEqual([["name", "lines[0].name"]]);
    expect(
      faultsOf({
        levels: [0.5],
        steps: [],
        lines: [
          { ...line, name: "A" },
          { ...line, name: "A" },
        ],
      }),
    ).toEqual([["name", "lines[1].name"]]);
  });

  it("tells a fan with too many lines", () => {
    const lines = Array.from({ length: FAN_LINE_LIMIT + 1 }, (_, at) => ({ name: `Line ${String(at)}`, points: [] }));
    expect(checkFan({ levels: [0.5], steps: [], lines })).toEqual([{ code: "lines", part: "lines", message: "the fan has 3 lines, and a fan has 2 lines or fewer" }]);
    expect(checkFan({ levels: [0.5], steps: [], lines: lines.slice(0, FAN_LINE_LIMIT) })).toEqual([]);
  });

  it("uses only the codes of the list", () => {
    const bad: Fan = {
      levels: [0.9, 0.1],
      steps: [
        { x: 1, values: [2, 1, Number.NaN] },
        { x: 0, values: [] },
      ],
      lines: [
        { name: "", points: [] },
        { name: "B", points: [] },
        { name: "B", points: [] },
      ],
    };
    const codes = new Set(checkFan(bad).map((fault) => fault.code));
    expect([...codes].sort()).toEqual([...FAN_FAULT_CODES].sort());
  });

  it("gives no fault for each fan of the generator of these tests", () => {
    fc.assert(
      fc.property(anyFan, (fan) => {
        expect(checkFan(fan)).toEqual([]);
      }),
    );
  });
});

describe("fanMiddle and fanBands", () => {
  it("give the middle level, and the pairs of levels around it from the narrowest", () => {
    expect(fanMiddle(FAN)).toBe(2);
    expect(fanBands(FAN)).toEqual([
      { low: 1, high: 3 },
      { low: 0, high: 4 },
    ]);
  });

  it("give no band for a fan with one level", () => {
    expect(fanMiddle(EMPTY)).toBe(0);
    expect(fanBands(EMPTY)).toEqual([]);
  });
});

describe("lineValue", () => {
  const points = [
    { x: 0, y: 4 },
    { x: 10, y: 6 },
    { x: 12, y: 0 },
  ];

  it("gives the value at a point, and the value on the straight line between two points", () => {
    expect(lineValue(points, 0)).toBe(4);
    expect(lineValue(points, 5)).toBe(5);
    expect(lineValue(points, 10)).toBe(6);
    expect(lineValue(points, 11)).toBe(3);
    expect(lineValue(points, 12)).toBe(0);
  });

  it("gives no value before the first point and after the last point", () => {
    expect(lineValue(points, -0.5)).toBeUndefined();
    expect(lineValue(points, 12.5)).toBeUndefined();
    expect(lineValue([], 0)).toBeUndefined();
    expect(lineValue(points, Number.NaN)).toBeUndefined();
  });

  it("gives a value between the values of the two points around the place", () => {
    const anyLine = fc.array(fc.record({ gap: fc.integer({ min: 1, max: 50 }), y: fc.integer({ min: -1000, max: 1000 }) }), { minLength: 2, maxLength: 12 }).map((steps) => {
      let x = 0;
      return steps.map((step) => ({ x: (x += step.gap), y: step.y }));
    });
    fc.assert(
      fc.property(anyLine, fc.double({ min: 0, max: 1, noNaN: true }), fc.nat(), (line, part, pick) => {
        const at = pick % (line.length - 1);
        const from = line[at] ?? { x: 0, y: 0 };
        const to = line[at + 1] ?? { x: 0, y: 0 };
        const value = lineValue(line, from.x + (to.x - from.x) * part);
        expect(value).toBeGreaterThanOrEqual(Math.min(from.y, to.y) - 1e-9);
        expect(value).toBeLessThanOrEqual(Math.max(from.y, to.y) + 1e-9);
      }),
    );
  });
});

describe("fanNames", () => {
  it("names the median, each band from the narrowest, and each line", () => {
    expect(fanNames(FAN)).toEqual({ middle: "Median", bands: ["p25 to p75", "p10 to p90"], lines: ["Real path"] });
  });

  it("names a middle level that is not 0.5 by its level", () => {
    expect(fanNames({ levels: [0.05, 0.4, 0.875], steps: [] })).toEqual({ middle: "p40", bands: ["p5 to p87.5"], lines: [] });
  });

  it("uses the words of the page", () => {
    const words: FanWords = { ...FAN_WORDS, median: "Mediane", level: (level) => `${String(Math.round(level * 100))} %`, span: (from, to) => `${from} bis ${to}` };
    expect(fanNames(FAN, words)).toEqual({ middle: "Mediane", bands: ["25 % bis 75 %", "10 % bis 90 %"], lines: ["Real path"] });
  });

  it("names each band with the function of the page", () => {
    const words: FanWords = { ...FAN_WORDS, band: (low, high) => `${String(Math.round((high - low) * 100))}% of the runs` };
    expect(fanNames(FAN, words)).toEqual({ middle: "Median", bands: ["50% of the runs", "80% of the runs"], lines: ["Real path"] });
  });

  it("keeps the usual name of a band that the page does not name", () => {
    const words: FanWords = { ...FAN_WORDS, band: (low) => (low === 0.25 ? "Half of the runs" : undefined) };
    expect(fanNames(FAN, words).bands).toEqual(["Half of the runs", "p10 to p90"]);
  });

  it("gives an empty name for a fan with no level", () => {
    expect(fanNames({ levels: [], steps: [] })).toEqual({ middle: "", bands: [], lines: [] });
  });
});

describe("fanReadout", () => {
  it("gives the values at a step", () => {
    expect(fanReadout(FAN, 1)).toEqual({
      index: 1,
      x: 10,
      middle: 5,
      bands: [
        { from: 3, to: 7 },
        { from: 1, to: 9 },
      ],
      lines: [6],
    });
  });

  it("gives no value for a line that does not reach the step", () => {
    expect(fanReadout(FAN, 2)?.lines).toEqual([undefined]);
  });

  it("gives nothing for an index with no step", () => {
    expect(fanReadout(FAN, 3)).toBeUndefined();
    expect(fanReadout(FAN, -1)).toBeUndefined();
    expect(fanReadout(FAN, 0.5)).toBeUndefined();
    expect(fanReadout(EMPTY, 0)).toBeUndefined();
  });

  it("gives a value that is not a number for a step with too few values", () => {
    const readout = fanReadout({ levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [1] }] }, 0);
    expect(readout?.middle).toBeNaN();
    expect(readout?.bands[0]?.to).toBeNaN();
  });
});

describe("fanFormat", () => {
  it("gives texts with the decimals that a number needs", () => {
    const text = fanFormat(FAN);
    expect(text.x(10)).toBe("10");
    expect(text.x(2.5)).toBe("2.5");
    expect(text.y(12)).toBe("12");
    expect(text.y(1 / 3)).toBe("0.33");
  });

  it("uses the functions of the page", () => {
    const text = fanFormat(FAN, { x: (x) => `+${String(x)} min` });
    expect(text.x(10)).toBe("+10 min");
    expect(text.y(2.5)).toBe("2.5");
    const both = fanFormat(FAN, { x: () => "x", y: () => "y" });
    expect([both.x(1), both.y(1)]).toEqual(["x", "y"]);
    expect(fanFormat(FAN, { y: (y) => `${String(y)} jobs` }).y(3)).toBe("3 jobs");
  });

  it("gives texts for a fan with no step", () => {
    const text = fanFormat(EMPTY);
    expect(text.x(1)).toBe("1");
    expect(text.y(0.5)).toBe("0.5");
  });
});

describe("fanPicture", () => {
  const picture = fanPicture(FAN, SIZE);

  it("gives the plot in the space that the texts of the axes leave", () => {
    expect(picture.size).toEqual(SIZE);
    expect(picture.plot).toEqual({ x: FAN_INSET.left, y: FAN_INSET.top, w: 348, h: 206 });
    expect(fanPicture(FAN, SIZE, { inset: { left: 60 } }).plot).toEqual({ x: 60, y: 8, w: 328, h: 206 });
  });

  it("gives an axis of the steps with the range of the steps, and an axis of the values that grows to a tick", () => {
    expect(picture.x).toEqual({ min: 0, max: 20, step: 5, ticks: [0, 5, 10, 15, 20] });
    expect(picture.y).toEqual({ min: 0, max: 15, step: 5, ticks: [0, 5, 10, 15] });
  });

  it("gives the place and the text of each tick", () => {
    expect(picture.xTicks).toEqual([
      { value: 0, at: 40, text: "0", align: "start" },
      { value: 5, at: 127, text: "5", align: "middle" },
      { value: 10, at: 214, text: "10", align: "middle" },
      { value: 15, at: 301, text: "15", align: "middle" },
      { value: 20, at: 388, text: "20", align: "end" },
    ]);
    expect(picture.yTicks.map((tick) => [tick.value, Math.round(tick.at * 10) / 10, tick.text, tick.align])).toEqual([
      [0, 214, "0", "end"],
      [5, 145.3, "5", "end"],
      [10, 76.7, "10", "end"],
      [15, 8, "15", "end"],
    ]);
  });

  it("gives the place of each step", () => {
    expect(picture.steps).toEqual([40, 214, 388]);
  });

  it("gives the path of the middle line and of each line", () => {
    expect(picture.middle).toBe("M40 159.1L214 145.3L388 131.6");
    expect(picture.lines).toEqual(["M40 159.1L214 131.6"]);
  });

  it("gives the closed path of each band, from the narrowest: the upper border, then the lower border back", () => {
    expect(picture.bands).toEqual(["M40 145.3L214 117.9L388 90.4L388 186.5L214 172.8L40 172.8Z", "M40 131.6L214 90.4L388 49.2L388 214L214 200.3L40 186.5Z"]);
  });

  it("uses the texts of the page for the ticks", () => {
    const own = fanPicture(FAN, SIZE, { format: { x: (x) => `+${String(x)}`, y: (y) => `${String(y)} jobs` } });
    expect(own.xTicks.map((tick) => tick.text)).toEqual(["+0", "+5", "+10", "+15", "+20"]);
    expect(own.yTicks.map((tick) => tick.text)).toEqual(["0 jobs", "5 jobs", "10 jobs", "15 jobs"]);
  });

  it("has fewer ticks in a small picture", () => {
    const small = fanPicture(FAN, { width: 220, height: 120 });
    expect(small.x.ticks).toEqual([0, 10, 20]);
    expect(small.y.ticks).toEqual([0, 10, 20]);
    const large = fanPicture(FAN, { width: 1200, height: 600 });
    expect(large.x.ticks).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
    expect(large.y.ticks).toEqual([0, 2, 4, 6, 8, 10, 12]);
  });

  it("has the value 0 on the axis of the values only when the page asks for it", () => {
    const high: Fan = { levels: [0.5], steps: [{ x: 0, values: [52] }, { x: 1, values: [58] }] };
    expect(fanPicture(high, SIZE).y.ticks).toEqual([52, 54, 56, 58]);
    expect(fanPicture(high, SIZE, { zero: true }).y.ticks).toEqual([0, 20, 40, 60]);
    const low: Fan = { levels: [0.5], steps: [{ x: 0, values: [-52] }, { x: 1, values: [-58] }] };
    expect(fanPicture(low, SIZE, { zero: true }).y.ticks).toEqual([-60, -40, -20, 0]);
  });

  it("follows the rules of the quantity on the axis of the values", () => {
    // A queue with no job at each step. A count is not below zero, and a count is a whole number.
    const none: Fan = { levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [0, 0, 0] }, { x: 1, values: [0, 0, 0] }] };
    expect(fanPicture(none, SIZE).y.ticks).toEqual([-1, -0.5, 0, 0.5, 1]);
    expect(fanPicture(none, SIZE, { floor: 0 }).y.ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    const count = fanPicture(none, SIZE, { floor: 0, whole: true });
    expect(count.yTicks.map((tick) => tick.text)).toEqual(["0", "1"]);
    // The line of a count of zero is at the bottom of the plot.
    expect(count.middle).toBe("M40 214L388 214");
    expect(count.zero).toBeUndefined();
    const few: Fan = { levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [0, 1, 2] }, { x: 1, values: [0, 1, 2] }] };
    expect(fanPicture(few, SIZE).y.ticks).toEqual([0, 0.5, 1, 1.5, 2]);
    expect(fanPicture(few, SIZE, { whole: true }).y.ticks).toEqual([0, 1, 2]);
  });

  it("gives the place of the value 0 when the values are on the two sides of it", () => {
    const signed: Fan = { levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [-5, 0, 5] }, { x: 1, values: [-10, -2, 10] }] };
    expect(fanPicture(signed, SIZE).zero).toBe(111);
    expect(picture.zero).toBeUndefined();
    expect(fanPicture(FAN, SIZE, { zero: true }).zero).toBeUndefined();
  });

  it("shows a fan with one step in the middle of the plot", () => {
    const one = fanPicture({ levels: [0.1, 0.5, 0.9], steps: [{ x: 5, values: [1, 2, 3] }] }, SIZE);
    expect(one.x.ticks).toEqual([5]);
    expect(one.steps).toEqual([214]);
    expect(one.xTicks).toEqual([{ value: 5, at: 214, text: "5", align: "middle" }]);
    // A line of one point is a dot, and a band of one step is a vertical line.
    expect(one.middle).toBe("M214 111h0");
    expect(one.bands).toEqual(["M214 8L214 214Z"]);
  });

  it("gives no path and no tick for a fan with no step", () => {
    const none = fanPicture(EMPTY, SIZE);
    expect(none).toMatchObject({ xTicks: [], yTicks: [], bands: [], middle: "", lines: [], steps: [], zero: undefined });
    expect(fanPicture({ levels: [0.1, 0.5, 0.9], steps: [] }, SIZE).bands).toEqual([]);
  });

  it("gives the picture of a fan that has only a line", () => {
    const only = fanPicture({ levels: [0.5], steps: [], lines: [{ name: "A", points: [{ x: 0, y: 0 }, { x: 4, y: 8 }] }] }, SIZE);
    expect(only.lines).toEqual(["M40 214L388 8"]);
    expect(only.middle).toBe("");
    expect(only.xTicks.length).toBeGreaterThan(1);
  });

  it("gives a plot with no area for a picture that is too small", () => {
    const tiny = fanPicture(FAN, { width: 30, height: 20 });
    expect(tiny.plot).toEqual({ x: 40, y: 8, w: 0, h: 0 });
    expect(tiny.steps).toEqual([40, 40, 40]);
  });

  it("keeps each part in the plot, with one closed path for each band", () => {
    fc.assert(
      fc.property(anyFan, fc.integer({ min: 120, max: 1600 }), fc.integer({ min: 80, max: 900 }), fc.boolean(), (fan, width, height, zero) => {
        const drawn = fanPicture(fan, { width, height }, { zero });
        const { plot } = drawn;
        expect(drawn.bands).toHaveLength((fan.levels.length - 1) / 2);
        for (const band of drawn.bands) expect(band).toMatch(/^M[-\d. ]+(L[-\d. ]+)+Z$/);
        expect(drawn.middle).toMatch(fan.steps.length === 1 ? /^M[-\d. ]+h0$/ : /^M[-\d. ]+(L[-\d. ]+)+$/);
        expect(drawn.steps).toHaveLength(fan.steps.length);
        drawn.steps.forEach((at, index) => {
          expect(at).toBeGreaterThanOrEqual(plot.x - 1e-6);
          expect(at).toBeLessThanOrEqual(plot.x + plot.w + 1e-6);
          if (index > 0) expect(at).toBeGreaterThan(drawn.steps[index - 1] ?? Number.NaN);
        });
        for (const tick of [...drawn.xTicks.map((item) => item.at - plot.x), ...drawn.yTicks.map((item) => item.at - plot.y)]) {
          expect(tick).toBeGreaterThanOrEqual(-1e-6);
        }
        for (const tick of drawn.xTicks) expect(tick.at).toBeLessThanOrEqual(plot.x + plot.w + 1e-6);
        for (const tick of drawn.yTicks) expect(tick.at).toBeLessThanOrEqual(plot.y + plot.h + 1e-6);
        // Each value of each step is on the axis of the values.
        for (const step of fan.steps) {
          for (const value of step.values) {
            const place = fanPlace(drawn, { x: step.x, y: value });
            expect(place.y).toBeGreaterThanOrEqual(plot.y - 1e-6);
            expect(place.y).toBeLessThanOrEqual(plot.y + plot.h + 1e-6);
          }
        }
        if (zero) expect(drawn.y.min <= 0 && drawn.y.max >= 0).toBe(true);
      }),
    );
  });
});

describe("fanLinePicture", () => {
  const options = { zero: true };
  const before = fanPicture(FAN, SIZE, options);
  /** This function gives the fan of these tests with new points for its line. */
  const withLine = (points: readonly Point[]): Fan => ({ ...FAN, lines: [{ name: "Real path", points }] });
  /** This function tells that two pictures have the same two axes. */
  const sameAxes = (one: FanPicture, two: FanPicture): boolean => [one.x.min, one.x.max, one.x.step, one.y.min, one.y.max, one.y.step].join() === [two.x.min, two.x.max, two.x.step, two.y.min, two.y.max, two.y.step].join();

  it("gives the picture of the fan with the new line", () => {
    const next = withLine([{ x: 0, y: 4 }, { x: 10, y: 6 }, { x: 20, y: 11 }]);
    const after = fanLinePicture(before, next, options);
    expect(after).toEqual(fanPicture(next, SIZE, options));
    expect(after?.lines).toEqual(["M40 159.1L214 131.6L388 62.9"]);
  });

  it("makes only the paths of the lines again", () => {
    const after = fanLinePicture(before, withLine([{ x: 0, y: 4 }]), options);
    expect(after?.lines).toEqual(["M40 159.1h0"]);
    // The other parts are the same values, not copies. A view keeps the elements that it drew for them.
    expect(after?.bands).toBe(before.bands);
    expect(after?.middle).toBe(before.middle);
    expect(after?.xTicks).toBe(before.xTicks);
    expect(after?.yTicks).toBe(before.yTicks);
    expect(after?.steps).toBe(before.steps);
  });

  it("gives the picture of a fan whose line has no point, and of a fan with no line", () => {
    expect(fanLinePicture(before, withLine([]), options)?.lines).toEqual([""]);
    expect(fanLinePicture(before, { ...FAN, lines: [] }, options)?.lines).toEqual([]);
  });

  it("gives nothing when a point is out of the range of an axis", () => {
    expect(fanLinePicture(before, withLine([{ x: 0, y: 4 }, { x: 10, y: 40 }]), options)).toBeUndefined();
    expect(fanLinePicture(before, withLine([{ x: 0, y: 4 }, { x: 10, y: -3 }]), options)).toBeUndefined();
    expect(fanLinePicture(before, withLine([{ x: 0, y: 4 }, { x: 30, y: 6 }]), options)).toBeUndefined();
  });

  it("gives nothing when an axis gets smaller after a point goes away", () => {
    const wide = withLine([{ x: 0, y: 4 }, { x: 10, y: 40 }]);
    expect(fanLinePicture(fanPicture(wide, SIZE, options), FAN, options)).toBeUndefined();
  });

  it("gives nothing for different options of the axis of the values", () => {
    const high: Fan = { levels: [0.5], steps: [{ x: 0, values: [52] }, { x: 1, values: [58] }] };
    expect(fanLinePicture(fanPicture(high, SIZE), high)).toEqual(fanPicture(high, SIZE));
    expect(fanLinePicture(fanPicture(high, SIZE), high, { zero: true })).toBeUndefined();
  });

  it("gives nothing for a fan with no number", () => {
    expect(fanLinePicture(fanPicture(EMPTY, SIZE), EMPTY)).toBeUndefined();
    expect(fanLinePicture(fanPicture(EMPTY, SIZE), { ...EMPTY, lines: [{ name: "A", points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }] })).toBeUndefined();
  });

  it("gives the picture that fanPicture gives, or nothing when an axis changes", () => {
    /** The points of a line as parts of the range of a fan. Some points are out of the range. */
    const anyParts = fc.array(fc.record({ gap: fc.integer({ min: 1, max: 12 }), y: fc.integer({ min: -5, max: 105 }) }), { maxLength: 8 });
    const rule = fc.record({ zero: fc.boolean(), whole: fc.boolean(), floor: fc.option(fc.integer({ min: -25, max: 20 }), { nil: undefined }) });
    fc.assert(
      fc.property(anyFan, anyParts, anyParts, fc.integer({ min: 120, max: 1600 }), fc.integer({ min: 80, max: 900 }), rule, (fan, first, second, width, height, rules) => {
        const xs = fan.steps.map((step) => step.x);
        const ys = fan.steps.flatMap((step) => step.values);
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        const line = (parts: readonly { readonly gap: number; readonly y: number }[]): Fan => {
          let at = -3;
          return { ...fan, lines: [{ name: "A", points: parts.map((part) => ({ x: x0 + ((at += part.gap) / 100) * (x1 - x0 || 1), y: y0 + (part.y / 100) * (y1 - y0 || 1) })) }] };
        };
        const old = fanPicture(line(first), { width, height }, rules);
        const next = line(second);
        expect(checkFan(next)).toEqual([]);
        const full = fanPicture(next, { width, height }, rules);
        const after = fanLinePicture(old, next, rules);
        if (after === undefined) expect(sameAxes(old, full)).toBe(false);
        else expect(after).toEqual(full);
      }),
    );
  });
});

describe("fanPlace", () => {
  it("gives the place in the picture of a step and a value", () => {
    const picture = fanPicture(FAN, SIZE);
    expect(fanPlace(picture, { x: 0, y: 0 })).toEqual({ x: 40, y: 214 });
    expect(fanPlace(picture, { x: 20, y: 15 })).toEqual({ x: 388, y: 8 });
    expect(fanPlace(picture, { x: 10, y: 7.5 })).toEqual({ x: 214, y: 111 });
  });
});

describe("fanStepAt", () => {
  const picture = fanPicture(FAN, SIZE);

  it("gives the step that is nearest to a place", () => {
    expect(fanStepAt(picture, 40)).toBe(0);
    expect(fanStepAt(picture, 100)).toBe(0);
    expect(fanStepAt(picture, 130)).toBe(1);
    expect(fanStepAt(picture, 388)).toBe(2);
  });

  it("gives the first step or the last step for a place out of the plot", () => {
    expect(fanStepAt(picture, -500)).toBe(0);
    expect(fanStepAt(picture, 5000)).toBe(2);
  });

  it("gives the step before, for a place in the middle of two steps", () => {
    expect(fanStepAt(picture, 127)).toBe(0);
  });

  it("gives nothing for a fan with no step, and for a place that is not a number", () => {
    expect(fanStepAt(fanPicture(EMPTY, SIZE), 100)).toBeUndefined();
    expect(fanStepAt(picture, Number.NaN)).toBeUndefined();
  });

  it("gives each step at its own place", () => {
    fc.assert(
      fc.property(anyFan, fc.integer({ min: 200, max: 1600 }), (fan, width) => {
        const drawn = fanPicture(fan, { width, height: 240 });
        drawn.steps.forEach((at, index) => {
          expect(fanStepAt(drawn, at)).toBe(index);
        });
      }),
    );
  });
});

describe("fanText", () => {
  it("gives the step, the middle line, each band and each line as one text", () => {
    const readout = fanReadout(FAN, 1);
    expect(readout).toBeDefined();
    if (readout === undefined) return;
    expect(fanText(FAN, readout)).toBe("10. Median: 5. p25 to p75: 3 to 7. p10 to p90: 1 to 9. Real path: 6.");
    expect(fanText(FAN, readout, { x: (x) => `+${String(x)} min` })).toBe("+10 min. Median: 5. p25 to p75: 3 to 7. p10 to p90: 1 to 9. Real path: 6.");
  });

  it("leaves out a line that does not reach the step", () => {
    const readout = fanReadout(FAN, 2);
    expect(readout).toBeDefined();
    if (readout === undefined) return;
    expect(fanText(FAN, readout)).toBe("20. Median: 6. p25 to p75: 2 to 9. p10 to p90: 0 to 12.");
  });

  it("uses the name that the page gives to each band", () => {
    const words: FanWords = { ...FAN_WORDS, band: (low, high) => `${String(Math.round((high - low) * 100))}% of the runs` };
    const readout = fanReadout(FAN, 1);
    expect(readout).toBeDefined();
    if (readout === undefined) return;
    expect(fanText(FAN, readout, {}, words)).toBe("10. Median: 5. 50% of the runs: 3 to 7. 80% of the runs: 1 to 9. Real path: 6.");
  });

  it("uses the words of the page", () => {
    const words: FanWords = { ...FAN_WORDS, median: "Mitte", item: (name, value) => `${name} = ${value}`, span: (from, to) => `${from}..${to}` };
    const readout = fanReadout(FAN, 0);
    expect(readout).toBeDefined();
    if (readout === undefined) return;
    expect(fanText(FAN, readout, {}, words)).toBe("0. Mitte = 4. p25..p75 = 3..5. p10..p90 = 2..6. Real path = 4.");
  });
});

describe("fanTable", () => {
  it("gives one row for each step, with a column for each level and each line", () => {
    expect(fanTable(FAN)).toEqual({
      head: ["Step", "p10", "p25", "Median", "p75", "p90", "Real path"],
      rows: [
        ["0", "2", "3", "4", "5", "6", "4"],
        ["10", "1", "3", "5", "7", "9", "6"],
        ["20", "0", "2", "6", "9", "12", ""],
      ],
    });
  });

  it("uses the texts and the words of the page", () => {
    const table = fanTable(FAN, { x: (x) => `+${String(x)} min`, y: (y) => y.toFixed(1) }, { ...FAN_WORDS, step: "Time" });
    expect(table.head[0]).toBe("Time");
    expect(table.rows[1]).toEqual(["+10 min", "1.0", "3.0", "5.0", "7.0", "9.0", "6.0"]);
  });

  it("gives only the head for a fan with no step", () => {
    expect(fanTable(EMPTY)).toEqual({ head: ["Step", "Median"], rows: [] });
  });

  it("has one text for each column in each row", () => {
    fc.assert(
      fc.property(anyFan, (fan) => {
        const table = fanTable(fan);
        expect(table.rows).toHaveLength(fan.steps.length);
        for (const row of table.rows) expect(row).toHaveLength(table.head.length);
      }),
    );
  });
});

describe("a fan with utc", () => {
  const MINUTE = 60_000;
  const at = (text: string): number => Date.parse(text);
  /** A fan with a step at each 5 minutes from a time that is not at a full unit. */
  const clock = (from: number, count: number, length = 5 * MINUTE): Fan => ({ levels: [0.5], steps: Array.from({ length: count }, (_, index) => ({ x: from + index * length, values: [index] })), utc: true });

  it("has its ticks at the quarters of the clock, and not at steps from the first time", () => {
    const picture = fanPicture(clock(at("2026-12-22T09:52:00Z"), 13), SIZE);
    expect(picture.xTicks.map((tick) => tick.text)).toEqual(["10:00", "10:15", "10:30", "10:45"]);
  });

  it("has each tick on a step of the clock, in the range, and no more ticks than the space permits", () => {
    const steps = [1, 5, 15, 30, 60, 180, 360, 720, 1440, 2880, 10_080, 20_160].map((minutes) => minutes * MINUTE);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: at("2060-01-01T00:00:00Z") }), fc.integer({ min: 10 * MINUTE, max: 14 * 24 * 60 * MINUTE }), fc.integer({ min: 160, max: 1600 }), (from, span, width) => {
        const picture = fanPicture(clock(from, 2, span), { width, height: 240 });
        expect(steps).toContain(picture.x.step);
        const monday = picture.x.step % (7 * 1440 * MINUTE) === 0 ? 4 * 1440 * MINUTE : 0;
        for (const tick of picture.x.ticks) {
          expect((tick - monday) % picture.x.step).toBe(0);
          expect(tick).toBeGreaterThanOrEqual(from);
          expect(tick).toBeLessThanOrEqual(from + span);
        }
        expect(picture.xTicks.length).toBeGreaterThan(0);
        expect(picture.xTicks.length).toBeLessThanOrEqual(11);
      }),
    );
  });

  it("has dates in the readout and the table, and the format of a page comes first", () => {
    const fan = clock(at("2026-12-22T09:52:00Z"), 2);
    expect(fanTable(fan).rows.map((row) => row[0])).toEqual(["Dec 22, 2026, 09:52 UTC", "Dec 22, 2026, 09:57 UTC"]);
    expect(fanText(fan, fanReadout(fan, 0)!)).toBe("Dec 22, 2026, 09:52 UTC. Median: 0.");
    expect(fanPicture(fan, SIZE, { format: { x: () => "time" } }).xTicks.every((tick) => tick.text === "time")).toBe(true);
    const line: Fan = { ...fan, lines: [{ name: "Real", points: [{ x: at("2026-12-22T09:52:30Z"), y: 1 }] }] };
    expect(fanFormat(line).x(at("2026-12-22T09:52:30Z"))).toBe("Dec 22, 2026, 09:52:30 UTC");
  });

  it("has a fault for an x that is not a time of a date", () => {
    expect(faultsOf({ ...clock(9e15, 1), lines: [{ name: "Real", points: [{ x: -9e15, y: 1 }] }] })).toEqual([["number", "steps[0].x"], ["number", "lines[0].points[0].x"]]);
    expect(faultsOf({ ...clock(9e15, 1), utc: false })).toEqual([]);
    expect(fanPicture({ ...EMPTY, utc: true }, SIZE).xTicks).toEqual([]);
  });
});

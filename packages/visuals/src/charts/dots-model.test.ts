import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  DOTS_SIZES,
  DOTS_WORDS,
  checkDots,
  dotAt,
  dotsAxis,
  dotsFormat,
  dotsItemText,
  dotsItems,
  dotsLanes,
  dotsOmissions,
  dotsOrder,
  dotsPicture,
  dotsTable,
  dotsText,
  type Dots,
} from "./dots-model.ts";

const RUNS: Dots = {
  rows: [
    { name: "Short", note: "2 of 3", median: 2, band: { low: 1, high: 4 } },
    { name: "Long", mark: 9 },
  ],
  dots: [
    { row: 1, value: 8, label: "Run 1" },
    { row: 0, value: 3, label: "Run 2", open: true },
    { row: 0, value: 1.5, label: "Run 1" },
    { row: 0, value: 2 },
  ],
};

const value = fc.double({ min: -1e6, max: 1e6, noNaN: true });
/** The arbitrary of good data: each row has a band in order, and each dot has a row, and a track when its row has tracks. */
const dotsArb: fc.Arbitrary<Dots> = fc
  .array(fc.record({ median: fc.option(value, { nil: undefined }), ends: fc.option(fc.tuple(value, value), { nil: undefined }), mark: fc.option(value, { nil: undefined }), tracks: fc.option(fc.integer({ min: 1, max: 9 }), { nil: undefined }) }), { minLength: 1, maxLength: 5 })
  .chain((rows) =>
    fc.array(fc.record({ value, row: fc.nat({ max: rows.length - 1 }), place: fc.nat({ max: 1000 }), open: fc.boolean() }), { maxLength: 40 }).map(
      (dots): Dots => ({
        rows: rows.map(({ ends, ...row }, at) => ({ name: `Row ${String(at)}`, ...row, ...(ends === undefined ? {} : { band: { low: Math.min(...ends), high: Math.max(...ends) } }) })),
        dots: dots.map(({ place, ...dot }) => ({ ...dot, track: rows[dot.row]!.tracks === undefined ? undefined : place % rows[dot.row]!.tracks! })),
      }),
    ),
  );

describe("checkDots", () => {
  it("gives no fault for good data, for one row with no name and for no dot", () => {
    expect(checkDots(RUNS)).toEqual([]);
    expect(checkDots({ dots: [{ value: 3 }] })).toEqual([]);
    expect(checkDots({ dots: [] })).toEqual([]);
    fc.assert(fc.property(dotsArb, (data) => checkDots(data).length === 0), { seed: seedOf("charts/dots-check"), numRuns: 100 });
  });

  it("gives the code and the part of each fault", () => {
    const faults = checkDots({
      rows: [{ name: "A", median: Number.NaN, band: { low: 4, high: 1 } }, { name: " " }, { name: "A", mark: Infinity }, { name: "D", tracks: 2.5 }, { name: "E", tracks: 0 }, { name: "F", tracks: 65 }, { name: "G", band: { low: Number.NaN, high: 1 } }, { name: "H", tracks: 2 }],
      dots: [{ value: Number.NaN }, { value: 1, row: 8 }, { value: 1, row: -1 }, { value: 1, row: 7 }, { value: 1, row: 7, track: 2 }, { value: 1, row: 7, track: 1 }, { value: 1, row: 7, track: 0.5 }],
    });
    expect(faults.map(({ code, part }) => `${code} ${part}`)).toEqual([
      "number rows[0].median",
      "order rows[0].band",
      "name rows[1].name",
      "name rows[2].name",
      "number rows[2].mark",
      "track rows[3].tracks",
      "track rows[4].tracks",
      "track rows[5].tracks",
      "number rows[6].band.low",
      "number dots[0].value",
      "row dots[1].row",
      "row dots[2].row",
      "track dots[3].track",
      "track dots[4].track",
      "track dots[6].track",
    ]);
    expect(faults[1]!.message).toBe("rows[0].band has a low value above its high value: 4 is above 1");
    expect(faults[11]!.message).toBe("dots[2].row is not the index of a row: -1");
  });
});

describe("the axis of a dot plot", () => {
  it("holds the dots, the medians, the bands and the marks", () => {
    expect(dotsAxis(RUNS)).toMatchObject({ min: 0, max: 10 });
    expect(dotsAxis({ rows: [{ median: 40, band: { low: -20, high: 5 } }], dots: [{ value: 1 }] })).toMatchObject({ min: -20, max: 40 });
  });

  it("starts and ends at the limits, and tells a limit that cuts a value", () => {
    expect(dotsAxis(RUNS, 5, { values: { min: 0, max: 12 } })).toMatchObject({ min: 0, max: 12 });
    expect(dotsOmissions(RUNS, { values: { min: 0, max: 12 } })).toEqual([]);
    expect(dotsAxis(RUNS, 5, { values: { min: 2, max: 8.5 } })).toMatchObject({ min: 0, max: 10 });
    expect(dotsOmissions(RUNS, { values: { min: 2, max: 8.5 } }).map(({ part }) => part)).toEqual(["values.min", "values.max"]);
    expect(dotsOmissions({ dots: [{ value: Number.NaN }] }, { values: { min: 2 } })).toEqual([]);
  });

  it("does not use an end of the axis at the floor, when each value is at the floor", () => {
    const zero: Dots = { dots: [{ value: 0 }, { value: 0 }] };
    expect(dotsOmissions(zero, { values: { max: 0 }, floor: 0 }).map(({ part }) => part)).toEqual(["values.max"]);
    expect(dotsAxis(zero, 5, { values: { max: 0 }, floor: 0 }).max).toBeGreaterThan(0);
  });

  it("does not start below the floor of the quantity", () => {
    const close: Dots = { dots: [{ value: 0.5 }] };
    expect(dotsAxis(close, 5, { floor: 0.4 }).min).toBe(0.4);
    expect(dotsAxis(close, 5).min).toBeLessThan(0.4);
  });
});

describe("the texts of a dot plot", () => {
  it("goes through the runs by row and then by value", () => {
    expect(dotsOrder(RUNS)).toEqual([2, 3, 1, 0]);
    expect(dotsOrder({ dots: [{ value: 1 }, { value: 1 }, { value: 0 }] })).toEqual([2, 0, 1]);
  });

  it("gives each run as one text", () => {
    const items = dotsItems(RUNS, (seconds) => `${String(seconds)} s`);
    expect(items.map(dotsItemText)).toEqual(["Long. 8 s. Run 1. Run.", "Short. 3 s. Run 2. Open run.", "Short. 1.5 s. Run 1. Run.", "Short. 2 s. Run."]);
    expect(dotsItemText(dotsItems({ dots: [{ value: 0.25 }] })[0]!)).toBe("0.25. Run.");
  });

  it("gives the count, the range and the parameters of each row", () => {
    expect(dotsText(RUNS)).toBe("Short. 2 of 3. Runs: 3. Range: 1.5 to 3. Open run: 1. Median: 2. Band: 1 to 4. Long. Runs: 1. Range: 8 to 8. Mark: 9.");
    expect(dotsText({ rows: [{ name: "A" }, { name: "B" }], dots: [{ value: 1 }] })).toBe("A. Runs: 1. Range: 1 to 1. B. Runs: 0.");
    expect(dotsText({ dots: [] })).toBe("No data.");
  });

  it("gives a table in the order of the slider, with no empty column", () => {
    expect(dotsTable(RUNS)).toEqual({
      head: ["Row", "Name", "Value", "Kind"],
      rows: [["Short", "Run 1", "1.5", "Run"], ["Short", "", "2", "Run"], ["Short", "Run 2", "3", "Open run"], ["Long", "Run 1", "8", "Run"]],
    });
    expect(dotsTable({ dots: [{ value: 2 }] }, dotsFormat({ dots: [{ value: 2 }] }), { ...DOTS_WORDS, dot: "Trial" })).toEqual({ head: ["Value", "Kind"], rows: [["2", "Trial"]] });
  });
});

describe("dotsLanes", () => {
  it("moves a dot that touches the dot before it to a lane below or above", () => {
    expect(dotsLanes([0, 100, 200])).toEqual([0, 0, 0]);
    expect(dotsLanes([10, 12, 14])).toEqual([0, -1, 1]);
    // The order of the places counts, not the order of the data.
    expect(dotsLanes([14, 10, 12])).toEqual([1, 0, -1]);
    expect(dotsLanes([10, 20])).toEqual([0, 0]);
    expect(dotsLanes([10, 19.9])).toEqual([0, -1]);
    // Each lane has a dot, so the fourth dot goes to the lane with the most space.
    expect(dotsLanes([10, 12, 14, 16])).toEqual([0, -1, 1, 0]);
  });

  it("keeps two dots of one lane apart when at most three dots touch each other", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 40 }), { maxLength: 20 }), (steps) => {
        // Three dots at each place, and the next place is one dot away or more.
        const xs = steps.sort((a, b) => a - b).flatMap((step, at) => [0, 1, 2].map((part) => step * 5 + at * 20 + part));
        const lanes = dotsLanes(xs);
        return xs.every((x, a) => xs.every((other, b) => a === b || lanes[a] !== lanes[b] || Math.abs(x - other) >= 2 * DOTS_SIZES.dot + 2));
      }),
      { seed: seedOf("charts/dots-lanes"), numRuns: 100 },
    );
  });
});

describe("dotsPicture", () => {
  it("has each dot in the box of its row, and each row in the plot", () => {
    fc.assert(
      fc.property(dotsArb, fc.integer({ min: 60, max: 900 }), (data, width) => {
        const { plot, rows, dots, height } = dotsPicture(data, width);
        const inside = (part: number, from: number, length: number): boolean => part >= from - 1e-6 && part <= from + length + 1e-6;
        expect(plot.y + plot.h).toBeLessThan(height);
        rows.forEach(({ box, median, band, mark }, at) => {
          expect(box.y).toBeGreaterThanOrEqual(at === 0 ? 0 : rows[at - 1]!.box.y + rows[at - 1]!.box.h);
          for (const x of [median, band?.from, band?.to, mark]) if (x !== undefined) expect(inside(x, plot.x, plot.w)).toBe(true);
        });
        expect(dots).toHaveLength(data.dots.length);
        dots.forEach((dot, index) => {
          const { box } = rows[data.dots[index]!.row!]!;
          expect(inside(dot.x, box.x, box.w)).toBe(true);
          expect(inside(dot.y - DOTS_SIZES.dot, box.y, box.h) && inside(dot.y + DOTS_SIZES.dot, box.y, box.h)).toBe(true);
        });
      }),
      { seed: seedOf("charts/dots-picture"), numRuns: 100 },
    );
  });

  it("has no name line for a row with no name, and one line for each track", () => {
    expect(dotsPicture({ dots: [{ value: 1 }] }, 400).rows[0]!.box.y).toBe(0);
    expect(dotsPicture({ rows: [{ note: "5" }], dots: [{ value: 1 }] }, 400).rows[0]!.box.y).toBe(DOTS_SIZES.head);
    const { rows, dots } = dotsPicture({ rows: [{ tracks: 4 }], dots: [0, 1, 2, 3].map((track) => ({ value: 5, track })) }, 400);
    expect(rows[0]!.box.h).toBe(40);
    expect(dots.map(({ y }) => y)).toEqual([5, 15, 25, 35]);
  });

  it("gives the ticks the text of the values", () => {
    expect(dotsPicture({ dots: [{ value: 0 }, { value: 2 }] }, 300, { format: (seconds) => `${String(seconds)} s` }).ticks.map(({ text }) => text)).toEqual(["0 s", "1 s", "2 s"]);
    expect(dotsPicture({ dots: [{ value: 0 }, { value: 2 }] }, 300).ticks.map(({ text }) => text)).toEqual(["0", "1", "2"]);
  });
});

describe("dotAt", () => {
  it("gives the nearest dot, and none when no dot is near", () => {
    const picture = dotsPicture(RUNS, 480);
    picture.dots.forEach((dot, index) => {
      expect(dotAt(picture, dot)).toBe(index);
    });
    const far = picture.dots[0]!;
    expect(dotAt(picture, { x: far.x, y: far.y + DOTS_SIZES.reach })).toBe(0);
    expect(dotAt(picture, { x: far.x, y: far.y + DOTS_SIZES.reach + 0.5 })).toBeUndefined();
    expect(dotAt(dotsPicture({ dots: [{ value: 1 }, { value: 1 }] }, 480), { x: 240, y: 13 })).toBe(0);
  });
});

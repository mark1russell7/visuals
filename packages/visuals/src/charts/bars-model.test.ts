import { checkRelations, equivariant, permutationInvariant, withinTolerance, type Relation } from "@mark1russell7/rigor-testkit/metamorphic";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import type { Rect } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import { seedOf } from "@mark1russell7/rigor-generators";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  BARS_FAULT_CODES,
  BARS_LIMIT,
  BARS_LEAST,
  BARS_NARROW,
  BARS_SERIES_LIMIT,
  barAt,
  barText,
  barsModel,
  barsSet,
  barsTable,
  barsText,
  checkBars,
  type BarItem,
  type BarsData,
  type BarsFaultCode,
  type BarsModel,
  type BarsModelOptions,
} from "./bars-model.ts";

const SIZE = { width: 640, height: 320 };
const PHONE = { width: 340, height: 320 };

/** One series, with a mixed sequence of sizes. */
const ONE: BarsData = {
  items: [
    { name: "Build", value: 12 },
    { name: "Test", value: 30 },
    { name: "Lint", value: 4 },
    { name: "Docs", value: 7 },
  ],
};

/** Two series. The name `Docs` has no value in the second series. */
const TWO: BarsData = {
  items: [
    { name: "Build", value: 12, series: "Linux" },
    { name: "Test", value: 30, series: "Linux" },
    { name: "Docs", value: 7, series: "Linux" },
    { name: "Build", value: 20, series: "Windows" },
    { name: "Test", value: 45, series: "Windows" },
  ],
};

const faultsOf = (items: readonly BarItem[]): readonly (readonly [BarsFaultCode, string])[] => checkBars({ items }).map((fault) => [fault.code, fault.part] as const);

/** The space, in CSS pixels, that an error of a binary number can use. */
const NEAR = 1e-6;

/** This function tells if two boxes have a common area. */
const overlap = (a: Rect, b: Rect): boolean => a.x + NEAR < b.x + b.w && b.x + NEAR < a.x + a.w && a.y + NEAR < b.y + b.h && b.y + NEAR < a.y + a.h;

/** This function gives the length of a bar: its size in the direction of the values. */
const lengthOf = (model: BarsModel, box: Rect): number => (model.direction === "flat" ? box.w : box.h);

/** The kinds of the values of a test: counts, numbers on the two sides of zero, and large numbers with decimals that are uniform by value. */
const VALUES: readonly fc.Arbitrary<number>[] = [fc.integer({ min: 0, max: 100 }), fc.integer({ min: -1000, max: 1000 }), uniformDouble({ min: -1e9, max: 1e9 }), fc.double({ min: -1e300, max: 1e300, noNaN: true })];

/** The names of a test: short words, long texts and wide letters. */
const NAME = fc.oneof(
  fc.string({ minLength: 1, maxLength: 8 }),
  fc.string({ minLength: 1, maxLength: 60 }),
  fc.string({ minLength: 1, maxLength: 12, unit: fc.constantFrom("漢", "字", "W", "i", " ", "é") }),
).filter((name) => name.trim() !== "");

/** The data of a test: one to eight series, where each name has a value in some of the series. */
const DATA: fc.Arbitrary<BarsData> = fc
  .tuple(fc.constantFrom(...VALUES), fc.integer({ min: 1, max: BARS_SERIES_LIMIT }))
  .chain(([value, count]) => fc.uniqueArray(fc.record({ name: NAME, values: fc.array(fc.option(value, { nil: undefined, freq: 4 }), { minLength: count, maxLength: count }) }), { selector: (row) => row.name, maxLength: 30 }))
  .map((rows) => ({ items: rows.flatMap(({ name, values }) => values.flatMap((value, at) => (value === undefined ? [] : [{ name, value, series: at === 0 ? undefined : `Series ${String(at)}` }]))) }));

/** The options of a test: each form, each direction, and sizes from a small phone to a wide screen. */
const OPTIONS: fc.Arbitrary<BarsModelOptions> = fc.record({
  size: fc.record({ width: fc.integer({ min: 0, max: 1600 }), height: fc.integer({ min: 0, max: 700 }) }),
  stacked: fc.boolean(),
  whole: fc.boolean(),
  limit: fc.option(fc.integer({ min: 0, max: 40 }), { nil: undefined }),
  sort: fc.constantFrom("data", "value"),
  direction: fc.constantFrom("auto", "up", "flat"),
  // The letters of a font have different widths. Such a measure is near the measure of a browser.
  measure: fc.constantFrom(undefined, (text: string) => [...text].reduce((sum, letter) => sum + (letter === "i" ? 2.4 : letter === "W" ? 11.3 : 6.6), 0)),
});

describe("checkBars", () => {
  it("gives no fault for correct data and for data with no item", () => {
    expect(checkBars(ONE)).toEqual([]);
    expect(checkBars(TWO)).toEqual([]);
    expect(checkBars({ items: [] })).toEqual([]);
  });

  it("gives each fault with its part", () => {
    expect(faultsOf([{ name: "a", value: Number.NaN }])).toEqual([["number", "items[0].value"]]);
    expect(faultsOf([{ name: "a", value: 1.7e308 }, { name: "b", value: -1.7e308 }])).toEqual([["number", "items"]]);
    expect(faultsOf([{ name: " ", value: 1 }])).toEqual([["name", "items[0].name"]]);
    expect(faultsOf([{ name: "a", value: 1 }, { name: "a", value: 2 }])).toEqual([["name", "items[1].name"]]);
    expect(faultsOf([{ name: "a", value: 1, series: "" }])).toEqual([["series", "items[0].series"]]);
    expect(faultsOf(Array.from({ length: BARS_SERIES_LIMIT + 1 }, (_, at) => ({ name: "a", value: 1, series: String(at) })))).toEqual([["series", "items"]]);
  });

  it("gives one name one time in each series", () => {
    expect(faultsOf([{ name: "a", value: 1, series: "x" }, { name: "a", value: 1, series: "y" }, { name: "a", value: 1, series: "x" }])).toEqual([["name", "items[2].name"]]);
  });

  it("has a test for each code", () => {
    expect(BARS_FAULT_CODES).toEqual(["number", "name", "series"]);
  });
});

describe("barsSet", () => {
  const many: BarsData = { items: Array.from({ length: 6 }, (_, at) => ({ name: `n${String(at)}`, value: [5, -40, 1, 30, 2, 3][at]! })) };

  it("keeps the sequence of the data, with one cell for each series", () => {
    const set = barsSet(TWO);
    expect(set.series).toEqual(["Linux", "Windows"]);
    expect(set.categories.map((category) => category.names)).toEqual([["Build"], ["Test"], ["Docs"]]);
    expect(set.categories.map((category) => category.cells.map((cell) => cell?.items))).toEqual([[[0], [3]], [[1], [4]], [[2], undefined]]);
    expect(set.categories.map((category) => category.total)).toEqual([32, 75, 7]);
  });

  it("puts the smaller categories in one last category above the limit", () => {
    const set = barsSet(many, { limit: 4 });
    expect(set.categories.map((category) => category.names)).toEqual([["n0"], ["n1"], ["n3"], ["n2", "n4", "n5"]]);
    expect(set.categories.map((category) => category.other)).toEqual([false, false, false, true]);
    expect(set.categories.at(-1)?.cells).toEqual([{ value: 6, items: [2, 4, 5] }]);
  });

  it("has no category of the other names at the limit or below it", () => {
    expect(barsSet(many, { limit: 6 }).categories.some((category) => category.other)).toBe(false);
    const full = { items: Array.from({ length: BARS_LIMIT + 1 }, (_, at) => ({ name: String(at), value: at })) };
    expect(barsSet({ items: full.items.slice(1) }).categories).toHaveLength(BARS_LIMIT);
    expect(barsSet(full).categories).toHaveLength(BARS_LIMIT);
    expect(barsSet(full).categories.at(-1)?.names).toEqual(["0", "1"]);
  });

  it("gives the largest value first with the sort by value, and keeps the other names last", () => {
    expect(barsSet(many, { limit: 4, sort: "value" }).categories.map((category) => category.names[0])).toEqual(["n3", "n0", "n1", "n2"]);
  });
});

describe("barsModel", () => {
  it("gives each datum one bar", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const { bars } = barsModel(data, options);
        expect(bars.flatMap((bar) => bar.items).sort((a, b) => a - b)).toEqual(data.items.map((_, at) => at));
        // A bar shows the value of its datum, or the sum of the values of the other names.
        for (const bar of bars) expect(bar.value).toBe(bar.items.reduce((sum, at) => sum + data.items[at]!.value, 0));
      }),
    );
  });

  it("never gives a larger value a shorter bar", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const model = barsModel(data, options);
        const bySize = [...model.bars].sort((a, b) => Math.abs(a.value) - Math.abs(b.value));
        bySize.slice(1).forEach((bar, at) => {
          const smaller = bySize[at]!;
          expect(lengthOf(model, bar.box), `${String(bar.value)} next to ${String(smaller.value)}`).toBeGreaterThanOrEqual(lengthOf(model, smaller.box));
        });
      }),
    );
  });

  it("gives a length that is in proportion to the value", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const model = barsModel(data, options);
        const length = model.direction === "flat" ? model.plot.w : model.plot.h;
        for (const bar of model.bars) expect(lengthOf(model, bar.box)).toBeCloseTo((Math.abs(bar.value) / (model.axis.max - model.axis.min)) * length, 6);
      }),
    );
  });

  it("puts no label on a different label", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const model = barsModel(data, options);
        const labels = [...model.names, ...model.values, ...model.ticks];
        labels.forEach((label, at) => {
          for (const other of labels.slice(at + 1)) expect(overlap(label.box, other.box), `${label.text} and ${other.text}`).toBe(false);
        });
      }),
    );
  });

  it("keeps each bar in the plot, and puts no bar on a different bar", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const { bars, plot } = barsModel(data, options);
        const slack = 1e-6 * Math.max(1, plot.w, plot.h);
        for (const { box } of bars) {
          expect(box.x).toBeGreaterThanOrEqual(plot.x - slack);
          expect(box.y).toBeGreaterThanOrEqual(plot.y - slack);
          expect(box.x + box.w).toBeLessThanOrEqual(plot.x + plot.w + slack);
          expect(box.y + box.h).toBeLessThanOrEqual(plot.y + plot.h + slack);
        }
        bars.forEach((bar, at) => {
          for (const other of bars.slice(at + 1)) expect(overlap(bar.box, other.box)).toBe(false);
        });
      }),
    );
  });

  it("gives the bar at each place of a bar", () => {
    fc.assert(
      fc.property(DATA, OPTIONS, (data, options) => {
        const model = barsModel(data, options);
        model.bars.forEach(({ box }, index) => {
          if (box.w < 1 || box.h < 1) return;
          expect(barAt(model, { x: box.x + box.w / 2, y: box.y + box.h / 2 })).toBe(index);
        });
      }),
    );
  });

  it("holds its relations: ten times each value, and a new sequence of the data", () => {
    const items = fc.uniqueArray(fc.record({ name: fc.string({ minLength: 1, maxLength: 5 }), value: fc.integer({ min: -500, max: 500 }) }), { selector: (item) => item.name, maxLength: 12 });
    const equal = withinTolerance({ absolute: 1e-6, relative: 1e-9 });
    /** The length of the bar of each name, in the sequence of the names. The text of a tick has no effect on flat bars. */
    const lengths = (rows: readonly BarItem[]): readonly (readonly [string, number])[] => {
      const model = barsModel({ items: rows }, { size: SIZE, direction: "flat", measure: () => 20 });
      return model.bars.map((bar) => [rows[bar.items[0]!]!.name, bar.box.w] as const).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    };
    const relations: readonly Relation<readonly BarItem[], readonly (readonly [string, number])[], unknown>[] = [
      equivariant("ten times each value", { param: fc.constant(10), change: (rows: readonly BarItem[], by) => rows.map((row) => ({ ...row, value: row.value * by })), map: (output: readonly (readonly [string, number])[]) => output, equal }),
      permutationInvariant({ name: "a new sequence of the data", equal }),
    ];
    checkRelations(lengths, relations, items);
  });

  it("always has the value 0 on the axis", () => {
    const high = barsModel({ items: [{ name: "a", value: 980 }, { name: "b", value: 1000 }] }, { size: SIZE });
    expect(high.axis.min).toBe(0);
    expect(high.zero).toBe(high.plot.y + high.plot.h);
    const below = barsModel({ items: [{ name: "a", value: -980 }] }, { size: SIZE });
    expect(below.axis.max).toBe(0);
    expect(below.zero).toBe(below.plot.y);
  });

  it("puts a bar for a value below 0 on the other side of the zero", () => {
    const data: BarsData = { items: [{ name: "a", value: 10 }, { name: "b", value: -10 }] };
    const up = barsModel(data, { size: SIZE, direction: "up" });
    expect(up.bars[0]!.box.y + up.bars[0]!.box.h).toBeCloseTo(up.zero);
    expect(up.bars[1]!.box.y).toBeCloseTo(up.zero);
    const flat = barsModel(data, { size: SIZE, direction: "flat" });
    expect(flat.bars[0]!.box.x).toBeCloseTo(flat.zero);
    expect(flat.bars[1]!.box.x + flat.bars[1]!.box.w).toBeCloseTo(flat.zero);
  });

  it("puts the bars of a category next to each other, or one on top of the other", () => {
    const grouped = barsModel(TWO, { size: SIZE });
    expect(grouped.bars.map((bar) => [bar.category, bar.series])).toEqual([[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]]);
    expect(grouped.bars[1]!.box.x).toBeGreaterThan(grouped.bars[0]!.box.x + grouped.bars[0]!.box.w);
    expect(grouped.axis.max).toBe(50);
    const stacked = barsModel(TWO, { size: SIZE, stacked: true });
    expect(stacked.bars[1]!.box.x).toBe(stacked.bars[0]!.box.x);
    expect(stacked.bars[1]!.box.y + stacked.bars[1]!.box.h).toBeCloseTo(stacked.bars[0]!.box.y);
    expect(stacked.axis.max).toBe(80);
    expect(stacked.bars.map((bar) => bar.last)).toEqual([false, true, false, true, true]);
    // The text of a stack is its sum.
    expect(stacked.values.map((label) => label.text)).toEqual(["32", "75", "7"]);
  });

  it("gives the end of a stack to its last bar with a length", () => {
    const model = barsModel({ items: [{ name: "a", value: 2, series: "x" }, { name: "a", value: -3, series: "y" }, { name: "a", value: 0, series: "z" }] }, { size: SIZE, stacked: true });
    expect(model.bars.map((bar) => bar.last)).toEqual([true, true, true]);
  });

  it("keeps its columns on a narrow chart when they fit", () => {
    const phone = barsModel(ONE, { size: { ...PHONE, height: 320 } });
    expect(phone.direction).toBe("up");
    expect(phone.names.map((label) => label.text)).toEqual(["Build", "Test", "Lint", "Docs"]);
    expect(phone.bars.every((bar) => bar.box.w >= BARS_LEAST)).toBe(true);
    // Twelve short names fit on a phone. Names that are longer than their column do not.
    const months = (names: readonly string[]): BarsData => ({ items: names.map((name, at) => ({ name, value: at + 1 })) });
    const short = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    expect(barsModel(months(short), { size: { width: 390, height: 320 } }).direction).toBe("up");
    expect(barsModel(months(short.map((name) => `${name} 2026`)), { size: { width: 390, height: 320 } }).direction).toBe("flat");
  });

  it("has rows on a narrow chart when a column is below its smallest width", () => {
    const groups = (count: number): BarsData => ({ items: ["a", "b", "c", "d"].flatMap((name) => Array.from({ length: count }, (_, at) => ({ name, value: at + 1, series: `S${String(at)}` }))) });
    const direction = (count: number, more: Partial<BarsModelOptions> = {}) => barsModel(groups(count), { size: PHONE, ...more }).direction;
    expect([1, 4, 8].map((count) => direction(count))).toEqual(["up", "up", "flat"]);
    // One stack has the width of one bar. A wide chart and the option keep the thin bars.
    expect([direction(8, { stacked: true }), direction(8, { size: { width: BARS_NARROW, height: 320 } }), direction(8, { direction: "up" })]).toEqual(["up", "up", "up"]);
  });

  it("has no thin column and no short name on a narrow chart, for each data", () => {
    const data = fc.tuple(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 8 }), fc.integer({ min: 1, max: 12 }));
    fc.assert(
      fc.property(data, fc.integer({ min: 200, max: BARS_NARROW - 1 }), fc.boolean(), ([categories, series, letters], width, stacked) => {
        const items = Array.from({ length: categories * series }, (_, at) => ({ name: `${"n".repeat(letters)}${String(at % categories)}`, value: at + 1, series: `S${String(Math.floor(at / categories))}` }));
        const model = barsModel({ items }, { size: { width, height: 320 }, stacked });
        if (model.direction === "flat") return;
        // The tick texts of the picture can be a digit wider than the texts of the estimate.
        for (const bar of model.bars) expect(bar.box.w).toBeGreaterThanOrEqual(BARS_LEAST - 1);
        for (const name of model.names) expect(name.text).not.toContain("…");
      }),
      { seed: seedOf("bars/narrow"), numRuns: 300 },
    );
  });

  it("draws 0, 1 and 10,000 names on a narrow chart with no error", () => {
    const many = (count: number): BarsData => ({ items: Array.from({ length: count }, (_, at) => ({ name: `Name ${String(at)}`, value: at })) });
    expect([0, 1, 10_000].map((count) => barsModel(many(count), { size: PHONE }).bars.length)).toEqual([0, 1, BARS_LIMIT]);
    expect(barsModel(many(1), { size: PHONE }).direction).toBe("up");
  });

  it("has flat bars with the height of its rows", () => {
    const wide = barsModel(ONE, { size: SIZE });
    expect(wide.direction).toBe("up");
    expect(wide.size).toEqual(SIZE);
    const phone = barsModel(ONE, { size: PHONE, direction: "flat" });
    expect(phone.direction).toBe("flat");
    expect(phone.size.width).toBe(PHONE.width);
    expect(phone.size.height).toBe(barsModel(ONE, { size: { ...PHONE, height: 900 }, direction: "flat" }).size.height);
    const more = barsModel({ items: [...ONE.items, { name: "Pack", value: 1 }] }, { size: PHONE, direction: "flat" });
    expect(more.size.height).toBeGreaterThan(phone.size.height);
  });

  it("has flat bars on a wide chart when a name does not fit below its bar", () => {
    const long = { items: [...ONE.items, { name: "Check the links of each page of the documents", value: 3 }] };
    expect(barsModel(long, { size: SIZE }).direction).toBe("flat");
  });

  it("makes a name shorter when it does not fit", () => {
    const name = "Check the links of each page of the documents";
    const model = barsModel({ items: [{ name, value: 3 }, { name: "Build", value: 5 }] }, { size: PHONE });
    const [short, full] = model.names;
    expect(full?.text).toBe("Build");
    expect(short?.text).toMatch(/^Check the .*…$/);
    expect(short!.box.w).toBeLessThanOrEqual(PHONE.width * 0.4);
    expect(short!.box.x).toBeGreaterThanOrEqual(0);
  });

  it("has a value at the end of each bar only when each value has space", () => {
    expect(barsModel(ONE, { size: SIZE }).values.map((label) => label.text)).toEqual(["12", "30", "4", "7"]);
    const wide = { value: (value: number): string => `${String(value)} jobs of the last week of the year` };
    expect(barsModel(ONE, { size: SIZE, direction: "up", format: wide }).values).toEqual([]);
  });

  it("gives no bar and no text for data with no item", () => {
    const model = barsModel({ items: [] }, { size: SIZE });
    expect([model.bars, model.names, model.values, model.ticks, model.grid]).toEqual([[], [], [], [], []]);
    expect(barAt(model, { x: 5, y: 5 })).toBeUndefined();
  });
});

describe("barAt", () => {
  it("gives a short bar for a place above it", () => {
    const model = barsModel(ONE, { size: SIZE });
    const short = model.bars[2]!.box;
    expect(barAt(model, { x: short.x + short.w / 2, y: model.plot.y })).toBe(2);
  });

  it("gives the bar of a stack that is nearest to the place", () => {
    const model = barsModel(TWO, { size: SIZE, stacked: true });
    const { x, w } = model.bars[0]!.box;
    expect(barAt(model, { x: x + w / 2, y: model.plot.y + model.plot.h })).toBe(0);
    expect(barAt(model, { x: x + w / 2, y: model.plot.y })).toBe(1);
  });
});

describe("the texts of a bar chart", () => {
  it("tells one bar", () => {
    expect(barText(barsSet(ONE), 1, 0)).toBe("Test: 30.");
    expect(barText(barsSet(TWO), 1, 1)).toBe("Test. Windows: 45.");
    expect(barText(barsSet(TWO), 1, 1, { stacked: true })).toBe("Test. Windows: 45. Total: 75.");
    expect(barText(barsSet(TWO), 2, 0, { stacked: true })).toBe("Docs. Linux: 7.");
    expect(barText(barsSet(TWO), 2, 1)).toBe("");
    expect(barText(barsSet(ONE), 1, 0, { format: { value: (value) => `${String(value)} jobs` } })).toBe("Test: 30 jobs.");
  });

  it("tells each bar", () => {
    expect(barsText(barsSet(ONE))).toBe("Build: 12. Test: 30. Lint: 4. Docs: 7.");
    expect(barsText(barsSet(TWO))).toBe("Build. Linux: 12. Windows: 20. Test. Linux: 30. Windows: 45. Docs. Linux: 7.");
    expect(barsText(barsSet(ONE, { limit: 3 }))).toBe("Build: 12. Test: 30. Other (2): 11.");
  });

  it("has each name of the data in the table, also above the limit", () => {
    expect(barsTable(TWO)).toEqual({ head: ["Name", "Linux", "Windows"], rows: [["Build", "12", "20"], ["Test", "30", "45"], ["Docs", "7", ""]] });
    const many = { items: Array.from({ length: BARS_LIMIT + 5 }, (_, at) => ({ name: String(at), value: at })) };
    expect(barsTable(many).rows).toHaveLength(BARS_LIMIT + 5);
    expect(barsTable(many).head).toEqual(["Name", "Value"]);
  });
});

describe("the shape of the data", () => {
  it("takes the rows of the shape categories after its check", () => {
    const checked = checkShape(shapeById("categories")!, { items: [{ name: "Build", value: 12, series: "Linux" }, { name: "Test", value: 30 }] });
    if (checked.tag !== "ok") throw new Error("The shape does not accept the rows.");
    const rows = checked.value as unknown as BarsData;
    expect(checkBars(rows)).toEqual([]);
    expect(barsSet(rows).series).toEqual(["Linux", ""]);
  });
});

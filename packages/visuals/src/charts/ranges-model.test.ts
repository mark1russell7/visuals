import type { Rect } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  RANGE_FAULT_CODES,
  RANGE_INSET,
  RANGE_MEASURES,
  checkRanges,
  rangeAxes,
  rangeBar,
  rangeCardText,
  rangeCardTexts,
  rangeFormat,
  rangeStrip,
  rangeStripHeight,
  rangeTable,
  rangeText,
  rangeValuesText,
  type RangeCards,
  type RangeFaultCode,
  type RangeValues,
} from "./ranges-model.ts";

/**
 * Four levels of a queue, with two measures. The level L2 has no data for the run, and the level L3 has no middle value of the wait.
 * Only L0 has a note, and only L0 and L2 have facts.
 */
const LEVELS: RangeCards = {
  measures: [
    { name: "Wait", floor: 0 },
    { name: "Run", floor: 0 },
  ],
  cards: [
    {
      name: "L0 quick",
      tag: { name: "Share", value: "61%" },
      note: "Under 30 s and under 512 MB.",
      facts: [{ name: "Items", value: "341" }],
      ranges: [
        { low: 0, mid: 1, high: 4 },
        { low: 0.2, mid: 0.5, high: 0.9 },
      ],
    },
    {
      name: "L1 short",
      tag: { name: "Share", value: "24%" },
      ranges: [
        { low: 2, mid: 12, high: 40 },
        { low: 1, mid: 2, high: 4.5 },
      ],
    },
    { name: "L2 batch", facts: [{ name: "Items", value: "52" }], ranges: [{ low: 30, mid: 90, high: 300 }, undefined] },
    {
      name: "L3 heavy",
      tag: { name: "Share", value: "3%" },
      ranges: [
        { low: 60, high: 600 },
        { low: 5, mid: 12, high: 30 },
      ],
    },
  ],
};

const EMPTY: RangeCards = { measures: [{ name: "Wait" }], cards: [] };

/** The codes and the parts of the faults of some data. */
const faultsOf = (data: RangeCards): readonly (readonly [RangeFaultCode, string])[] => checkRanges(data).map((fault) => [fault.code, fault.part]);

/** One card with one measure. */
const one = (range: RangeValues | undefined): RangeCards => ({ measures: [{ name: "M" }], cards: [{ name: "A", ranges: [range] }] });

/** A finite value of a range. */
const anyValue = fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true });

/** A range with its values in order, with or without a middle value. */
const anyRange: fc.Arbitrary<RangeValues> = fc
  .tuple(anyValue, anyValue, anyValue, fc.boolean())
  .map(([a, b, c, middle]) => {
    const [low = 0, mid = 0, high = 0] = [a, b, c].sort((x, y) => x - y);
    return middle ? { low, mid, high } : { low, high };
  });

/** Data with no fault: up to 3 measures and up to 8 cards. A card can have no data for a measure. */
const anyCards: fc.Arbitrary<RangeCards> = fc.integer({ min: 0, max: 3 }).chain((count) =>
  fc.record({
    // Each second measure has a log axis, also for a value of 0 or less.
    measures: fc.constant(Array.from({ length: count }, (_, at) => ({ name: `M${String(at)}`, floor: at === 0 ? 0 : undefined, scale: at === 1 ? ("log" as const) : undefined }))),
    cards: fc
      .array(fc.array(fc.option(anyRange, { nil: undefined }), { minLength: count, maxLength: count }), { maxLength: 8 })
      .map((list) => list.map((ranges, at) => ({ name: `C${String(at)}`, ranges }))),
  }),
);

/** This function tells if the box `inner` is in the box `outer`, with a small error of the arithmetic. */
const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x - 1e-9 && inner.y >= outer.y - 1e-9 && inner.x + inner.w <= outer.x + outer.w + 1e-9 && inner.y + inner.h <= outer.y + outer.h + 1e-9;

describe("checkRanges", () => {
  it("gives no fault for good data and for data with no card", () => {
    expect(checkRanges(LEVELS)).toEqual([]);
    expect(checkRanges(EMPTY)).toEqual([]);
    expect(checkRanges({ measures: [], cards: [{ name: "A", ranges: [] }] })).toEqual([]);
  });

  it("tells a number that is not finite", () => {
    expect(faultsOf(one({ low: Number.NaN, high: 1 }))).toEqual([["number", "cards[0].ranges[0].low"]]);
    expect(faultsOf(one({ low: 0, mid: Number.POSITIVE_INFINITY, high: 1 }))).toEqual([["number", "cards[0].ranges[0].mid"]]);
    expect(faultsOf({ measures: [{ name: "M", floor: Number.NaN, span: [0, Number.NaN] }], cards: [] })).toEqual([
      ["number", "measures[0].floor"],
      ["number", "measures[0].span[1]"],
    ]);
  });

  it("tells values of a range that are not in order", () => {
    expect(faultsOf(one({ low: 2, mid: 1, high: 3 }))).toEqual([["order", "cards[0].ranges[0]"]]);
    expect(faultsOf(one({ low: 1, mid: 4, high: 3 }))).toEqual([["order", "cards[0].ranges[0]"]]);
    expect(faultsOf(one({ low: 3, high: 2 }))).toEqual([["order", "cards[0].ranges[0]"]]);
    expect(faultsOf({ measures: [{ name: "M", span: [5, 1] }], cards: [] })).toEqual([["order", "measures[0].span"]]);
    // Equal values are in order.
    expect(faultsOf(one({ low: 2, mid: 2, high: 2 }))).toEqual([]);
  });

  it("tells a part with no name, and two cards or two measures with one name", () => {
    expect(
      faultsOf({
        measures: [{ name: "M" }, { name: "M" }, { name: " " }],
        cards: [
          { name: "A", tag: { name: "", value: "1" }, facts: [{ name: " ", value: "2" }], ranges: [undefined, undefined, undefined] },
          { name: "A", ranges: [undefined, undefined, undefined] },
          { name: "", ranges: [undefined, undefined, undefined] },
        ],
      }),
    ).toEqual([
      ["name", "measures[1].name"],
      ["name", "measures[2].name"],
      ["name", "cards[0].tag.name"],
      ["name", "cards[0].facts[0].name"],
      ["name", "cards[1].name"],
      ["name", "cards[2].name"],
    ]);
  });

  it("tells a card that does not have one range for each measure", () => {
    expect(faultsOf({ measures: [{ name: "M" }, { name: "N" }], cards: [{ name: "A", ranges: [undefined] }] })).toEqual([["count", "cards[0].ranges"]]);
  });

  it("uses only the codes of the list", () => {
    const faults = checkRanges({ measures: [{ name: "" }, { name: "" }], cards: [{ name: "", ranges: [{ low: 2, high: Number.NaN }] }] });
    expect(faults.length).toBeGreaterThan(0);
    for (const fault of faults) expect(RANGE_FAULT_CODES).toContain(fault.code);
  });

  it("gives no fault for each data of the generator of these tests", () => {
    fc.assert(
      fc.property(anyCards, (data) => {
        expect(checkRanges(data)).toEqual([]);
      }),
    );
  });
});

describe("rangeAxes", () => {
  it("gives one axis for each measure, from the lowest value of each card to the highest", () => {
    expect(rangeAxes(LEVELS)).toEqual([
      { min: 0, max: 600, step: 200, ticks: [0, 200, 400, 600] },
      { min: 0, max: 30, step: 10, ticks: [0, 10, 20, 30] },
    ]);
  });

  it("covers the span of a measure, also with no card", () => {
    expect(rangeAxes({ measures: [{ name: "M", span: [0, 1000] }], cards: [] })[0]).toMatchObject({ min: 0, max: 1000 });
    expect(rangeAxes({ measures: [{ name: "M", span: [0, 1000] }], cards: [{ name: "A", ranges: [{ low: 5, high: 2000 }] }] })[0]).toMatchObject({ min: 0, max: 2000 });
  });

  it("gives a measure with the scale log a log axis, and the smallest value of a card has a place that is not 0", () => {
    const scale = "log";
    const data = { ...LEVELS, measures: [{ name: "Wait", floor: 0, scale }, { name: "Run", floor: 0, scale }] } as const;
    const [wait, run] = rangeAxes(data);
    // The wait starts at 0, thus its axis is a symmetric log. Its smallest value is the middle value 1 of L0.
    expect(wait).toMatchObject({ min: 0, max: 1000, log: 1, ticks: [0, 10, 100, 1000] });
    expect(run).toMatchObject({ min: 0.2, max: 50, log: 0, ticks: [1, 10] });
    const strip = rangeStrip(data, 0, 304, [wait!, run!]);
    // The place of 1 is log(2) / log(1001) of the track of 300 pixels.
    expect(strip.rows[0]?.bar?.mid).toBeCloseTo(RANGE_INSET.left + (Math.log(2) / Math.log(1001)) * 300);
    expect(strip.rows[1]?.ticks.map((tick) => tick.text)).toEqual(["1", "10"]);
  });

  it("gives a measure with the scale log and no value the axis from 0 to 1, and one with only 0 an axis with the 0", () => {
    const measures = [{ name: "M", scale: "log", floor: 0 }] as const;
    expect(rangeAxes({ measures, cards: [] })[0]).toMatchObject({ min: 0, max: 1 });
    expect(rangeAxes({ measures, cards: [{ name: "A", ranges: [{ low: 0, high: 0 }] }] })[0]).toMatchObject({ min: 0, max: 1 });
  });

  it("gives a measure with no value an axis from 0 to 1", () => {
    expect(rangeAxes({ measures: [{ name: "M" }], cards: [{ name: "A", ranges: [undefined] }] })[0]).toMatchObject({ min: 0, max: 1 });
  });

  it("gives an axis that has each value of each card", () => {
    fc.assert(
      fc.property(anyCards, fc.integer({ min: 1, max: 8 }), (data, count) => {
        const axes = rangeAxes(data, count);
        expect(axes.length).toBe(data.measures.length);
        data.cards.forEach((card) => {
          card.ranges.forEach((range, at) => {
            const axis = axes[at];
            if (range === undefined || axis === undefined) return;
            // A value that is a multiple of the step with a small error is a multiple. Thus an end can miss a value by that error.
            expect(axis.min).toBeLessThanOrEqual(range.low + axis.step * 1e-6);
            expect(axis.max).toBeGreaterThanOrEqual(range.high - axis.step * 1e-6);
          });
        });
      }),
    );
  });
});

describe("rangeFormat", () => {
  it("gives the decimals that a value needs by default, and the function of the page when it has one", () => {
    const text = rangeFormat(LEVELS);
    expect([text(1, 0), text(600, 0), text(0.5, 1), text(4.5, 1)]).toEqual(["1", "600", "0.5", "4.5"]);
    expect(rangeFormat(LEVELS, { value: (value, measure) => `${String(value)} ${measure === 0 ? "s" : "min"}` })(2, 1)).toBe("2 min");
  });
});

describe("the texts of range cards", () => {
  it("gives the texts of each card", () => {
    const texts = rangeCardTexts(LEVELS);
    expect(texts.map((card) => card.rank)).toEqual(["1 of 4", "2 of 4", "3 of 4", "4 of 4"]);
    expect(texts[0]).toEqual({
      name: "L0 quick",
      rank: "1 of 4",
      tag: { name: "Share", value: "61%" },
      note: "Under 30 s and under 512 MB.",
      facts: [{ name: "Items", value: "341" }],
      ranges: [
        { low: "0", mid: "1", high: "4" },
        { low: "0.2", mid: "0.5", high: "0.9" },
      ],
    });
    expect(texts[2]?.ranges[1]).toBeUndefined();
    expect(texts[3]?.ranges[0]).toEqual({ low: "60", mid: undefined, high: "600" });
    expect(texts[1]?.facts).toEqual([]);
  });

  it("gives the text of the values of a range", () => {
    const texts = rangeCardTexts(LEVELS);
    expect(rangeValuesText(texts[0]?.ranges[0])).toBe("p10 0, p50 1, p90 4");
    expect(rangeValuesText(texts[3]?.ranges[0])).toBe("p10 60, p90 600");
    expect(rangeValuesText(undefined)).toBe("No data");
  });

  it("gives one card as one text, with no note", () => {
    const texts = rangeCardTexts(LEVELS);
    const [first, , third] = texts;
    expect(first === undefined ? "" : rangeCardText(LEVELS, first)).toBe("1 of 4. L0 quick. Wait: p10 0, p50 1, p90 4. Run: p10 0.2, p50 0.5, p90 0.9. Share: 61%. Items: 341.");
    expect(third === undefined ? "" : rangeCardText(LEVELS, third)).toBe("3 of 4. L2 batch. Wait: p10 30, p50 90, p90 300. Run: No data. Items: 52.");
  });

  it("gives the chart as one text: the count, and the least and the largest middle value of each measure", () => {
    expect(rangeText(LEVELS)).toBe("4 cards. Wait p50 from 1 (L0 quick) to 90 (L2 batch). Run p50 from 0.5 (L0 quick) to 12 (L3 heavy).");
    expect(rangeText({ ...LEVELS, cards: LEVELS.cards.slice(0, 1) })).toBe("1 card. Wait p50 1 (L0 quick). Run p50 0.5 (L0 quick).");
    expect(rangeText(LEVELS, { value: (value) => `${String(value)} s` })).toBe("4 cards. Wait p50 from 1 s (L0 quick) to 90 s (L2 batch). Run p50 from 0.5 s (L0 quick) to 12 s (L3 heavy).");
    expect(rangeText(EMPTY)).toBe("No card.");
  });

  it("compares the high values of a measure with no middle value, and leaves out a measure with no data", () => {
    const data: RangeCards = {
      measures: [{ name: "Wait" }, { name: "Run" }],
      cards: [
        { name: "A", ranges: [{ low: 1, high: 5 }, undefined] },
        { name: "B", ranges: [{ low: 2, high: 3 }, undefined] },
      ],
    };
    expect(rangeText(data)).toBe("2 cards. Wait p90 from 3 (B) to 5 (A).");
  });

  it("gives the table: the values of each measure, then one column for each name of a fact", () => {
    expect(rangeTable(LEVELS)).toEqual({
      head: ["Card", "Wait p10", "Wait p50", "Wait p90", "Run p10", "Run p50", "Run p90", "Share", "Items"],
      rows: [
        ["L0 quick", "0", "1", "4", "0.2", "0.5", "0.9", "61%", "341"],
        ["L1 short", "2", "12", "40", "1", "2", "4.5", "24%", ""],
        ["L2 batch", "30", "90", "300", "", "", "", "", "52"],
        ["L3 heavy", "60", "", "600", "5", "12", "30", "3%", ""],
      ],
    });
  });

  it("gives no column of the middle value to a measure with no middle value", () => {
    expect(rangeTable(one({ low: 1, high: 2 }))).toEqual({ head: ["Card", "M p10", "M p90"], rows: [["A", "1", "2"]] });
  });
});

describe("rangeBar", () => {
  const axis = { min: 0, max: 100, step: 50, ticks: [0, 50, 100] };
  const track = { x: 10, y: 4, w: 200, h: 10 };

  it("gives the bar from the low value to the high value, and the place of the middle value", () => {
    expect(rangeBar({ low: 10, mid: 50, high: 90 }, axis, track)).toEqual({ bar: { x: 30, y: 4, w: 160, h: 10 }, mid: 110 });
    expect(rangeBar({ low: 0, high: 100 }, axis, track)).toEqual({ bar: { x: 10, y: 4, w: 200, h: 10 }, mid: undefined });
  });

  it("gives a range with equal values a bar of the least width at its value, in the track", () => {
    const { least } = RANGE_MEASURES;
    expect(rangeBar({ low: 50, mid: 50, high: 50 }, axis, track)).toEqual({ bar: { x: 110 - least / 2, y: 4, w: least, h: 10 }, mid: 110 });
    expect(rangeBar({ low: 100, high: 100 }, axis, track)?.bar).toEqual({ x: 210 - least, y: 4, w: least, h: 10 });
    expect(rangeBar({ low: 0, high: 0 }, axis, track)?.bar).toEqual({ x: 10, y: 4, w: least, h: 10 });
  });

  it("puts a value out of the axis at the nearest end, and gives no bar with no data or no track", () => {
    expect(rangeBar({ low: -50, high: 150 }, axis, track)?.bar).toEqual(track);
    expect(rangeBar(undefined, axis, track)).toBeUndefined();
    expect(rangeBar({ low: 1, high: 2 }, axis, { ...track, w: 0 })).toBeUndefined();
  });

  it("gives a bar in the track that has its middle value", () => {
    fc.assert(
      fc.property(anyRange, fc.integer({ min: 1, max: 1200 }), (range, width) => {
        const ends = rangeAxes({ measures: [{ name: "M" }], cards: [{ name: "A", ranges: [range] }] })[0] ?? axis;
        const box = { x: 2, y: 0, w: width, h: 10 };
        const shown = rangeBar(range, ends, box);
        expect(shown).toBeDefined();
        if (shown === undefined) return;
        expect(inside(shown.bar, box)).toBe(true);
        expect(shown.bar.w).toBeGreaterThanOrEqual(Math.min(RANGE_MEASURES.least, width) - 1e-9);
        if (shown.mid !== undefined) {
          expect(shown.mid).toBeGreaterThanOrEqual(shown.bar.x - 1e-6);
          expect(shown.mid).toBeLessThanOrEqual(shown.bar.x + shown.bar.w + 1e-6);
        }
      }),
    );
  });
});

describe("rangeStrip", () => {
  const { line, gap, bar, ticks, space } = RANGE_MEASURES;
  const row = line + gap + bar + gap + ticks;

  it("gives the height of the picture of a card from the count of its measures", () => {
    expect(rangeStripHeight(0)).toBe(0);
    expect(rangeStripHeight(1)).toBe(row);
    expect(rangeStripHeight(2)).toBe(2 * row + space);
    expect(rangeStripHeight(2, { top: 4, bottom: 6 })).toBe(2 * row + space + 10);
  });

  it("gives one row for each measure, with the bar of the card on the axes of the chart", () => {
    const axes = rangeAxes(LEVELS);
    const strip = rangeStrip(LEVELS, 1, 300, axes);
    expect(strip.size).toEqual({ width: 300, height: 2 * row + space });
    const [wait, run] = strip.rows;
    const track = { x: RANGE_INSET.left, y: line + gap, w: 300 - RANGE_INSET.left - RANGE_INSET.right, h: bar };
    expect(wait?.top).toBe(0);
    expect(wait?.track).toEqual(track);
    expect(run?.top).toBe(row + space);
    expect(run?.track).toEqual({ ...track, y: row + space + line + gap });
    expect(wait?.tickY).toBe(line + gap + bar + gap + ticks / 2);
    // The wait of L1 goes from 2 to 40 on an axis from 0 to 600, with its middle value at 12.
    expect(wait?.bar?.bar.x).toBeCloseTo(track.x + (2 / 600) * track.w);
    expect(wait?.bar?.bar.w).toBeCloseTo((38 / 600) * track.w);
    expect(wait?.bar?.mid).toBeCloseTo(track.x + (12 / 600) * track.w);
    expect(wait?.ticks.map((tick) => tick.text)).toEqual(["0", "200", "400", "600"]);
    expect(run?.ticks.map((tick) => tick.text)).toEqual(["0", "10", "20", "30"]);
    // L2 has no data for the run.
    expect(rangeStrip(LEVELS, 2, 300, axes).rows[1]?.bar).toBeUndefined();
  });

  it("gives the texts of the ticks with the function of the page", () => {
    const strip = rangeStrip(LEVELS, 0, 300, rangeAxes(LEVELS), { format: { value: (value, measure) => `${String(value)}${measure === 0 ? " s" : " min"}` } });
    expect(strip.rows[0]?.ticks.map((tick) => tick.text)).toEqual(["0 s", "200 s", "400 s", "600 s"]);
    expect(strip.rows[1]?.ticks[1]?.text).toBe("10 min");
  });

  it("gives a picture with no width no bar and no tick", () => {
    const strip = rangeStrip(LEVELS, 0, 0, rangeAxes(LEVELS));
    expect(strip.rows.map((item) => [item.bar, item.ticks])).toEqual([
      [undefined, []],
      [undefined, []],
    ]);
  });

  it("gives rows that do not touch, with each bar and each tick in the picture", () => {
    fc.assert(
      fc.property(anyCards, fc.integer({ min: 0, max: 1200 }), fc.nat(), (data, width, pick) => {
        const axes = rangeAxes(data);
        const card = data.cards.length === 0 ? 0 : pick % data.cards.length;
        const strip = rangeStrip(data, card, width, axes);
        const picture = { x: 0, y: 0, w: strip.size.width, h: strip.size.height };
        expect(strip.rows.length).toBe(data.measures.length);
        strip.rows.forEach((item, at) => {
          expect(item.measure).toBe(at);
          expect(inside({ x: item.track.x, y: item.top, w: item.track.w, h: row }, picture)).toBe(true);
          const before = strip.rows[at - 1];
          if (before !== undefined) expect(item.top).toBeGreaterThanOrEqual(before.top + row + space);
          const range = data.cards[card]?.ranges[at];
          expect(item.bar === undefined).toBe(range === undefined || item.track.w <= 0);
          if (item.bar !== undefined) expect(inside(item.bar.bar, item.track)).toBe(true);
          for (const tick of item.ticks) {
            expect(tick.at).toBeGreaterThanOrEqual(item.track.x - 1e-9);
            expect(tick.at).toBeLessThanOrEqual(item.track.x + item.track.w + 1e-9);
          }
        });
      }),
    );
  });
});

describe("the example of the README", () => {
  it("gives the texts that the README tells", () => {
    const data: RangeCards = {
      measures: [
        { name: "Wait", floor: 0 },
        { name: "Run", floor: 0 },
      ],
      cards: [
        {
          name: "Quick",
          tag: { name: "Share", value: "61%" },
          note: "Under 30 s.",
          ranges: [
            { low: 0, mid: 1, high: 4 },
            { low: 0.2, mid: 0.5, high: 0.9 },
          ],
        },
        { name: "Batch", facts: [{ name: "Jobs", value: "52" }], ranges: [{ low: 30, mid: 90, high: 300 }, undefined] },
      ],
    };
    const format = { value: (value: number) => `${String(value)} s` };
    expect(checkRanges(data)).toEqual([]);
    expect(rangeText(data, format)).toBe("2 cards. Wait p50 from 1 s (Quick) to 90 s (Batch). Run p50 0.5 s (Quick).");
    expect(rangeTable(data, format).rows[1]).toEqual(["Batch", "30 s", "90 s", "300 s", "", "", "", "", "52"]);
  });
});

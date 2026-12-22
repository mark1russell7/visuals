import { seedOf } from "@mark1russell7/rigor-generators";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkLanes, lanesBars, lanesFormat, lanesPicture } from "./lanes-model.ts";
import { LANES_NO_SERIES, lanesOfSpans, type SpanRows } from "./lanes-shape.ts";

const RUNS = { seed: seedOf("charts/lanes-shape"), numRuns: 300 } as const;

const DAY = 86_400_000;

/** A row of the shape `lanes`, with times that a date can have. A small set of lanes gives lanes with many rows. */
const rowArbitrary = fc
  .record(
    {
      lane: fc.oneof(fc.constantFrom("Hall", "Room", "__proto__", "constructor", "Yard"), fc.string({ minLength: 1 }).filter((name) => name.trim() !== "")),
      start: fc.integer({ min: -400 * DAY, max: 400 * DAY }),
      length: fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 30 * DAY })),
      label: fc.option(fc.string({ minLength: 1 }).filter((text) => text.trim() !== ""), { nil: undefined }),
    },
    { requiredKeys: ["lane", "start", "length"] },
  )
  .map(({ lane, start, length, label }) => ({ lane, start, end: start + length, ...(label === undefined ? {} : { label }) }));

/** This function gives the rows as the check of the shape gives them. A test of the map thus has the data that a host gives. */
function checked(spans: readonly unknown[]): SpanRows {
  const result = checkShape(shapeById("lanes")!, { spans });
  if (result.tag !== "ok") throw new Error("The shape does not accept the rows.");
  return result.value as unknown as SpanRows;
}

describe("lanesOfSpans", () => {
  it("gives one bar to each row, in the lane of the row", () => {
    fc.assert(
      fc.property(fc.array(rowArbitrary, { minLength: 1, maxLength: 40 }), (rows) => {
        const data = checked(rows);
        const { lanes, rows: order } = lanesOfSpans(data);
        expect(checkLanes(lanes)).toEqual([]);
        const bars = lanes.lanes.flatMap((lane) => lane.bars.map((bar) => ({ lane: lane.name, bar })));
        // Each row has one bar, and each bar has one row.
        expect([...order].sort((a, b) => a - b)).toEqual(data.spans.map((_, row) => row));
        expect(bars).toHaveLength(data.spans.length);
        bars.forEach(({ lane, bar }, index) => {
          const span = data.spans[order[index]!]!;
          expect([lane, bar.start, bar.end]).toEqual([span.lane, span.start, span.end]);
          if (span.label !== undefined) expect(bar.name).toBe(span.label);
        });
        expect(new Set(lanes.lanes.map((lane) => lane.name)).size).toBe(lanes.lanes.length);
      }),
      RUNS,
    );
  });

  it("gives a picture with one box for each row, in the plot of its lane", () => {
    fc.assert(
      fc.property(fc.array(rowArbitrary, { minLength: 1, maxLength: 24 }), fc.integer({ min: 200, max: 1400 }), (rows, width) => {
        const data = checked(rows);
        const { lanes, rows: order } = lanesOfSpans(data);
        // Each lane gets the same height, as the style sheet gives it.
        const picture = lanesPicture(lanes, { width, height: 50 + lanes.lanes.length * 160 });
        expect(picture.bars.map((bar) => order[bar.index]).sort((a, b) => a! - b!)).toEqual(data.spans.map((_, row) => row));
        for (const bar of picture.bars) {
          const span = data.spans[order[bar.index]!]!;
          expect(lanes.lanes[bar.lane]?.name).toBe(span.lane);
          const plot = picture.lanes[bar.lane]!.plot;
          expect(bar.box.y).toBeGreaterThanOrEqual(plot.y - 1e-6);
          expect(bar.box.y + bar.box.h).toBeLessThanOrEqual(plot.y + plot.h + 1e-6);
          expect(bar.box.h).toBeGreaterThan(0);
        }
      }),
      RUNS,
    );
  });

  it("keeps the lanes and the bars in the sequence of their rows", () => {
    const { lanes, rows } = lanesOfSpans({ spans: [{ lane: "B", start: 5, end: 6 }, { lane: "A", start: 0, end: 1, label: "  " }, { lane: "B", start: 1, end: 2, label: "Choir" }] });
    expect(lanes.lanes.map((lane) => [lane.name, lane.bars.map((bar) => bar.name)])).toEqual([
      ["B", ["Span 1", "Choir"]],
      ["A", ["Span 2"]],
    ]);
    expect(rows).toEqual([0, 2, 1]);
  });

  it("gives dates for the texts of the times, and ticks at full hours", () => {
    const at = (hour: number): number => Date.UTC(2026, 11, 5, hour);
    const { lanes } = lanesOfSpans({ spans: [{ lane: "Hall", start: at(9), end: at(11) }, { lane: "Hall", start: at(12), end: at(15) }] });
    expect(lanesBars(lanes)[0]).toMatchObject({ start: "Dec 5, 2026, 09:00 UTC", end: "Dec 5, 2026, 11:00 UTC" });
    expect(lanesFormat(lanes).x(at(9))).toBe("Dec 5, 2026, 09:00 UTC");
    const picture = lanesPicture(lanes, { width: 600, height: 250 });
    expect(picture.xTicks.map((tick) => tick.text)).toEqual(["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"]);
    // A size is a count of spans, so each tick of a lane is a whole number.
    expect(picture.lanes[0]!.yTicks.map((tick) => tick.text)).toEqual(["0", "1"]);
  });

  describe("with a series in the rows", () => {
    const span = (series?: string | null): SpanRows["spans"][number] => ({ lane: "A", start: 0, end: 1, series });
    /** This function gives the name of the group of each bar. The groups have the fixed sequence of the colors. */
    const groupsOf = (spans: SpanRows["spans"], series?: readonly string[]): readonly (string | undefined)[] => {
      const { lanes } = lanesOfSpans({ spans }, { series });
      return lanes.lanes.flatMap((lane) => lane.bars.map((bar) => lanes.groups?.[bar.group ?? -1]));
    };

    it("has no groups for rows with no series", () => {
      const { lanes } = lanesOfSpans({ spans: [span(), span(null), span(" ")] });
      expect(lanes.groups).toBeUndefined();
      expect(lanes.lanes[0]!.bars.every((bar) => bar.group === undefined)).toBe(true);
    });

    it("gives each series one group, and gives the rows with no series a group of their own", () => {
      const { lanes } = lanesOfSpans({ spans: [span("Failed"), span(), span("Done"), span("Failed")] });
      expect(lanes.groups).toEqual(["Failed", LANES_NO_SERIES, "Done"]);
      expect(groupsOf([span("Failed"), span(), span("Done"), span("Failed")])).toEqual(["Failed", LANES_NO_SERIES, "Done", "Failed"]);
      expect(checkLanes(lanes)).toEqual([]);
    });

    it("keeps the group of each series when a filter removes the rows of a different series", () => {
      const series = ["Done", "Failed", "Active"];
      const names = fc.array(fc.constantFrom(...series), { minLength: 1, maxLength: 20 });
      fc.assert(
        fc.property(names, fc.constantFrom(...series), (all, removed) => {
          const kept = all.filter((name) => name !== removed);
          const { lanes } = lanesOfSpans({ spans: kept.map((name) => span(name)) }, { series });
          expect(lanes.groups).toEqual(series);
          expect(lanes.lanes.flatMap((lane) => lane.bars.map((bar) => bar.group))).toEqual(kept.map((name) => series.indexOf(name)));
        }),
        RUNS,
      );
    });

    it("puts a series that the list does not have after the list, and gives a fault for more series than a chart has groups", () => {
      expect(lanesOfSpans({ spans: [span("New")] }, { series: ["Done"] }).lanes.groups).toEqual(["Done", "New"]);
      expect(checkLanes(lanesOfSpans({ spans: Array.from("abcdefghij", (name) => span(name)) }).lanes).map((fault) => fault.part)).toContain("groups");
    });
  });

  it("gives a fault of lanes for a row with a fault, and does not throw", () => {
    const faults = (row: unknown): readonly string[] => checkLanes(lanesOfSpans({ spans: [row] } as SpanRows).lanes).map((fault) => fault.part);
    expect(faults({ lane: "A", start: 0 })).toEqual(["lanes[0].bars[0].end"]);
    expect(faults({ lane: "A", start: 2, end: 1 })).toEqual(["lanes[0].bars[0].end"]);
    expect(faults({ lane: "A", start: 9e15, end: 9e15 })).toEqual(["lanes[0].bars[0].start", "lanes[0].bars[0].end"]);
    expect(faults({ start: 0, end: 1 })).toEqual(["lanes[0].name"]);
    expect(faults(null)).toEqual(["lanes[0].name", "lanes[0].bars[0].start", "lanes[0].bars[0].end"]);
  });
});

import type { Rect } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  LANES_FAULT_CODES,
  LANES_GAP,
  LANES_GROUP_LIMIT,
  LANES_INSET,
  LANES_WORDS,
  checkLanes,
  laneBarState,
  laneBarText,
  laneCapacity,
  laneLoad,
  laneOver,
  laneStack,
  lanesBarAt,
  lanesBars,
  lanesBases,
  lanesFormat,
  lanesHeads,
  lanesPicture,
  lanesTable,
  lanesText,
  type Lane,
  type LaneBar,
  type Lanes,
  type LanesBases,
  type LanesFaultCode,
  type LanesWords,
} from "./lanes-model.ts";

/** One lane with a capacity of 16. At the time 10, one bar ended, two bars run and one bar is planned. */
const MEMORY: Lane = {
  name: "Memory",
  capacity: 16,
  bars: [
    { name: "A", start: 0, end: 6, size: 4 },
    { name: "B", start: 2, end: 14, size: 8, group: 1 },
    { name: "C", start: 8, end: 18, size: 6 },
    { name: "D", start: 12, end: 20, size: 4, planned: true, group: 1 },
  ],
};

const LANES: Lanes = { groups: ["Build", "Test"], now: 10, from: 0, to: 20, lanes: [MEMORY] };

/** A chart with no lane. */
const EMPTY: Lanes = { lanes: [] };

/** A picture with a plot of 400 by 200 for one lane. */
const SIZE = { width: 452, height: 250 };

/** This function gives lanes with one lane of bars. */
const one = (bars: readonly LaneBar[], more: Partial<Lanes> = {}): Lanes => ({ ...more, lanes: [{ name: "Lane", bars }] });

/** This function gives a bar with a name. */
const bar = (start: number, end: number, more: Partial<LaneBar> = {}): LaneBar => ({ name: "Bar", start, end, ...more });

/** This function gives the codes of the faults of lanes, with the part of each fault. */
const faultsOf = (lanes: Lanes): readonly (readonly [LanesFaultCode, string])[] => checkLanes(lanes).map((fault) => [fault.code, fault.part] as const);

/** This function removes the error of a sum of binary numbers from a box. */
const near = (box: Rect): Rect => ({ x: Math.round(box.x * 1e6) / 1e6, y: Math.round(box.y * 1e6) / 1e6, w: Math.round(box.w * 1e6) / 1e6, h: Math.round(box.h * 1e6) / 1e6 });

/** The bars of a lane with no fault. Each time and each size has two binary decimals or fewer, so a sum of them has no error. */
const anyBars: fc.Arbitrary<readonly LaneBar[]> = fc
  .array(
    fc.record({
      start: fc.integer({ min: 0, max: 200 }),
      length: fc.integer({ min: 0, max: 80 }),
      size: fc.option(fc.integer({ min: 1, max: 32 }), { nil: undefined }),
      planned: fc.boolean(),
      group: fc.integer({ min: 0, max: LANES_GROUP_LIMIT - 1 }),
    }),
    { maxLength: 12 },
  )
  .map((bars) => bars.map((item, at) => ({ name: `Bar ${String(at)}`, start: item.start / 4, end: (item.start + item.length) / 4, size: item.size === undefined ? undefined : item.size / 4, planned: item.planned, group: item.group })));

/** Lanes with no fault: one to three lanes, with or without a capacity, the time of the present and a range of the time. */
const anyLanes: fc.Arbitrary<Lanes> = fc
  .record({
    lanes: fc.array(fc.record({ capacity: fc.option(fc.integer({ min: 1, max: 64 }), { nil: undefined }), bars: anyBars }), { minLength: 1, maxLength: 3 }),
    now: fc.option(fc.integer({ min: -10, max: 80 }), { nil: undefined }),
    range: fc.option(fc.tuple(fc.integer({ min: -10, max: 40 }), fc.integer({ min: 1, max: 60 })), { nil: undefined }),
  })
  .map(({ lanes, now, range }) => ({
    groups: Array.from({ length: LANES_GROUP_LIMIT }, (_, at) => `Group ${String(at)}`),
    now,
    from: range?.[0],
    to: range === undefined ? undefined : range[0] + range[1],
    lanes: lanes.map((lane, at) => ({ name: `Lane ${String(at)}`, capacity: lane.capacity, bars: lane.bars })),
  }));

describe("checkLanes", () => {
  it("gives no fault for lanes with the correct values", () => {
    expect(checkLanes(LANES)).toEqual([]);
    expect(checkLanes(one([bar(3, 3), bar(-2, 5, { size: 0.5 })]))).toEqual([]);
  });

  it("gives no fault for a chart with no lane, and for a lane with no bar", () => {
    expect(checkLanes(EMPTY)).toEqual([]);
    expect(checkLanes(one([], { groups: [] }))).toEqual([]);
  });

  it("tells each number that is not finite, and gives no second fault for it", () => {
    expect(
      faultsOf({
        now: Number.NaN,
        from: -Infinity,
        to: 4,
        lanes: [{ name: "Lane", capacity: Number.NaN, bars: [bar(Number.NaN, 2, { size: Infinity }), bar(1, Infinity)] }],
      }),
    ).toEqual([
      ["number", "now"],
      ["number", "from"],
      ["number", "lanes[0].capacity"],
      ["number", "lanes[0].bars[0].start"],
      ["number", "lanes[0].bars[0].size"],
      ["number", "lanes[0].bars[1].end"],
    ]);
    expect(faultsOf({ to: Number.NaN, lanes: [] })).toEqual([["number", "to"]]);
  });

  it("tells a range of the time that has no length", () => {
    expect(checkLanes({ from: 5, to: 5, lanes: [] })).toEqual([{ code: "order", part: "to", message: "to is not more than from: 5 after 5" }]);
    expect(faultsOf({ from: 5, to: 4, lanes: [] })).toEqual([["order", "to"]]);
    expect(checkLanes({ from: 5, to: 6, lanes: [] })).toEqual([]);
    expect(checkLanes({ to: 0, lanes: [] })).toEqual([]);
  });

  it("tells a bar with an end before its start", () => {
    expect(checkLanes(one([bar(4, 3)]))).toEqual([{ code: "order", part: "lanes[0].bars[0].end", message: "lanes[0].bars[0].end is before its start: 3 after 4" }]);
  });

  it("tells a size and a capacity that are not more than 0", () => {
    expect(checkLanes(one([bar(0, 1, { size: 0 })]))).toEqual([{ code: "size", part: "lanes[0].bars[0].size", message: "lanes[0].bars[0].size is not more than 0: 0" }]);
    expect(faultsOf({ lanes: [{ name: "Lane", capacity: -2, bars: [bar(0, 1, { size: -1 })] }] })).toEqual([
      ["size", "lanes[0].capacity"],
      ["size", "lanes[0].bars[0].size"],
    ]);
  });

  it("tells a part with no name, and a lane or a group with the name of a part before it", () => {
    expect(checkLanes({ lanes: [{ name: " ", bars: [] }] })).toEqual([{ code: "name", part: "lanes[0].name", message: "lanes[0].name is empty" }]);
    expect(faultsOf(one([bar(0, 1, { name: "" })]))).toEqual([["name", "lanes[0].bars[0].name"]]);
    expect(
      checkLanes({
        lanes: [
          { name: "A", bars: [] },
          { name: "B", bars: [] },
          { name: "A", bars: [] },
        ],
      }),
    ).toEqual([{ code: "name", part: "lanes[2].name", message: "lanes[2].name is the name of an earlier part: A" }]);
    expect(faultsOf({ groups: ["A", "", "A"], lanes: [] })).toEqual([
      ["name", "groups[1]"],
      ["name", "groups[2]"],
    ]);
  });

  it("gives no fault for two bars with one name", () => {
    expect(checkLanes(one([bar(0, 1), bar(2, 3)]))).toEqual([]);
  });

  it("tells a group of a bar that is not the index of a group", () => {
    expect(checkLanes(one([bar(0, 1, { group: 1 })]))).toEqual([{ code: "group", part: "lanes[0].bars[0].group", message: "lanes[0].bars[0].group is not the index of a group: 1" }]);
    expect(checkLanes(one([bar(0, 1, { group: 0 })]))).toEqual([]);
    expect(faultsOf(one([bar(0, 1, { group: 1 }), bar(0, 1, { group: 2 }), bar(0, 1, { group: -1 }), bar(0, 1, { group: 0.5 }), bar(0, 1, { group: Number.NaN })], { groups: ["A", "B"] }))).toEqual([
      ["group", "lanes[0].bars[1].group"],
      ["group", "lanes[0].bars[2].group"],
      ["group", "lanes[0].bars[3].group"],
      ["group", "lanes[0].bars[4].group"],
    ]);
  });

  it("tells a chart with too many groups", () => {
    const groups = Array.from({ length: LANES_GROUP_LIMIT + 1 }, (_, at) => `Group ${String(at)}`);
    expect(checkLanes({ groups, lanes: [] })).toEqual([{ code: "group", part: "groups", message: "the chart has 10 groups, and a chart has 9 groups or fewer" }]);
    expect(checkLanes({ groups: groups.slice(0, LANES_GROUP_LIMIT), lanes: [] })).toEqual([]);
  });

  it("uses only the codes of the list", () => {
    const bad: Lanes = { groups: [""], from: 2, to: 1, lanes: [{ name: "Lane", capacity: 0, bars: [bar(Number.NaN, 1, { group: 3 })] }] };
    const codes = new Set(checkLanes(bad).map((fault) => fault.code));
    expect([...codes].sort()).toEqual([...LANES_FAULT_CODES].sort());
  });

  it("gives no fault for each chart of the generator of these tests", () => {
    fc.assert(
      fc.property(anyLanes, (lanes) => {
        expect(checkLanes(lanes)).toEqual([]);
      }),
    );
  });
});

describe("laneBarState", () => {
  it("gives the state of a bar at a time", () => {
    expect(MEMORY.bars.map((item) => laneBarState(item, 10))).toEqual(["done", "running", "running", "planned"]);
  });

  it("tells that a bar is done at its end, and that it runs before its start", () => {
    expect(laneBarState(bar(2, 6), 6)).toBe("done");
    expect(laneBarState(bar(2, 6), 5.9)).toBe("running");
    expect(laneBarState(bar(2, 6), 0)).toBe("running");
  });

  it("gives no state for a bar that is not planned, when the chart has no time of the present", () => {
    expect(laneBarState(bar(2, 6), undefined)).toBeUndefined();
    expect(laneBarState(bar(2, 6, { planned: false }), undefined)).toBeUndefined();
    expect(laneBarState(bar(2, 6, { planned: true }), undefined)).toBe("planned");
    expect(laneBarState(bar(2, 6, { planned: true }), 100)).toBe("planned");
  });
});

describe("laneStack", () => {
  it("gives each bar the lowest base where it touches no bar of the same time", () => {
    expect(laneStack(MEMORY.bars)).toEqual([0, 4, 12, 0]);
  });

  it("gives no base for no bar, and the base 0 for bars of different times", () => {
    expect(laneStack([])).toEqual([]);
    expect(laneStack([bar(0, 2), bar(2, 4), bar(4, 6)])).toEqual([0, 0, 0]);
  });

  it("uses the size 1 for a bar with no size", () => {
    expect(laneStack([bar(0, 4), bar(1, 5), bar(2, 6)])).toEqual([0, 1, 2]);
  });

  it("puts a bar in a hole of its size between two bars", () => {
    // The first bar ends, and the third bar starts in its place, below the second bar.
    expect(laneStack([bar(0, 2, { size: 3 }), bar(1, 9, { size: 2 }), bar(3, 5, { size: 3 }), bar(3, 5, { size: 4 })])).toEqual([0, 3, 0, 5]);
  });

  it("puts a bar in a hole of its size, also when the sum of the sizes has a small error", () => {
    // The hole is from 0.1 to 0.3. In binary numbers, 0.1 plus 0.2 is more than 0.3.
    expect(laneStack([bar(0, 2, { size: 0.3 }), bar(0, 9), bar(3, 9, { size: 0.1 }), bar(4, 5, { size: 0.2 })])).toEqual([0, 0.3, 0, 0.1]);
  });

  it("gives the bases of the bars that are not planned first, in the sequence of their starts", () => {
    const planned = bar(0, 9, { size: 2, planned: true });
    expect(laneStack([planned, bar(4, 6), bar(1, 5)])).toEqual([2, 1, 0]);
  });

  it("puts a bar with no length above the bars of its time", () => {
    expect(laneStack([bar(0, 4, { size: 2 }), bar(2, 2), bar(4, 4)])).toEqual([0, 2, 0]);
  });

  it("gives bars of one time bases that do not touch", () => {
    fc.assert(
      fc.property(anyBars, (bars) => {
        const bases = laneStack(bars);
        expect(bases).toHaveLength(bars.length);
        bars.forEach((a, at) => {
          const base = bases[at] ?? Number.NaN;
          expect(base).toBeGreaterThanOrEqual(0);
          bars.slice(0, at).forEach((b, other) => {
            if (!(a.start < b.end && b.start < a.end)) return;
            const below = bases[other] ?? Number.NaN;
            expect(base >= below + (b.size ?? 1) || below >= base + (a.size ?? 1)).toBe(true);
          });
        });
      }),
    );
  });

  it("does not move a bar that is not planned when the plan changes", () => {
    fc.assert(
      fc.property(anyBars, (bars) => {
        const bases = laneStack(bars);
        const real = bars.flatMap((item, at) => (item.planned === true ? [] : [{ item, base: bases[at] }]));
        expect(laneStack(real.map((part) => part.item))).toEqual(real.map((part) => part.base));
      }),
    );
  });
});

describe("laneLoad", () => {
  it("gives the sum of the sizes of the bars of a time", () => {
    expect([0, 2, 6, 8, 10, 12, 14, 18].map((time) => laneLoad(MEMORY.bars, time))).toEqual([4, 12, 8, 14, 14, 18, 10, 4]);
  });

  it("counts a bar from its start, and not at its end", () => {
    expect(laneLoad([bar(2, 6)], 2)).toBe(1);
    expect(laneLoad([bar(2, 6)], 6)).toBe(0);
    expect(laneLoad([bar(2, 6)], 1)).toBe(0);
    expect(laneLoad([], 1)).toBe(0);
  });

  it("is not more than the top of the bars of that time", () => {
    fc.assert(
      fc.property(anyBars, fc.integer({ min: 0, max: 280 }), (bars, at) => {
        const time = at / 4;
        const bases = laneStack(bars);
        const tops = bars.map((item, index) => (item.start <= time && time < item.end ? (bases[index] ?? 0) + (item.size ?? 1) : 0));
        expect(laneLoad(bars, time)).toBeLessThanOrEqual(Math.max(0, ...tops));
      }),
    );
  });
});

describe("laneOver", () => {
  it("gives the spans with more load than the capacity, with the planned bars", () => {
    expect(laneOver(MEMORY)).toEqual([{ from: 12, to: 14 }]);
    expect(laneOver({ ...MEMORY, capacity: 18 })).toEqual([]);
  });

  it("gives no span for a lane with no capacity, and for a lane with no bar", () => {
    expect(laneOver({ name: "Lane", bars: MEMORY.bars })).toEqual([]);
    expect(laneOver({ name: "Lane", capacity: 1, bars: [] })).toEqual([]);
  });

  it("gives one span for two spans that touch, and two spans for a hole between them", () => {
    const bars = [bar(0, 4, { size: 2 }), bar(1, 2, { size: 2 }), bar(2, 3, { size: 3 })];
    expect(laneOver({ name: "Lane", capacity: 3, bars })).toEqual([{ from: 1, to: 3 }]);
    expect(laneOver({ name: "Lane", capacity: 3, bars: [...bars, bar(5, 6, { size: 4 })] })).toEqual([
      { from: 1, to: 3 },
      { from: 5, to: 6 },
    ]);
  });

  it("does not count the small error of a sum as a load above the capacity", () => {
    expect(laneOver({ name: "Lane", capacity: 0.3, bars: [bar(0, 2, { size: 0.1 }), bar(0, 2, { size: 0.2 })] })).toEqual([]);
  });

  it("gives spans in increasing order that do not touch, each with more load than the capacity", () => {
    fc.assert(
      fc.property(anyBars, fc.integer({ min: 1, max: 40 }), (bars, capacity) => {
        const spans = laneOver({ name: "Lane", capacity: capacity / 4, bars });
        spans.forEach((span, at) => {
          expect(span.to).toBeGreaterThan(span.from);
          expect(span.from).toBeGreaterThan(spans[at - 1]?.to ?? -Infinity);
          expect(laneLoad(bars, span.from)).toBeGreaterThan(capacity / 4);
          expect(laneLoad(bars, (span.from + span.to) / 2)).toBeGreaterThan(capacity / 4);
        });
        // The start of each bar that is in no span has a load that fits.
        for (const item of bars) {
          if (spans.some((span) => span.from <= item.start && item.start < span.to)) continue;
          expect(laneLoad(bars, item.start)).toBeLessThanOrEqual(capacity / 4);
        }
      }),
    );
  });
});

describe("lanesFormat", () => {
  it("gives texts with the decimals that a number needs", () => {
    const text = lanesFormat(one([bar(0, 2.5, { size: 0.25 })]));
    expect([text.x(2.5), text.x(2), text.y(0.25, 0), text.y(1, 0)]).toEqual(["2.5", "2", "0.25", "1"]);
  });

  it("uses the functions of the page", () => {
    const format = { x: (time: number): string => `t${String(time)}`, y: (size: number, lane: number): string => `${String(size)} of lane ${String(lane)}` };
    const text = lanesFormat(LANES, format);
    expect([text.x(3), text.y(4, 1)]).toEqual(["t3", "4 of lane 1"]);
    expect(lanesFormat(LANES, { x: format.x }).y(4, 0)).toBe("4");
    expect(lanesFormat(LANES, { y: format.y }).x(4)).toBe("4");
  });

  it("gives texts for a chart with no lane and for a lane that the chart does not have", () => {
    expect(lanesFormat(EMPTY).x(1.5)).toBe("1.5");
    expect(lanesFormat(EMPTY).y(1.5, 0)).toBe("1.5");
    expect(lanesFormat(LANES).y(2, 7)).toBe("2");
  });
});

describe("lanesBars", () => {
  it("gives the texts of each bar, in the sequence of the lanes", () => {
    expect(lanesBars(LANES)).toEqual([
      { lane: "Memory", name: "A", group: "Build", start: "0", end: "6", size: "4", state: "Done" },
      { lane: "Memory", name: "B", group: "Test", start: "2", end: "14", size: "8", state: "Running" },
      { lane: "Memory", name: "C", group: "Build", start: "8", end: "18", size: "6", state: "Running" },
      { lane: "Memory", name: "D", group: "Test", start: "12", end: "20", size: "4", state: "Planned" },
    ]);
  });

  it("gives no group for a chart with no groups, and no state for a chart with no time of the present", () => {
    expect(lanesBars(one([bar(1, 2), bar(3, 4, { planned: true })]))).toEqual([
      { lane: "Lane", name: "Bar", group: undefined, start: "1", end: "2", size: "1", state: undefined },
      { lane: "Lane", name: "Bar", group: undefined, start: "3", end: "4", size: "1", state: "Planned" },
    ]);
  });

  it("uses the functions and the words of the page", () => {
    const words: LanesWords = { ...LANES_WORDS, running: "En cours" };
    const format = { x: (time: number): string => `9:${String(time).padStart(2, "0")}`, y: (size: number, lane: number): string => `${String(size)} ${lane === 0 ? "GB" : "cores"}` };
    const lanes: Lanes = { now: 10, lanes: [MEMORY, { name: "Processors", bars: [bar(5, 30, { size: 2 })] }] };
    const bars = lanesBars(lanes, format, words);
    expect(bars[1]).toEqual({ lane: "Memory", name: "B", group: undefined, start: "9:02", end: "9:14", size: "8 GB", state: "En cours" });
    expect(bars[4]).toEqual({ lane: "Processors", name: "Bar", group: undefined, start: "9:05", end: "9:30", size: "2 cores", state: "En cours" });
  });
});

describe("laneBarText", () => {
  it("gives a bar as one text", () => {
    const bars = lanesBars(LANES);
    expect(bars.map((item) => laneBarText(item))).toEqual(["Memory. A: 4. Build. 0 to 6. Done.", "Memory. B: 8. Test. 2 to 14. Running.", "Memory. C: 6. Build. 8 to 18. Running.", "Memory. D: 4. Test. 12 to 20. Planned."]);
  });

  it("has no group and no state for a bar that does not have them", () => {
    expect(laneBarText(lanesBars(one([bar(1, 2)]))[0] ?? { lane: "", name: "", group: undefined, start: "", end: "", size: "", used: undefined, state: undefined })).toBe("Lane. Bar: 1. 1 to 2.");
  });

  it("uses the words of the page", () => {
    const words: LanesWords = { ...LANES_WORDS, item: (name, value) => `${name} = ${value}`, span: (from, to) => `${from}-${to}` };
    expect(laneBarText({ lane: "L", name: "N", group: "G", start: "1", end: "2", size: "3", used: undefined, state: "S" }, words)).toBe("L. N = 3. G. 1-2. S.");
  });
});

describe("lanesHeads and lanesText", () => {
  it("give the load of each lane at the time of the present, with its capacity", () => {
    expect(lanesHeads(LANES)).toEqual(["Memory: 14 of 16 now"]);
    expect(lanesText(LANES)).toBe("Memory: 14 of 16 now. 2 running. 1 planned.");
  });

  it("do not count a planned bar in the load", () => {
    expect(lanesHeads({ ...LANES, now: 13 })).toEqual(["Memory: 14 of 16 now"]);
    expect(lanesHeads({ ...LANES, now: 19 })).toEqual(["Memory: 0 of 16 now"]);
  });

  it("give the name of each lane, when the chart has no time of the present", () => {
    const lanes: Lanes = { lanes: [MEMORY, { name: "Processors", bars: [] }] };
    expect(lanesHeads(lanes)).toEqual(["Memory", "Processors"]);
    expect(lanesText(lanes)).toBe("Memory. 1 planned. Processors. 0 planned.");
  });

  it("give a head with no capacity for a lane that has none", () => {
    expect(lanesHeads(one([bar(0, 4, { size: 2 })], { now: 1 }))).toEqual(["Lane: 2 now"]);
  });

  it("use the functions and the words of the page", () => {
    const words: LanesWords = { ...LANES_WORDS, load: (name, load, capacity) => `${name} ${load}/${capacity ?? "?"}`, count: (count, state) => `${state} x${String(count)}` };
    const format = { y: (size: number): string => `${String(size)} GB` };
    expect(lanesHeads(LANES, format)).toEqual(["Memory: 14 GB of 16 GB now"]);
    expect(lanesText(LANES, format, words)).toBe("Memory 14 GB/16 GB. Running x2. Planned x1.");
  });

  it("give no text for a chart with no lane", () => {
    expect(lanesHeads(EMPTY)).toEqual([]);
    expect(lanesText(EMPTY)).toBe("");
  });
});

describe("lanesTable", () => {
  it("gives one row for each bar, with a column of the groups", () => {
    expect(lanesTable(LANES)).toEqual({
      head: ["Lane", "Bar", "Group", "Start", "End", "Size", "State"],
      rows: [
        ["Memory", "A", "Build", "0", "6", "4", "Done"],
        ["Memory", "B", "Test", "2", "14", "8", "Running"],
        ["Memory", "C", "Build", "8", "18", "6", "Running"],
        ["Memory", "D", "Test", "12", "20", "4", "Planned"],
      ],
    });
  });

  it("has no column of the groups for a chart with no groups, and an empty state for a bar with no state", () => {
    expect(lanesTable(one([bar(1, 2)]))).toEqual({ head: ["Lane", "Bar", "Start", "End", "Size", "State"], rows: [["Lane", "Bar", "1", "2", "1", ""]] });
  });

  it("gives a table with no row for a chart with no lane", () => {
    expect(lanesTable(EMPTY).rows).toEqual([]);
  });

  it("gives each row one text for each column", () => {
    fc.assert(
      fc.property(anyLanes, (lanes) => {
        const table = lanesTable(lanes);
        expect(table.rows).toHaveLength(lanes.lanes.reduce((count, lane) => count + lane.bars.length, 0));
        expect(lanesBars(lanes)).toHaveLength(table.rows.length);
        for (const row of table.rows) expect(row).toHaveLength(table.head.length);
      }),
    );
  });
});

describe("lanesPicture", () => {
  const picture = lanesPicture(LANES, SIZE);

  it("gives the plot of the lane in the space that the texts leave", () => {
    expect(picture.size).toEqual(SIZE);
    expect(picture.lanes.map((lane) => lane.plot)).toEqual([{ x: LANES_INSET.left, y: LANES_INSET.top, w: 400, h: 200 }]);
    expect(lanesPicture(LANES, SIZE, { inset: { left: 60 } }).lanes[0]?.plot).toEqual({ x: 60, y: 24, w: 380, h: 200 });
  });

  it("gives an axis of the time with the range of the chart, and an axis of the sizes from 0 to the top of the bars", () => {
    expect(picture.x).toEqual({ min: 0, max: 20, step: 5, ticks: [0, 5, 10, 15, 20] });
    expect(picture.lanes[0]?.y).toEqual({ min: 0, max: 20, step: 5, ticks: [0, 5, 10, 15, 20] });
  });

  it("gives the place and the text of each tick", () => {
    expect(picture.xTicks).toEqual([
      { value: 0, at: 40, text: "0", align: "start" },
      { value: 5, at: 140, text: "5", align: "middle" },
      { value: 10, at: 240, text: "10", align: "middle" },
      { value: 15, at: 340, text: "15", align: "middle" },
      { value: 20, at: 440, text: "20", align: "end" },
    ]);
    expect(picture.lanes[0]?.yTicks).toEqual([
      { value: 0, at: 224, text: "0", align: "end" },
      { value: 5, at: 174, text: "5", align: "end" },
      { value: 10, at: 124, text: "10", align: "end" },
      { value: 15, at: 74, text: "15", align: "end" },
      { value: 20, at: 24, text: "20", align: "end" },
    ]);
  });

  it("gives the box of each bar, and the place where its ghost starts", () => {
    expect(picture.bars.map((item) => ({ ...item, box: near(item.box), ghost: Math.round(item.ghost * 1e6) / 1e6 }))).toEqual([
      { index: 0, lane: 0, state: "done", group: 0, box: { x: 40, y: 184, w: 120, h: 40 }, ghost: 160 },
      { index: 1, lane: 0, state: "running", group: 1, box: { x: 80, y: 104, w: 240, h: 80 }, ghost: 240 },
      { index: 2, lane: 0, state: "running", group: 0, box: { x: 200, y: 44, w: 200, h: 60 }, ghost: 240 },
      { index: 3, lane: 0, state: "planned", group: 1, box: { x: 280, y: 184, w: 160, h: 40 }, ghost: 280 },
    ]);
  });

  it("gives the line of the capacity, and a box above it for each span with too much load", () => {
    expect(picture.lanes[0]?.capacity).toBeCloseTo(64, 9);
    expect(picture.lanes[0]?.over.map(near)).toEqual([{ x: 280, y: 24, w: 40, h: 40 }]);
    const open = lanesPicture({ ...LANES, lanes: [{ name: "Memory", bars: MEMORY.bars }] }, SIZE).lanes[0];
    expect(open?.capacity).toBeUndefined();
    expect(open?.over).toEqual([]);
  });

  it("gives the tick of the present, and no tick for a time out of the picture", () => {
    expect(picture.now).toEqual({ value: 10, at: 240, text: "10", align: "middle" });
    expect(lanesPicture({ ...LANES, now: 20 }, SIZE).now?.align).toBe("end");
    expect(lanesPicture({ ...LANES, now: 21 }, SIZE).now).toBeUndefined();
    expect(lanesPicture({ ...LANES, now: -1 }, SIZE).now).toBeUndefined();
    expect(lanesPicture({ ...LANES, now: undefined }, SIZE).now).toBeUndefined();
  });

  it("makes each bar solid when the chart has no time of the present, and keeps a planned bar a ghost", () => {
    const bars = lanesPicture({ ...LANES, now: undefined }, SIZE).bars;
    expect(bars.map((item) => item.state)).toEqual([undefined, undefined, undefined, "planned"]);
    expect(bars.map((item) => Math.round(item.ghost - item.box.x))).toEqual([120, 240, 200, 0]);
  });

  it("puts the ghost at a border of the bar for a present that is out of the picture", () => {
    const late = lanesPicture({ ...LANES, now: 30 }, SIZE).bars;
    expect(late.map((item) => Math.round(item.ghost - item.box.x - item.box.w))).toEqual([0, 0, 0, -160]);
    const early = lanesPicture({ ...LANES, now: -5 }, SIZE).bars;
    expect(early.map((item) => Math.round(item.ghost - item.box.x))).toEqual([0, 0, 0, 0]);
  });

  it("uses the functions of the page for the texts of the ticks", () => {
    const format = { x: (time: number): string => `9:${String(time).padStart(2, "0")}`, y: (size: number, lane: number): string => `${String(size)} GB in ${String(lane)}` };
    const formatted = lanesPicture(LANES, SIZE, { format });
    expect(formatted.xTicks.map((tick) => tick.text)).toEqual(["9:00", "9:05", "9:10", "9:15", "9:20"]);
    expect(formatted.now?.text).toBe("9:10");
    expect(formatted.lanes[0]?.yTicks.map((tick) => tick.text)).toEqual(["0 GB in 0", "5 GB in 0", "10 GB in 0", "15 GB in 0", "20 GB in 0"]);
  });

  it("uses the first and the last time of the bars and of the present for a chart with no range", () => {
    expect(lanesPicture(one([bar(4, 9), bar(2, 6)]), SIZE).x).toMatchObject({ min: 2, max: 9 });
    expect(lanesPicture(one([bar(4, 9)], { now: 12 }), SIZE).x).toMatchObject({ min: 4, max: 12 });
    expect(lanesPicture(one([bar(4, 9)], { from: 0 }), SIZE).x).toMatchObject({ min: 0, max: 9 });
  });

  it("keeps only the part of a bar that is in the picture, and no bar that is out of it", () => {
    const cut = lanesPicture(one([bar(-5, 2), bar(-9, -1), bar(5, 99), bar(30, 40), bar(-5, 99)], { from: 0, to: 20 }), SIZE);
    expect(cut.bars.map((item) => item.index)).toEqual([0, 2, 4]);
    expect(cut.bars.map((item) => [Math.round(item.box.x), Math.round(item.box.w)])).toEqual([
      [40, 40],
      [140, 300],
      [40, 400],
    ]);
  });

  it("gives each lane a plot of an equal height, with a space between two plots", () => {
    const two = lanesPicture({ ...LANES, lanes: [MEMORY, { name: "Processors", capacity: 8, bars: [bar(5, 15, { size: 2 })] }] }, { width: 452, height: 250 + LANES_GAP });
    expect(two.lanes.map((lane) => lane.plot)).toEqual([
      { x: 40, y: 24, w: 400, h: 100 },
      { x: 40, y: 124 + LANES_GAP, w: 400, h: 100 },
    ]);
    // A lower plot has fewer ticks, so the axis of 8 units grows to the tick 10.
    expect(two.lanes[1]?.y).toEqual({ min: 0, max: 10, step: 5, ticks: [0, 5, 10] });
    expect(two.bars.map((item) => [item.index, item.lane])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 1],
    ]);
  });

  it("gives an axis of one unit for a lane with no bar and no capacity", () => {
    const lane = lanesPicture({ from: 0, to: 4, lanes: [{ name: "Lane", bars: [] }] }, SIZE).lanes[0];
    expect(lane?.y).toMatchObject({ min: 0, max: 1 });
    expect(lane?.over).toEqual([]);
  });

  it("gives a picture with no tick of the time for a chart with no time", () => {
    const blank = lanesPicture(one([]), SIZE);
    expect(blank.xTicks).toEqual([]);
    expect(blank.bars).toEqual([]);
    expect(blank.now).toBeUndefined();
    expect(blank.lanes).toHaveLength(1);
  });

  it("gives a picture with no lane for a chart with no lane", () => {
    expect(lanesPicture(EMPTY, SIZE)).toMatchObject({ xTicks: [], now: undefined, lanes: [], bars: [] });
  });

  it("gives plots with no area for a picture that is too small", () => {
    const small = lanesPicture({ ...LANES, lanes: [MEMORY, MEMORY, MEMORY] }, { width: 20, height: 20 });
    expect(small.lanes.map((lane) => [lane.plot.w, lane.plot.h])).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
  });

  it("keeps each part in the plot of its lane", () => {
    fc.assert(
      fc.property(anyLanes, fc.integer({ min: 160, max: 1600 }), fc.integer({ min: 160, max: 900 }), (lanes, width, height) => {
        const made = lanesPicture(lanes, { width, height });
        const count = lanes.lanes.reduce((sum, lane) => sum + lane.bars.length, 0);
        expect(made.lanes).toHaveLength(lanes.lanes.length);
        made.lanes.forEach((lane, at) => {
          const before = made.lanes[at - 1]?.plot;
          expect(lane.plot.y).toBeGreaterThanOrEqual(before === undefined ? 0 : before.y + before.h);
          expect(lane.plot.y + lane.plot.h).toBeLessThanOrEqual(height + 1e-6);
          for (const tick of lane.yTicks) {
            expect(tick.at).toBeGreaterThanOrEqual(lane.plot.y - 1e-6);
            expect(tick.at).toBeLessThanOrEqual(lane.plot.y + lane.plot.h + 1e-6);
          }
          for (const box of lane.over) {
            expect(box.w).toBeGreaterThanOrEqual(0);
            expect(box.x).toBeGreaterThanOrEqual(lane.plot.x - 1e-6);
            expect(box.x + box.w).toBeLessThanOrEqual(lane.plot.x + lane.plot.w + 1e-6);
          }
        });
        let last = -1;
        for (const item of made.bars) {
          const plot = made.lanes[item.lane]?.plot ?? { x: 0, y: 0, w: 0, h: 0 };
          expect(item.index).toBeGreaterThan(last);
          expect(item.index).toBeLessThan(count);
          last = item.index;
          expect(item.box.w).toBeGreaterThanOrEqual(0);
          expect(item.box.h).toBeGreaterThanOrEqual(-1e-6);
          expect(item.box.x).toBeGreaterThanOrEqual(plot.x - 1e-6);
          expect(item.box.x + item.box.w).toBeLessThanOrEqual(plot.x + plot.w + 1e-6);
          expect(item.box.y).toBeGreaterThanOrEqual(plot.y - 1e-6);
          expect(item.box.y + item.box.h).toBeLessThanOrEqual(plot.y + plot.h + 1e-6);
          expect(item.ghost).toBeGreaterThanOrEqual(item.box.x);
          expect(item.ghost).toBeLessThanOrEqual(item.box.x + item.box.w + 1e-6);
        }
        for (const tick of made.xTicks) {
          expect(tick.at).toBeGreaterThanOrEqual(LANES_INSET.left - 1e-6);
          expect(tick.at).toBeLessThanOrEqual(width - LANES_INSET.right + 1e-6);
        }
      }),
    );
  });
});

describe("lanesBarAt", () => {
  const picture = lanesPicture(LANES, SIZE);

  it("gives the bar at a point", () => {
    expect(lanesBarAt(picture, { x: 50, y: 200 })).toBe(0);
    expect(lanesBarAt(picture, { x: 100, y: 150 })).toBe(1);
    expect(lanesBarAt(picture, { x: 300, y: 60 })).toBe(2);
    expect(lanesBarAt(picture, { x: 430, y: 220 })).toBe(3);
  });

  it("gives the bar that is a small distance from a point, and no bar for a point that is far from each bar", () => {
    expect(lanesBarAt(picture, { x: 403, y: 60 })).toBe(2);
    expect(lanesBarAt(picture, { x: 420, y: 60 })).toBeUndefined();
    expect(lanesBarAt(picture, { x: 200, y: 30 })).toBeUndefined();
  });

  it("gives the nearest bar for a point between two bars", () => {
    // The bars end at 238 and start at 242, so a point between them is a small distance from the two.
    const apart = lanesPicture(one([bar(0, 9.9), bar(10.1, 20)], { from: 0, to: 20 }), SIZE);
    expect(lanesBarAt(apart, { x: 239, y: 100 })).toBe(0);
    expect(lanesBarAt(apart, { x: 241, y: 100 })).toBe(1);
  });

  it("gives no bar for a picture with no bar", () => {
    expect(lanesBarAt(lanesPicture(EMPTY, SIZE), { x: 100, y: 100 })).toBeUndefined();
  });

  it("gives each bar at the middle of its box", () => {
    fc.assert(
      fc.property(anyLanes, fc.integer({ min: 300, max: 1600 }), (lanes, width) => {
        const made = lanesPicture(lanes, { width, height: 600 });
        for (const item of made.bars) {
          if (item.box.w < 1 || item.box.h < 1) continue;
          expect(lanesBarAt(made, { x: item.box.x + item.box.w / 2, y: item.box.y + item.box.h / 2 })).toBe(item.index);
        }
      }),
    );
  });
});

/** Bars of a lane, each with an id. */
const anyJobs: fc.Arbitrary<readonly LaneBar[]> = anyBars.map((bars) => bars.map((item) => ({ ...item, id: item.name })));

/** This function gives the bases of one lane with the name "Lane". */
const basesOf = (bars: readonly LaneBar[], before?: LanesBases, more: Partial<Lane> = {}): { readonly all: LanesBases; readonly of: ReadonlyMap<string, number> } => {
  const all = lanesBases({ lanes: [{ name: "Lane", bars, ...more }] }, before);
  return { all, of: all.get("Lane") ?? new Map<string, number>() };
};

describe("lanesBases", () => {
  it("keeps a bar at its place when the bar below it is not in the data any more", () => {
    const first = basesOf([bar(0, 5, { id: "a", size: 4 }), bar(2, 9, { id: "b", size: 2 })]);
    expect([...first.of]).toEqual([["a", 0], ["b", 4]]);
    const next = [bar(2, 9, { id: "b", size: 2 }), bar(6, 12, { id: "c", size: 4 })];
    expect([...basesOf(next, first.all).of]).toEqual([["b", 4], ["c", 0]]);
    // With no bases of the data before, the bar falls.
    expect([...basesOf(next).of]).toEqual([["b", 0], ["c", 2]]);
  });

  it("keeps the base of each bar that stays, for each part of the data that goes and each new data", () => {
    fc.assert(
      fc.property(anyJobs, anyJobs, fc.func(fc.boolean()), (bars, more, stays) => {
        const first = basesOf(bars);
        const kept = bars.filter((item) => stays(item.name));
        const next = basesOf([...more.map((item) => ({ ...item, id: `new ${item.name}` })), ...kept], first.all);
        for (const item of kept) expect(next.of.get(item.name)).toBe(first.of.get(item.name));
      }),
    );
  });

  it("puts no two bars of one time at one place, also when a bar changes its time and its size", () => {
    fc.assert(
      fc.property(anyJobs, anyJobs, fc.option(fc.integer({ min: 1, max: 64 }), { nil: undefined }), (bars, next, capacity) => {
        const { of } = basesOf(next, basesOf(bars).all, { capacity });
        const placed = next.map((item) => ({ item, from: of.get(item.name) ?? 0, to: (of.get(item.name) ?? 0) + (item.size ?? 1) }));
        placed.forEach((a, at) => {
          for (const b of placed.slice(at + 1)) {
            if (a.item.start < b.item.end && b.item.start < a.item.end) expect(a.to <= b.from + 1e-9 || b.to <= a.from + 1e-9).toBe(true);
          }
        });
      }),
    );
  });

  it("gives the same bases again for the same data", () => {
    fc.assert(
      fc.property(anyJobs, anyJobs, fc.option(fc.integer({ min: 1, max: 64 }), { nil: undefined }), (bars, next, capacity) => {
        const first = basesOf(next, basesOf(bars).all, { capacity });
        expect(basesOf(next, first.all, { capacity }).all).toEqual(first.all);
      }),
    );
  });

  it("puts a bar above the capacity down when there is space again", () => {
    const first = basesOf([bar(0, 5, { id: "a", size: 4 }), bar(2, 9, { id: "b", size: 2 })], undefined, { capacity: 4 });
    expect(first.of.get("b")).toBe(4);
    expect(basesOf([bar(2, 9, { id: "b", size: 2 })], first.all, { capacity: 4 }).of.get("b")).toBe(0);
  });

  it("gives the bases to the picture", () => {
    const first = lanesBases(one([bar(0, 5, { id: "a", size: 4 }), bar(2, 9, { id: "b", size: 2 })]));
    const next = one([bar(2, 9, { id: "b", size: 2 })], { from: 0, to: 10 });
    const low = (bases?: LanesBases): number => {
      const made = lanesPicture(next, SIZE, { bases });
      return made.lanes[0]!.plot.y + made.lanes[0]!.plot.h - (made.bars[0]!.box.y + made.bars[0]!.box.h);
    };
    expect(low()).toBeCloseTo(0, 9);
    expect(low(first)).toBeGreaterThan(50);
  });

  it("tells an empty id and an id of two bars, also in two lanes", () => {
    expect(faultsOf({ lanes: [{ name: "A", bars: [bar(0, 1, { id: "a" }), bar(0, 1, { id: " " })] }, { name: "B", bars: [bar(0, 1, { id: "a" }), bar(0, 1), bar(0, 1)] }] })).toEqual([
      ["name", "lanes[0].bars[1].id"],
      ["name", "lanes[1].bars[0].id"],
    ]);
  });
});

describe("the used part of a bar", () => {
  const USED = one([bar(0, 10, { size: 8, used: 2 }), bar(0, 10, { size: 4, used: 9 }), bar(0, 10, { size: 2, used: 1, planned: true }), bar(0, 10)], { from: 0, to: 10 });

  it("is a box from the base of the bar, and it is not larger than the bar", () => {
    const [low, full, planned, plain] = lanesPicture(USED, SIZE).bars;
    expect(low!.used!.h).toBeCloseTo(low!.box.h / 4, 9);
    expect(low!.used!.y + low!.used!.h).toBeCloseTo(low!.box.y + low!.box.h, 9);
    expect(near(full!.used!)).toEqual(near(full!.box));
    expect([planned!.used, plain!.used]).toEqual([undefined, undefined]);
  });

  it("has a text in the readout and a column in the table only when a bar has one", () => {
    const format = { y: (size: number) => `${String(size)} GB` };
    expect(laneBarText(lanesBars(USED, format)[1]!)).toBe("Lane. Bar: 4 GB. 9 GB used. 0 to 10.");
    expect(lanesTable(USED, format)).toEqual({ head: ["Lane", "Bar", "Start", "End", "Size", "Used", "State"], rows: [["Lane", "Bar", "0", "10", "8 GB", "2 GB", ""], ["Lane", "Bar", "0", "10", "4 GB", "9 GB", ""], ["Lane", "Bar", "0", "10", "2 GB", "1 GB", "Planned"], ["Lane", "Bar", "0", "10", "1 GB", "", ""]] });
    expect(lanesTable(one([bar(0, 10)])).head).not.toContain("Used");
  });

  it("is a finite number that is not less than 0", () => {
    expect(faultsOf(one([bar(0, 1, { used: 0 }), bar(0, 1, { used: -1 }), bar(0, 1, { used: Number.NaN })]))).toEqual([["size", "lanes[0].bars[1].used"], ["number", "lanes[0].bars[2].used"]]);
  });
});

describe("a capacity that changes", () => {
  const POOL: Lane = { name: "Pool", capacity: 4, capacitySteps: [{ time: 10, capacity: 8 }, { time: 20, capacity: 2 }], bars: [bar(5, 25, { size: 6 })] };

  it("has the value of the last change before a time", () => {
    expect([0, 9.9, 10, 19, 20, 99].map((time) => laneCapacity(POOL, time))).toEqual([4, 4, 8, 8, 2, 2]);
    expect(laneCapacity({ name: "Late", capacitySteps: [{ time: 3, capacity: 1 }], bars: [] }, 2)).toBeUndefined();
  });

  it("gives the spans with more load than the capacity of their time", () => {
    expect(laneOver(POOL)).toEqual([{ from: 5, to: 10 }, { from: 20, to: 25 }]);
    // Two spans with different capacities and no time between them are one span.
    expect(laneOver({ ...POOL, capacitySteps: [{ time: 10, capacity: 5 }] })).toEqual([{ from: 5, to: 25 }]);
  });

  it("gives a line with a step at each change, and a hatch from the line of its time", () => {
    const made = lanesPicture({ from: 0, to: 40, lanes: [POOL] }, SIZE);
    const { plot, limit, over, y } = made.lanes[0]!;
    const up = (value: number): number => plot.y + plot.h * (1 - value / y.max);
    const at = (time: number): number => plot.x + (plot.w * time) / 40;
    const flat = (points: readonly { readonly x: number; readonly y: number }[]): readonly number[] => points.flatMap((point) => [point.x, point.y]).map((value) => Math.round(value * 1e6) / 1e6);
    expect(flat(limit)).toEqual(flat([[0, 4], [10, 4], [10, 8], [20, 8], [20, 2], [40, 2]].map(([time, value]) => ({ x: at(time!), y: up(value!) }))));
    expect(over.map((box) => Math.round((box.y + box.h) * 1e6) / 1e6)).toEqual([up(4), up(2)].map((value) => Math.round(value * 1e6) / 1e6));
  });

  it("gives a flat line for one number, and the value of the first time when the changes are before the picture", () => {
    const flat = lanesPicture(LANES, SIZE).lanes[0]!;
    expect(flat.limit).toEqual([{ x: flat.plot.x, y: flat.capacity }, { x: flat.plot.x + flat.plot.w, y: flat.capacity }]);
    const late = lanesPicture({ from: 30, to: 40, lanes: [POOL] }, SIZE).lanes[0]!;
    expect(late.limit).toHaveLength(2);
    expect(late.limit[0]!.y).toBeCloseTo(late.plot.y + late.plot.h * (1 - 2 / late.y.max), 9);
  });

  it("gives the head of the lane the capacity of the present", () => {
    expect([5, 15, 22].map((now) => lanesHeads({ now, lanes: [POOL] })[0])).toEqual(["Pool: 6 of 4 now", "Pool: 6 of 8 now", "Pool: 6 of 2 now"]);
  });

  it("tells a change that is not after the change before it, and a capacity below 0", () => {
    const steps = (capacitySteps: Lane["capacitySteps"]): Lanes => ({ lanes: [{ name: "Lane", capacitySteps, bars: [] }] });
    expect(checkLanes(steps([{ time: 1, capacity: 0 }, { time: 2, capacity: 3 }]))).toEqual([]);
    expect(faultsOf(steps([{ time: 1, capacity: -1 }, { time: 1, capacity: 3 }, { time: Number.NaN, capacity: 1 }]))).toEqual([
      ["size", "lanes[0].capacitySteps[0].capacity"],
      ["order", "lanes[0].capacitySteps[1].time"],
      ["number", "lanes[0].capacitySteps[2].time"],
    ]);
  });
});

describe("the markers of lanes", () => {
  const MARKED: Lanes = { ...LANES, markers: [{ name: "Release", time: 5 }, { name: "Night", time: 30 }] };

  it("are lines at their times, and a marker out of the picture has no line", () => {
    const made = lanesPicture(MARKED, SIZE);
    const { plot } = made.lanes[0]!;
    expect(made.markers.map((marker) => [marker.text, marker.at])).toEqual([["Release", plot.x + plot.w / 4]]);
    expect(lanesPicture({ ...MARKED, from: undefined, to: undefined }, SIZE).x).toEqual(lanesPicture({ ...LANES, from: undefined, to: undefined }, SIZE).x);
  });

  it("are in the text of the chart, with their times", () => {
    expect(lanesText(MARKED)).toBe(`${lanesText(LANES)} Release: 5. Night: 30.`);
  });

  it("have a name and a time", () => {
    expect(faultsOf({ lanes: [], markers: [{ name: "", time: 1 }, { name: "A", time: Infinity }] })).toEqual([["name", "markers[0].name"], ["number", "markers[1].time"]]);
  });
});

import type { Rect } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  QUEUE_FAULT_CODES,
  QUEUE_GROUP_LIMIT,
  QUEUE_INSET,
  QUEUE_MEASURES,
  QUEUE_WORDS,
  checkQueue,
  queueAges,
  queueFormat,
  queueItemAt,
  queueItemText,
  queueItems,
  queuePicture,
  queueRuns,
  queueTable,
  queueText,
  queueWidths,
  type Queue,
  type QueueFaultCode,
  type QueueItem,
  type QueuePicture,
  type QueueWords,
} from "./queue-model.ts";

/** A queue of four jobs in the order of service, with an aging wait of 5 minutes. The second job is aged. */
const JOBS: Queue = {
  groups: ["Build", "Test"],
  aging: 5,
  items: [
    { name: "Build api", wait: 2, size: 8 },
    { name: "Test api", wait: 6, size: 2, group: 1 },
    { name: "Build web", wait: 0.5, size: 4 },
    { name: "Test web", wait: 4, size: 0.5, group: 1, aging: 2 },
  ],
};

/** A queue with three levels, in the order of service: the runs are L0, L1 and L0 again. */
const LEVELS: Queue = {
  levels: ["L0", "L1", "L2"],
  items: [
    { name: "A", wait: 1, level: 0 },
    { name: "B", wait: 3, level: 0 },
    { name: "C", wait: 2, level: 1 },
    { name: "D", wait: 9, level: 0 },
  ],
};

/** A queue with no item. */
const EMPTY: Queue = { items: [] };

/** A picture with a plot of 400 by 120. */
const SIZE = { width: 404, height: 124 };

/** This function gives a queue of `count` items with no size, and the other parts of `more`. */
const many = (count: number, more: Partial<Queue> = {}): Queue => ({ ...more, items: Array.from({ length: count }, (_, at) => ({ name: `Item ${String(at)}`, wait: at })) });

/** This function gives an item with a name and a wait. */
const item = (wait: number, more: Partial<QueueItem> = {}): QueueItem => ({ name: "Item", wait, ...more });

/** This function gives the codes of the faults of a queue, with the part of each fault. */
const faultsOf = (queue: Queue): readonly (readonly [QueueFaultCode, string])[] => checkQueue(queue).map((fault) => [fault.code, fault.part] as const);

/** This function tells if a box is in a different box, with a small error. */
const inside = (box: Rect, frame: Rect): boolean => box.x >= frame.x - 1e-9 && box.y >= frame.y - 1e-9 && box.x + box.w <= frame.x + frame.w + 1e-9 && box.y + box.h <= frame.y + frame.h + 1e-9;

/** This function tells if two boxes have a common area. */
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w - 1e-9 && b.x < a.x + a.w - 1e-9 && a.y < b.y + b.h - 1e-9 && b.y < a.y + a.h - 1e-9;

/** The box of a chip together with its aging bar: the target of a pointer. */
const targetOf = (chip: QueuePicture["chips"][number]): Rect => ({ x: chip.box.x, y: chip.box.y, w: chip.box.w, h: chip.track.y + chip.track.h - chip.box.y });

/** Queues with no fault: up to 60 items, with or without sizes, groups, levels, an aging wait and a scale. */
const anyQueue: fc.Arbitrary<Queue> = fc
  .record({
    items: fc.array(
      fc.record({
        wait: fc.integer({ min: 0, max: 400 }),
        size: fc.option(fc.integer({ min: 1, max: 64 }), { nil: undefined }),
        aging: fc.option(fc.integer({ min: 1, max: 40 }), { nil: undefined }),
        group: fc.integer({ min: 0, max: QUEUE_GROUP_LIMIT - 1 }),
        level: fc.integer({ min: 0, max: 2 }),
      }),
      { maxLength: 60 },
    ),
    sized: fc.boolean(),
    levels: fc.boolean(),
    aging: fc.option(fc.integer({ min: 1, max: 40 }), { nil: undefined }),
    scale: fc.option(fc.integer({ min: 1, max: 64 }), { nil: undefined }),
  })
  .map(({ items, sized, levels, aging, scale }) => ({
    groups: ["A", "B", "C"],
    levels: levels ? ["L0", "L1", "L2"] : undefined,
    aging,
    scale,
    items: items.map((part, at) => ({ name: `Item ${String(at)}`, wait: part.wait / 4, size: sized ? part.size : undefined, aging: part.aging, group: part.group, level: levels ? part.level : 0 })),
  }));

/** Sizes of a picture, from a picture with no area to a wide picture. */
const anySize = fc.record({ width: fc.integer({ min: 0, max: 1400 }), height: fc.integer({ min: 0, max: 400 }) });

describe("checkQueue", () => {
  it("gives no fault for a queue with the correct values", () => {
    expect(checkQueue(JOBS)).toEqual([]);
    expect(checkQueue(LEVELS)).toEqual([]);
  });

  it("gives no fault for a queue with no item, and for two items with one name", () => {
    expect(checkQueue(EMPTY)).toEqual([]);
    expect(checkQueue({ items: [item(1), item(2)] })).toEqual([]);
  });

  it("tells each number that is not finite, and gives no second fault for it", () => {
    expect(faultsOf({ aging: Number.NaN, scale: Infinity, items: [item(Number.NaN, { size: -Infinity, aging: Number.NaN })] })).toEqual([
      ["number", "aging"],
      ["number", "scale"],
      ["number", "items[0].wait"],
      ["number", "items[0].size"],
      ["number", "items[0].aging"],
    ]);
  });

  it("tells a size, an aging wait and a scale that are not more than 0", () => {
    expect(faultsOf({ aging: 0, scale: -1, items: [item(1, { size: 0, aging: -2 })] })).toEqual([
      ["size", "aging"],
      ["size", "scale"],
      ["size", "items[0].size"],
      ["size", "items[0].aging"],
    ]);
  });

  it("tells a wait below 0, and gives no fault for a wait of 0", () => {
    expect(faultsOf({ items: [item(-0.5), item(0)] })).toEqual([["wait", "items[0].wait"]]);
  });

  it("tells an item, a group or a level with no name, and a group or a level with the name of a part before it", () => {
    expect(faultsOf({ groups: ["A", " ", "A"], levels: ["", "L", "L"], items: [{ name: "  ", wait: 0 }] })).toEqual([
      ["name", "groups[1]"],
      ["name", "groups[2]"],
      ["name", "levels[0]"],
      ["name", "levels[2]"],
      ["name", "items[0].name"],
    ]);
  });

  it("tells a group or a level of an item that is not an index", () => {
    expect(faultsOf({ groups: ["A", "B"], levels: ["L0"], items: [item(1, { group: 2, level: 1 }), item(1, { group: 0.5, level: -1 }), item(1, { group: 1, level: 0 })] })).toEqual([
      ["group", "items[0].group"],
      ["level", "items[0].level"],
      ["group", "items[1].group"],
      ["level", "items[1].level"],
    ]);
    // A queue with no groups and no levels has the one group 0 and the one level 0.
    expect(faultsOf({ items: [item(1, { group: 0, level: 0 }), item(1, { group: 1, level: 1 })] })).toEqual([
      ["group", "items[1].group"],
      ["level", "items[1].level"],
    ]);
  });

  it("tells a queue with too many groups", () => {
    expect(faultsOf({ groups: ["A", "B", "C", "D"], items: [] })).toEqual([["group", "groups"]]);
  });

  it("uses only the codes of the list", () => {
    const faults = checkQueue({ groups: ["", "", "", ""], levels: [""], aging: 0, items: [{ name: "", wait: -1, size: Number.NaN, group: 9, level: 9 }] });
    expect(faults.length).toBeGreaterThan(0);
    for (const fault of faults) expect(QUEUE_FAULT_CODES).toContain(fault.code);
  });

  it("gives no fault for each queue of the generator of these tests", () => {
    fc.assert(
      fc.property(anyQueue, (queue) => {
        expect(checkQueue(queue)).toEqual([]);
      }),
    );
  });
});

describe("queueAges", () => {
  it("fills a bar at the aging wait of the queue or of the item, and tells an aged item", () => {
    expect(queueAges(JOBS)).toEqual([
      { part: 0.4, aged: false },
      { part: 1, aged: true },
      { part: 0.1, aged: false },
      // The item has its own aging wait of 2.
      { part: 1, aged: true },
    ]);
  });

  it("tells that an item with a wait equal to its aging wait is aged", () => {
    expect(queueAges({ aging: 3, items: [item(3), item(2.999)] })).toEqual([
      { part: 1, aged: true },
      { part: 2.999 / 3, aged: false },
    ]);
  });

  it("fills a bar at the longest wait when the queue has no aging wait, and tells no item aged", () => {
    expect(queueAges(LEVELS)).toEqual([
      { part: 1 / 9, aged: false },
      { part: 3 / 9, aged: false },
      { part: 2 / 9, aged: false },
      { part: 1, aged: false },
    ]);
  });

  it("gives empty bars for a queue in which no item waited", () => {
    expect(queueAges({ items: [item(0), item(0)] })).toEqual([
      { part: 0, aged: false },
      { part: 0, aged: false },
    ]);
    expect(queueAges(EMPTY)).toEqual([]);
  });

  it("gives a part from 0 to 1 that grows with the wait, and an aged item only with an aging wait at or below its wait", () => {
    fc.assert(
      fc.property(anyQueue, (queue) => {
        const ages = queueAges(queue);
        expect(ages).toHaveLength(queue.items.length);
        queue.items.forEach((one, at) => {
          const age = ages[at];
          const aging = one.aging ?? queue.aging;
          expect(age?.part).toBeGreaterThanOrEqual(0);
          expect(age?.part).toBeLessThanOrEqual(1);
          expect(age?.aged).toBe(aging !== undefined && one.wait >= aging);
          if (age?.aged === true) expect(age.part).toBe(1);
        });
      }),
    );
  });
});

describe("queueRuns", () => {
  it("gives each run of items of one level, also a second run of a level", () => {
    expect(queueRuns(LEVELS)).toEqual([
      { level: 0, from: 0, count: 2 },
      { level: 1, from: 2, count: 1 },
      { level: 0, from: 3, count: 1 },
    ]);
  });

  it("gives no run for a queue with no levels, and for a queue with no item", () => {
    expect(queueRuns(JOBS)).toEqual([]);
    expect(queueRuns({ levels: ["L0"], items: [] })).toEqual([]);
  });

  it("gives runs that cover each item one time, and two runs after each other with different levels", () => {
    fc.assert(
      fc.property(anyQueue, (queue) => {
        const runs = queueRuns(queue);
        if (queue.levels === undefined) {
          expect(runs).toEqual([]);
          return;
        }
        expect(runs.reduce((sum, run) => sum + run.count, 0)).toBe(queue.items.length);
        runs.forEach((run, at) => {
          expect(run.from).toBe(at === 0 ? 0 : (runs[at - 1]?.from ?? 0) + (runs[at - 1]?.count ?? 0));
          if (at > 0) expect(run.level).not.toBe(runs[at - 1]?.level);
          for (const one of queue.items.slice(run.from, run.from + run.count)) expect(one.level ?? 0).toBe(run.level);
        });
      }),
    );
  });
});

describe("queueFormat", () => {
  it("gives texts with the decimals that a number needs", () => {
    const text = queueFormat(JOBS);
    expect([text.wait(2), text.wait(0.5), text.size(8), text.size(0.5)]).toEqual(["2", "0.5", "8", "0.5"]);
  });

  it("uses the functions of the page", () => {
    const text = queueFormat(JOBS, { wait: (wait) => `${String(wait)} min`, size: (size) => `${String(size)} GB` });
    expect([text.wait(2), text.size(8)]).toEqual(["2 min", "8 GB"]);
    expect(queueFormat(JOBS, { size: (size) => `${String(size)} GB` }).wait(0.5)).toBe("0.5");
  });

  it("gives texts for a queue with no item", () => {
    const text = queueFormat(EMPTY);
    expect([text.wait(1), text.size(2)]).toEqual(["1", "2"]);
  });
});

describe("queueItems and queueItemText", () => {
  const format = { wait: (wait: number) => `${String(wait)} min`, size: (size: number) => `${String(size)} GB` };

  it("give the texts of each item, with its place in the order of service", () => {
    const texts = queueItems(JOBS, format);
    expect(texts[1]).toEqual({ name: "Test api", rank: "2 of 4", group: "Test", level: undefined, size: "2 GB", wait: "6 min", state: "Aged" });
    expect(texts.map((text) => queueItemText(text))).toEqual([
      "1 of 4. Build api: 8 GB. Build. Waited 2 min.",
      "2 of 4. Test api: 2 GB. Test. Waited 6 min. Aged.",
      "3 of 4. Build web: 4 GB. Build. Waited 0.5 min.",
      "4 of 4. Test web: 0.5 GB. Test. Waited 4 min. Aged.",
    ]);
  });

  it("give no group, no size and no state for an item that does not have them, and the level of a queue with levels", () => {
    const text = queueItems(LEVELS)[2];
    expect(text).toEqual({ name: "C", rank: "3 of 4", group: undefined, level: "L1", size: undefined, wait: "2", state: undefined });
    expect(text === undefined ? "" : queueItemText(text)).toBe("3 of 4. C. L1. Waited 2.");
  });

  it("use the words of the page", () => {
    const words: QueueWords = { ...QUEUE_WORDS, rank: (rank) => `#${String(rank)}`, wait: (wait) => `wait ${wait}`, aged: "old", item: (name, value) => `${name} (${value})` };
    const texts = queueItems(JOBS, format, words);
    expect(texts[1]?.state).toBe("old");
    expect(texts[1] === undefined ? "" : queueItemText(texts[1], words)).toBe("#2. Test api (2 GB). Test. wait 6 min. old.");
  });
});

describe("queueText", () => {
  it("gives the count, the longest wait and the count of the aged items", () => {
    expect(queueText(JOBS, { wait: (wait) => `${String(wait)} min` })).toBe("4 waiting. Longest wait 6 min. 2 aged.");
  });

  it("gives the count of each run of a queue with levels, and no count of aged items for a queue with no aging wait", () => {
    expect(queueText(LEVELS)).toBe("4 waiting. Longest wait 9. L0 · 2. L1 · 1. L0 · 1.");
  });

  it("tells a queue with no item", () => {
    expect(queueText(EMPTY)).toBe("No item waits.");
  });

  it("has no fault for a queue of a million items", () => {
    expect(queueText(many(1_000_000))).toBe("1000000 waiting. Longest wait 999999.");
  });
});

describe("queueTable", () => {
  it("gives one row for each item, with the columns of the parts that the queue has", () => {
    expect(queueTable(JOBS)).toEqual({
      head: ["Place", "Item", "Group", "Size", "Wait", "State"],
      rows: [
        ["1", "Build api", "Build", "8", "2", ""],
        ["2", "Test api", "Test", "2", "6", "Aged"],
        ["3", "Build web", "Build", "4", "0.5", ""],
        ["4", "Test web", "Test", "0.5", "4", "Aged"],
      ],
    });
  });

  it("has a column of the levels for a queue with levels, and no column of the sizes for a queue with no sizes", () => {
    const table = queueTable(LEVELS);
    expect(table.head).toEqual(["Place", "Item", "Level", "Wait", "State"]);
    expect(table.rows[2]).toEqual(["3", "C", "L1", "2", ""]);
  });

  it("gives a table with no row for a queue with no item", () => {
    expect(queueTable(EMPTY)).toEqual({ head: ["Place", "Item", "Wait", "State"], rows: [] });
  });
});

describe("queueWidths", () => {
  const { least, most, even } = QUEUE_MEASURES;

  it("gives each chip of a queue with no sizes one width", () => {
    expect(queueWidths(LEVELS)).toEqual([even, even, even, even]);
  });

  it("gives the largest size the largest width, and a width that grows with the square root of the size", () => {
    const widths = queueWidths(JOBS);
    expect(widths[0]).toBe(most);
    expect(widths[1]).toBeCloseTo(least + (most - least) * 0.5);
    expect(widths[3]).toBeCloseTo(least + (most - least) * 0.25);
  });

  it("uses the scale of the queue, and gives a size above the scale the largest width", () => {
    const widths = queueWidths({ scale: 4, items: [item(0, { size: 16 }), item(0, { size: 1 }), item(0)] });
    expect(widths[0]).toBe(most);
    expect(widths[1]).toBeCloseTo(least + (most - least) * 0.5);
    // An item with no size, in a queue with sizes, has the smallest width.
    expect(widths[2]).toBe(least);
  });

  it("gives widths from the smallest to the largest, in the order of the sizes", () => {
    fc.assert(
      fc.property(anyQueue, (queue) => {
        const widths = queueWidths(queue);
        expect(widths).toHaveLength(queue.items.length);
        for (const width of widths) {
          expect(width).toBeGreaterThanOrEqual(least);
          expect(width).toBeLessThanOrEqual(most);
        }
        queue.items.forEach((a, at) => {
          queue.items.forEach((b, other) => {
            if (a.size !== undefined && b.size !== undefined && a.size < b.size) expect(widths[at]).toBeLessThanOrEqual(widths[other] ?? 0);
          });
        });
      }),
    );
  });
});

describe("queuePicture", () => {
  const { height, bar, barGap, row, head, gap, even } = QUEUE_MEASURES;

  it("puts the chips in rows from the left, in the order of service, each with its aging bar below it", () => {
    const picture = queuePicture(JOBS, SIZE);
    expect(picture.size).toEqual(SIZE);
    expect(picture.heads).toEqual([]);
    expect(picture.more).toBeUndefined();
    expect(picture.chips.map((chip) => chip.index)).toEqual([0, 1, 2, 3]);
    const [first, second] = picture.chips;
    expect(first?.box).toEqual({ x: QUEUE_INSET.left, y: QUEUE_INSET.top, w: QUEUE_MEASURES.most, h: height });
    expect(first?.track).toEqual({ x: QUEUE_INSET.left, y: QUEUE_INSET.top + height + barGap, w: QUEUE_MEASURES.most, h: bar });
    expect(first?.age.w).toBeCloseTo(QUEUE_MEASURES.most * 0.4);
    expect(second?.box.x).toBe(QUEUE_INSET.left + QUEUE_MEASURES.most + gap);
    expect(second?.aged).toBe(true);
    expect(second?.group).toBe(1);
  });

  it("starts a new row when a chip does not fit in the width", () => {
    // A plot of 100 pixels has 3 chips of 24 pixels in a row: 3 times 24, with 2 gaps of 4.
    const picture = queuePicture(many(7), { width: 104, height: 200 });
    expect(picture.chips.map((chip) => [chip.box.x, chip.box.y])).toEqual([
      [2, 2],
      [2 + even + gap, 2],
      [2 + 2 * (even + gap), 2],
      [2, 2 + row],
      [2 + even + gap, 2 + row],
      [2 + 2 * (even + gap), 2 + row],
      [2, 2 + 2 * row],
    ]);
  });

  it("puts a head at the start of each run of a level, on its own line", () => {
    const picture = queuePicture(LEVELS, { width: 404, height: 300 });
    expect(picture.heads).toEqual([
      { level: 0, count: 2, at: { x: 2, y: 2 } },
      { level: 1, count: 1, at: { x: 2, y: 2 + head + row } },
      { level: 0, count: 1, at: { x: 2, y: 2 + 2 * head + 2 * row } },
    ]);
    expect(picture.chips.map((chip) => chip.box.y)).toEqual([2 + head, 2 + head, 2 + 2 * head + row, 2 + 3 * head + 2 * row]);
  });

  it("gives the items with no space one text at the end of the last row, and gives a chip of that row to the text", () => {
    // A plot of 100 by 50 has one row of 3 chips. The text needs the space of 2 of them.
    const picture = queuePicture(many(10), { width: 104, height: 54 });
    expect(picture.chips.map((chip) => chip.index)).toEqual([0]);
    expect(picture.more).toEqual({ count: 9, at: { x: 2 + even + gap, y: 2 } });
  });

  it("keeps the first chip of a row and the head before it, also when the text does not fit after the chip", () => {
    const picture = queuePicture({ levels: ["L0"], items: many(5).items }, { width: 44, height: 2 + head + row + 4 });
    expect(picture.heads).toHaveLength(1);
    expect(picture.chips.map((chip) => chip.index)).toEqual([0]);
    expect(picture.more?.count).toBe(4);
  });

  it("gives a picture with no area no chip, and one text for each item", () => {
    expect(queuePicture(JOBS, { width: 0, height: 100 })).toEqual({ size: { width: 0, height: 100 }, chips: [], heads: [], more: { count: 4, at: { x: 2, y: 2 } } });
    expect(queuePicture(EMPTY, { width: 0, height: 0 }).more).toBeUndefined();
  });

  it("gives a long queue a picture with the chips of its space only", () => {
    const picture = queuePicture(many(1_000_000), SIZE);
    expect(picture.chips.length).toBeLessThan(100);
    expect(picture.chips.length + (picture.more?.count ?? 0)).toBe(1_000_000);
  });

  it("gives each item a chip or a count, with chips in the order of service that do not touch and stay in the plot", () => {
    fc.assert(
      fc.property(anyQueue, anySize, (queue, size) => {
        const picture = queuePicture(queue, size);
        const frame = { x: QUEUE_INSET.left, y: QUEUE_INSET.top, w: size.width - QUEUE_INSET.left - QUEUE_INSET.right, h: size.height - QUEUE_INSET.top - QUEUE_INSET.bottom };
        // Each item has a chip or is in the count of the text, and the chips are the first items.
        expect(picture.chips.map((chip) => chip.index)).toEqual(picture.chips.map((_, at) => at));
        expect(picture.chips.length + (picture.more?.count ?? 0)).toBe(queue.items.length);
        if (picture.more !== undefined) expect(picture.more.count).toBeGreaterThan(0);
        const ages = queueAges(queue);
        picture.chips.forEach((chip, at) => {
          expect(inside(targetOf(chip), frame)).toBe(true);
          expect(chip.aged).toBe(ages[chip.index]?.aged);
          expect(chip.age.w).toBeCloseTo(chip.track.w * (ages[chip.index]?.part ?? 0));
          expect(chip.group).toBe(queue.items[chip.index]?.group ?? 0);
          // A chip is after the chip before it: at its right in one row, or in a lower row.
          const before = picture.chips[at - 1];
          if (before !== undefined) {
            expect(chip.box.y === before.box.y ? chip.box.x >= before.box.x + before.box.w + gap - 1e-9 : chip.box.y > before.box.y).toBe(true);
            expect(overlap(targetOf(chip), targetOf(before))).toBe(false);
          }
        });
        // The text of the items with no chip is after the last chip, in the plot.
        const last = picture.chips[picture.chips.length - 1];
        if (picture.more !== undefined && last !== undefined) {
          expect(picture.more.at.y).toBe(last.box.y);
          expect(picture.more.at.x).toBeCloseTo(last.box.x + last.box.w + gap);
        }
        // Each head is before the first chip of its run, and above it.
        const runs = queueRuns(queue);
        picture.heads.forEach((part, at) => {
          const run = runs[at];
          expect(part.level).toBe(run?.level);
          expect(part.count).toBe(run?.count);
          const first = picture.chips.find((chip) => chip.index === run?.from);
          expect(first?.box.y).toBe(part.at.y + head);
          expect(inside({ x: part.at.x, y: part.at.y, w: 0, h: head }, frame)).toBe(true);
        });
        // Each run with a chip has a head.
        if (queue.levels !== undefined) expect(picture.heads.length).toBe(runs.filter((run) => run.from < picture.chips.length).length);
        else expect(picture.heads).toEqual([]);
      }),
    );
  });

  it("gives the text of the items with no chip the space that it needs, when the plot is wide", () => {
    fc.assert(
      fc.property(anyQueue, fc.integer({ min: 240, max: 1400 }), fc.integer({ min: 40, max: 200 }), (queue, width, height) => {
        const picture = queuePicture(queue, { width, height });
        const last = picture.chips[picture.chips.length - 1];
        // The first chip of a row stays, and it is at most `most` wide. Thus a wide plot has the space of the text after it.
        if (picture.more !== undefined && last !== undefined) expect(picture.more.at.x + QUEUE_MEASURES.more).toBeLessThanOrEqual(width - QUEUE_INSET.right + 1e-9);
      }),
    );
  });
});

describe("queueItemAt", () => {
  it("finds the chip below a point, also on its aging bar and a small distance from it", () => {
    const picture = queuePicture(JOBS, SIZE);
    for (const chip of picture.chips) {
      expect(queueItemAt(picture, { x: chip.box.x + chip.box.w / 2, y: chip.box.y + chip.box.h / 2 })).toBe(chip.index);
      expect(queueItemAt(picture, { x: chip.track.x + 1, y: chip.track.y + chip.track.h })).toBe(chip.index);
    }
    const first = picture.chips[0];
    expect(first === undefined ? undefined : queueItemAt(picture, { x: first.box.x - 2, y: first.box.y })).toBe(0);
  });

  it("finds no chip far from each chip", () => {
    const picture = queuePicture(JOBS, SIZE);
    expect(queueItemAt(picture, { x: 390, y: 100 })).toBeUndefined();
    expect(queueItemAt(queuePicture(EMPTY, SIZE), { x: 10, y: 10 })).toBeUndefined();
  });

  it("finds the chip at the middle of each chip of a picture", () => {
    fc.assert(
      fc.property(anyQueue, anySize, (queue, size) => {
        const picture = queuePicture(queue, size);
        for (const chip of picture.chips) expect(queueItemAt(picture, { x: chip.box.x + chip.box.w / 2, y: chip.box.y + chip.box.h / 2 })).toBe(chip.index);
      }),
    );
  });
});

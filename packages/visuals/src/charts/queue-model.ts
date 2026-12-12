import type { Point, Rect } from "@mark1russell7/layout-contract";
import { niceAxis, valueText } from "./axis.ts";
import { plotOf, type ChartInset, type ChartSize } from "./frame.ts";
import { CHART_WORDS } from "./words.ts";

/** One item that waits in a queue: a piece of work that did not start. */
export interface QueueItem {
  /** The name of the item, for the readout and the table. Two items can have one name. */
  readonly name: string;
  /** The time that the item waited, in the unit of time of the producer. */
  readonly wait: number;
  /** The size of the item, for example the memory that it asks for. The area of its chip grows with the size. */
  readonly size?: number | undefined;
  /** The wait that fills the aging bar of the item. The default is `aging` of the queue. */
  readonly aging?: number | undefined;
  /** The index of the group of the item in `groups` of the queue. The default is 0. */
  readonly group?: number | undefined;
  /** The index of the level of the item in `levels` of the queue. The default is 0. */
  readonly level?: number | undefined;
}

/**
 * A queue: the items that wait, in the order of service. The first item is the head of the queue.
 * The chart sorts nothing. A producer gives the items in the order of its rule, and the chart shows that order.
 */
export interface Queue {
  readonly items: readonly QueueItem[];
  /** The names of the groups of the items. Each group has one color. A chart has `QUEUE_GROUP_LIMIT` groups or fewer. */
  readonly groups?: readonly string[] | undefined;
  /**
   * The names of the levels of a queue with levels. The picture has a head at the start of each run of items of one level.
   * A queue with no levels has no heads.
   */
  readonly levels?: readonly string[] | undefined;
  /**
   * The wait that fills an aging bar. An item with this wait or more is aged: the rule of the producer lifts it or acts on it.
   * With no aging, the longest wait fills a bar, and no item is aged.
   */
  readonly aging?: number | undefined;
  /** The size of a chip of the largest width. The default is the largest size of the items. Give it to keep the widths of the chips through updates. */
  readonly scale?: number | undefined;
}

/**
 * The largest count of the groups of a queue. Each group has one color of the style sheet of the charts.
 * Three colors stay different for each person, also for a person who does not see each color.
 */
export const QUEUE_GROUP_LIMIT = 3;

/**
 * These are the codes of the faults of a queue:
 * - `number`: a number is not finite.
 * - `size`: a size, an aging wait or the scale is not more than 0.
 * - `wait`: the wait of an item is less than 0.
 * - `name`: an item, a group or a level has no name, or two groups or two levels have one name.
 * - `group`: the group of an item is not the index of a group, or the queue has more groups than `QUEUE_GROUP_LIMIT`.
 * - `level`: the level of an item is not the index of a level.
 */
export const QUEUE_FAULT_CODES: readonly ["number", "size", "wait", "name", "group", "level"] = ["number", "size", "wait", "name", "group", "level"];

/** A code of a fault of a queue. */
export type QueueFaultCode = (typeof QUEUE_FAULT_CODES)[number];

/** One fault of a queue. */
export interface QueueFault {
  readonly code: QueueFaultCode;
  /** The part of the data with the fault, for example `items[3].wait`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of a queue. Data with no fault gives an empty list.
 * It examines the values that the types do not hold: finite numbers, sizes, waits, names, groups and levels.
 * A producer of a queue uses it as a gate in its tests. A queue with no item has no fault: no item waits.
 */
export function checkQueue(queue: Queue): readonly QueueFault[] {
  const faults: QueueFault[] = [];
  const fault = (code: QueueFaultCode, part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const finite = (part: string, value: number | undefined): boolean => {
    if (value === undefined || Number.isFinite(value)) return true;
    fault("number", part, `${part} is not a finite number: ${String(value)}`);
    return false;
  };
  /** A size is a finite number above 0. */
  const size = (part: string, value: number | undefined): void => {
    if (finite(part, value) && value !== undefined && value <= 0) fault("size", part, `${part} is not more than 0: ${String(value)}`);
  };
  /** A list of names has no empty name, and no name two times. */
  const names = (part: string, list: readonly string[]): void => {
    list.forEach((value, at) => {
      const item = `${part}[${String(at)}]`;
      if (value.trim() === "") fault("name", item, `${item} is empty`);
      else if (list.slice(0, at).includes(value)) fault("name", item, `${item} is the name of an earlier part: ${value}`);
    });
  };
  /** An index is a whole number from 0 to `count` less 1. A list with no names has the one index 0. */
  const index = (code: "group" | "level", part: string, value: number | undefined, count: number): void => {
    const at = value ?? 0;
    if (!Number.isInteger(at) || at < 0 || at >= Math.max(1, count)) fault(code, part, `${part} is not the index of a ${code}: ${String(at)}`);
  };

  const groups = queue.groups ?? [];
  const levels = queue.levels ?? [];
  if (groups.length > QUEUE_GROUP_LIMIT) fault("group", "groups", `the queue has ${String(groups.length)} groups, and a queue has ${String(QUEUE_GROUP_LIMIT)} groups or fewer`);
  names("groups", groups);
  names("levels", levels);
  size("aging", queue.aging);
  size("scale", queue.scale);
  queue.items.forEach((item, at) => {
    const part = `items[${String(at)}]`;
    if (item.name.trim() === "") fault("name", `${part}.name`, `${part}.name is empty`);
    if (finite(`${part}.wait`, item.wait) && item.wait < 0) fault("wait", `${part}.wait`, `${part}.wait is less than 0: ${String(item.wait)}`);
    size(`${part}.size`, item.size);
    size(`${part}.aging`, item.aging);
    index("group", `${part}.group`, item.group, groups.length);
    index("level", `${part}.level`, item.level, levels.length);
  });
  return faults;
}

/**
 * This function gives the largest value of a list, and `least` for an empty list.
 * It does not spread the list into the arguments of a call, so a queue of a million items has no fault.
 */
function largest(values: Iterable<number>, least: number): number {
  let top = least;
  for (const value of values) if (value > top) top = value;
  return top;
}

/** The aging of one item. */
export interface QueueAge {
  /** The part of the aging bar that is full, from 0 to 1. */
  readonly part: number;
  /** With `true`, the wait of the item is its aging wait or more. An item with no aging wait is not aged. */
  readonly aged: boolean;
}

/**
 * This function gives the aging of each item, in the sequence of the items.
 * An item with an aging wait has a full bar at that wait. With no aging wait, the longest wait of the queue fills a bar.
 */
export function queueAges(queue: Queue): readonly QueueAge[] {
  const longest = largest(
    queue.items.map((item) => item.wait),
    0,
  );
  return queue.items.map((item) => {
    const aging = item.aging ?? queue.aging;
    if (aging === undefined) return { part: longest > 0 ? Math.max(0, Math.min(1, item.wait / longest)) : 0, aged: false };
    return { part: Math.max(0, Math.min(1, item.wait / aging)), aged: item.wait >= aging };
  });
}

/**
 * This function gives the runs of a queue with levels: the first index and the count of each run of items of one level.
 * A queue with no levels has no runs. A level can have two runs, when the order of service goes back to it.
 */
export function queueRuns(queue: Queue): readonly { readonly level: number; readonly from: number; readonly count: number }[] {
  if (queue.levels === undefined) return [];
  const runs: { level: number; from: number; count: number }[] = [];
  queue.items.forEach((item, at) => {
    const level = item.level ?? 0;
    const last = runs[runs.length - 1];
    if (last?.level === level) last.count += 1;
    else runs.push({ level, from: at, count: 1 });
  });
  return runs;
}

/** The functions that give the texts of the numbers of a queue. A page gives them for a unit or for a different language. */
export interface QueueFormat {
  /** This function gives the text of a wait, for example "4 min". */
  readonly wait?: ((wait: number) => string) | undefined;
  /** This function gives the text of a size, for example "4 GB". */
  readonly size?: ((size: number) => string) | undefined;
}

/** The two functions of the texts of a queue, each with a value. `queueFormat` gives them. */
export interface QueueTexts {
  readonly wait: (wait: number) => string;
  readonly size: (size: number) => string;
}

/**
 * This function gives the two functions of the texts of a queue. A function that `format` does not have gets a default.
 * A default text has the decimals that its number needs, and at most two more than a tick of an axis of five steps.
 */
export function queueFormat(queue: Queue, format: QueueFormat = {}): QueueTexts {
  if (format.wait !== undefined && format.size !== undefined) return { wait: format.wait, size: format.size };
  const wait = niceAxis(
    0,
    largest(
      queue.items.map((item) => Math.max(item.wait, item.aging ?? 0)),
      queue.aging ?? 0,
    ),
  );
  const size = niceAxis(
    0,
    largest(
      queue.items.map((item) => item.size ?? 0),
      0,
    ),
  );
  return { wait: format.wait ?? ((value) => valueText(wait, value)), size: format.size ?? ((value) => valueText(size, value)) };
}

/** The words of a queue. A page in a different language gives its own words. */
export interface QueueWords {
  /** This function gives the text of the wait of an item, from the text of the wait. */
  readonly wait: (wait: string) => string;
  /** This function gives the place of an item in the order of service, for example "3 of 12". */
  readonly rank: (rank: number, count: number) => string;
  /** The name of the state of an item with its aging wait or more, and the name of its sign in the legend. */
  readonly aged: string;
  /** This function gives the name of the aging bar in the legend, from the text of the wait that fills it. With no such wait, the longest wait fills it. */
  readonly bar: (full: string | undefined) => string;
  /** This function gives the text of the items that the picture has no space for. */
  readonly more: (count: number) => string;
  /** This function gives the head of a run of a level. It gets the name of the level and the count of the items of the run. */
  readonly level: (name: string, count: number) => string;
  /** This function gives the text of the count of the items of a queue. */
  readonly count: (count: number) => string;
  /** This function gives the text of the longest wait of a queue. */
  readonly longest: (wait: string) => string;
  /** This function gives the text of the count of the aged items of a queue. */
  readonly agedCount: (count: number) => string;
  /** This function gives the text of one value with its name, for a person who does not see the chart. */
  readonly item: (name: string, value: string) => string;
  /** The heads of the columns of the table of a queue. */
  readonly place: string;
  readonly name: string;
  readonly group: string;
  readonly levelHead: string;
  readonly size: string;
  readonly waitHead: string;
  readonly state: string;
  /** The text of a queue with no item. */
  readonly empty: string;
  /** This function gives the text of a chart that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words of a queue. */
export const QUEUE_WORDS: QueueWords = {
  wait: (wait) => `Waited ${wait}`,
  rank: (rank, count) => `${String(rank)} of ${String(count)}`,
  aged: "Aged",
  bar: (full) => (full === undefined ? "Wait, by the longest" : `Wait, full at ${full}`),
  more: (count) => `+${String(count)} more`,
  level: (name, count) => `${name} · ${String(count)}`,
  count: (count) => `${String(count)} waiting`,
  longest: (wait) => `Longest wait ${wait}`,
  agedCount: (count) => `${String(count)} aged`,
  item: CHART_WORDS.item,
  place: "Place",
  name: "Item",
  group: "Group",
  levelHead: "Level",
  size: "Size",
  waitHead: "Wait",
  state: "State",
  empty: "No item waits",
  fault: CHART_WORDS.fault,
};

/** The texts of one item, for a readout, a table and a screen reader. */
export interface QueueItemTexts {
  readonly name: string;
  /** The place of the item in the order of service, for example "3 of 12". */
  readonly rank: string;
  /** The name of the group of the item. A queue with no groups has no such name. */
  readonly group: string | undefined;
  /** The name of the level of the item. A queue with no levels has no such name. */
  readonly level: string | undefined;
  /** The text of the size of the item. An item with no size has no such text. */
  readonly size: string | undefined;
  readonly wait: string;
  /** The name of the state of an aged item. An item that is not aged has no state. */
  readonly state: string | undefined;
}

/** This function gives the texts of each item, in the sequence of the items. The index of an item in this list is its index in the chart. */
export function queueItems(queue: Queue, format: QueueFormat = {}, words: QueueWords = QUEUE_WORDS): readonly QueueItemTexts[] {
  const text = queueFormat(queue, format);
  const ages = queueAges(queue);
  const count = queue.items.length;
  return queue.items.map((item, at) => ({
    name: item.name,
    rank: words.rank(at + 1, count),
    group: queue.groups?.[item.group ?? 0],
    level: queue.levels?.[item.level ?? 0],
    size: item.size === undefined ? undefined : text.size(item.size),
    wait: text.wait(item.wait),
    state: ages[at]?.aged === true ? words.aged : undefined,
  }));
}

/**
 * This function gives one item as one text, for a person who does not see the chart.
 * The text has the place, the name and the size of the item, its group, its level, its wait and its state.
 */
export function queueItemText(item: QueueItemTexts, words: QueueWords = QUEUE_WORDS): string {
  const name = item.size === undefined ? item.name : words.item(item.name, item.size);
  return `${[item.rank, name, item.group, item.level, words.wait(item.wait), item.state].filter((part) => part !== undefined).join(". ")}.`;
}

/**
 * This function gives the queue as one text, for a person who does not see it.
 * The text has the count of the items, the longest wait and the count of the aged items. It also has the count of each run of a level.
 */
export function queueText(queue: Queue, format: QueueFormat = {}, words: QueueWords = QUEUE_WORDS): string {
  const count = queue.items.length;
  if (count === 0) return `${words.empty}.`;
  const text = queueFormat(queue, format);
  const aged = queueAges(queue).filter((age) => age.aged).length;
  const longest = largest(
    queue.items.map((item) => item.wait),
    0,
  );
  const parts = [words.count(count), words.longest(text.wait(longest))];
  if (queue.aging !== undefined || queue.items.some((item) => item.aging !== undefined)) parts.push(words.agedCount(aged));
  for (const run of queueRuns(queue)) parts.push(words.level(queue.levels?.[run.level] ?? "", run.count));
  return `${parts.join(". ")}.`;
}

/** The table of a queue: the head of each column, and one row of texts for each item. */
export interface QueueTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * This function gives the table of a queue, with one row for each item, in the order of service.
 * A row has the place, the item, its wait and its state. A queue with groups, levels or sizes has a column for each.
 * A page shows it as the table view of the chart.
 */
export function queueTable(queue: Queue, format: QueueFormat = {}, words: QueueWords = QUEUE_WORDS): QueueTable {
  const groups = queue.groups !== undefined;
  const levels = queue.levels !== undefined;
  const sizes = queue.items.some((item) => item.size !== undefined);
  const when = (on: boolean, text: string | undefined): readonly string[] => (on ? [text ?? ""] : []);
  return {
    head: [words.place, words.name, ...when(groups, words.group), ...when(levels, words.levelHead), ...when(sizes, words.size), words.waitHead, words.state],
    rows: queueItems(queue, format, words).map((item, at) => [String(at + 1), item.name, ...when(groups, item.group), ...when(levels, item.level), ...when(sizes, item.size), item.wait, item.state ?? ""]),
  };
}

/** The default space around the plot of a queue. It keeps the border of a chosen chip in the picture. */
export const QUEUE_INSET: ChartInset = { top: 2, right: 2, bottom: 2, left: 2 };

/**
 * The measures of the picture of a queue, in CSS pixels.
 * - `height`: the height of a chip.
 * - `bar`: the height of an aging bar, and `barGap` the space between a chip and its bar.
 * - `row`: the space from the top of a row of chips to the top of the next row.
 * - `head`: the height of the line of the head of a level.
 * - `gap`: the space between two chips of a row.
 * - `least` and `most`: the widths of the chip of the smallest size and of the chip of the scale.
 * - `even`: the width of each chip of a queue with no sizes.
 * - `more`: the space at the end of the last row for the text of the items that the picture has no space for.
 */
export const QUEUE_MEASURES: {
  readonly height: number;
  readonly bar: number;
  readonly barGap: number;
  readonly row: number;
  readonly head: number;
  readonly gap: number;
  readonly least: number;
  readonly most: number;
  readonly even: number;
  readonly more: number;
} = { height: 18, bar: 3, barGap: 2, row: 29, head: 20, gap: 4, least: 12, most: 96, even: 24, more: 72 };

/** The distance, in CSS pixels, at which a pointer near a chip finds the chip. A narrow chip is thus not too small for a finger. */
const CHIP_SLACK = 3;

/**
 * This function gives the width of the chip of each item, in the sequence of the items.
 * The area of a chip grows with its size. The width goes from `least` to `most` with the square root of the size over the scale.
 * A size above the scale gets the width `most`. In a queue with no sizes, each chip has the width `even`.
 */
export function queueWidths(queue: Queue): readonly number[] {
  const { least, most, even } = QUEUE_MEASURES;
  if (!queue.items.some((item) => item.size !== undefined)) return queue.items.map(() => even);
  const scale =
    queue.scale ??
    largest(
      queue.items.map((item) => item.size ?? 0),
      0,
    );
  return queue.items.map((item) => {
    const part = scale > 0 && item.size !== undefined ? Math.sqrt(Math.max(0, Math.min(1, item.size / scale))) : 0;
    return least + (most - least) * part;
  });
}

/** The options of the picture of a queue. */
export interface QueuePictureOptions {
  /** The space around the plot. The default is `QUEUE_INSET`. */
  readonly inset?: Partial<ChartInset> | undefined;
}

/** The picture of one chip: one item of the queue. */
export interface QueueChipPicture {
  /** The index of the item in the queue. */
  readonly index: number;
  /** The index of the group of the item. */
  readonly group: number;
  /** The box of the chip. */
  readonly box: Rect;
  /** The box of the aging bar below the chip, when it is empty. */
  readonly track: Rect;
  /** The full part of the aging bar. */
  readonly age: Rect;
  readonly aged: boolean;
}

/** The head of a run of a level: the name of the level at the start of its run. */
export interface QueueHeadPicture {
  /** The index of the level. */
  readonly level: number;
  /** The count of the items of the run. */
  readonly count: number;
  /** The top left corner of the line of the head. The line has the height `head` of `QUEUE_MEASURES`. */
  readonly at: Point;
}

/** The picture of a queue: the geometry of each part, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface QueuePicture {
  readonly size: ChartSize;
  /** The chips that have space in the picture, in the order of service. Each item after them has no chip. */
  readonly chips: readonly QueueChipPicture[];
  readonly heads: readonly QueueHeadPicture[];
  /**
   * The count of the items that have no chip, and the top left corner of the line of their text. The line has the height of a chip.
   * A picture with a chip for each item has no such part.
   */
  readonly more: { readonly count: number; readonly at: Point } | undefined;
}

/**
 * This function gives the picture of a queue in a box of `size`. The function needs no browser.
 * Give it data with no fault: `checkQueue` tells the faults.
 * The chips go from the left to the right in rows, in the order of service. A queue with levels has a head at the start of each run.
 * The items that have no space get one text at the end of the last row. Thus a long queue does not give more elements.
 */
export function queuePicture(queue: Queue, size: ChartSize, options: QueuePictureOptions = {}): QueuePicture {
  const { height, bar, barGap, row, head, gap, more: moreSpace } = QUEUE_MEASURES;
  const frame = plotOf(size, { ...QUEUE_INSET, ...options.inset });
  const right = frame.x + frame.w;
  const bottom = frame.y + frame.h;
  /** The height that a row of chips needs: a chip and its aging bar. */
  const tall = height + barGap + bar;
  const runs = queueRuns(queue);
  const ages = queueAges(queue);
  const chips: QueueChipPicture[] = [];
  const heads: QueueHeadPicture[] = [];
  // A plot with no area has no chip. Its text of the items with no chip is at its corner.
  if (frame.w <= 0 || frame.h <= 0) return { size, chips, heads, more: queue.items.length === 0 ? undefined : { count: queue.items.length, at: { x: frame.x, y: frame.y } } };
  let x = frame.x;
  let y = frame.y;
  /** With `true`, the row at `y` has a chip. */
  let open = false;
  let run = 0;
  let placed = 0;
  const widths = queueWidths(queue);

  for (let at = 0; at < queue.items.length; at += 1) {
    if (runs[run]?.from === at) {
      if (open) {
        y += row;
        x = frame.x;
        open = false;
      }
      if (y + head + tall > bottom) break;
      heads.push({ level: runs[run]?.level ?? 0, count: runs[run]?.count ?? 0, at: { x: frame.x, y } });
      y += head;
      run += 1;
    }
    const width = Math.min(frame.w, widths[at] ?? 0);
    if (open && x + width > right) {
      y += row;
      x = frame.x;
      open = false;
    }
    if (y + tall > bottom) break;
    const age = ages[at] ?? { part: 0, aged: false };
    const track = { x, y: y + height + barGap, w: width, h: bar };
    chips.push({ index: at, group: queue.items[at]?.group ?? 0, box: { x, y, w: width, h: height }, track, age: { ...track, w: width * age.part }, aged: age.aged });
    x += width + gap;
    open = true;
    placed += 1;
  }

  let count = queue.items.length - placed;
  if (count === 0) return { size, chips, heads, more: undefined };
  // The text of the items with no chip goes at the end of the last row. The last chips of that row give their space to it.
  // The first chip of a row stays, so a head keeps a chip after it.
  let last = chips[chips.length - 1];
  while (last !== undefined && last.box.x > frame.x && last.box.x + last.box.w + gap + moreSpace > right) {
    chips.pop();
    count += 1;
    last = chips[chips.length - 1];
  }
  return { size, chips, heads, more: { count, at: last === undefined ? { x: frame.x, y: frame.y } : { x: last.box.x + last.box.w + gap, y: last.box.y } } };
}

/**
 * This function gives the index of the item at a point of the picture, or `undefined` for a point with no chip.
 * A chip and its aging bar are one target. A point that is a small distance from a chip finds that chip.
 */
export function queueItemAt(picture: QueuePicture, point: Point): number | undefined {
  let nearest: number | undefined;
  let distance = CHIP_SLACK;
  for (const chip of picture.chips) {
    const top = chip.box.y;
    const low = chip.track.y + chip.track.h;
    const far = Math.max(chip.box.x - point.x, point.x - chip.box.x - chip.box.w, top - point.y, point.y - low, 0);
    if (far <= distance) {
      distance = far;
      nearest = chip.index;
    }
  }
  return nearest;
}

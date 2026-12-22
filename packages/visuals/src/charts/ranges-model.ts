import type { Rect } from "@mark1russell7/layout-contract";
import { axisPart, axisText, niceAxis, valueText, type AxisScale, type ChartAxis } from "./axis.ts";
import { logAxis } from "./log-axis.ts";
import { plotOf, ticksAcross, type ChartInset, type ChartSize, type ChartTick } from "./frame.ts";
import { CHART_WORDS } from "./words.ts";

/** The spread of one measure of one card: a low value, a middle value and a high value. An example is the 10th, the 50th and the 90th percentiles. */
export interface RangeValues {
  readonly low: number;
  /** The middle value. A range with no middle value has no mark in its bar. */
  readonly mid?: number | undefined;
  readonly high: number;
}

/** A measure: one quantity that each card has a range of. Each card shows a measure on the same axis, so a person can compare the cards. */
export interface RangeMeasure {
  /** The name of the measure, for example "Wait". */
  readonly name: string;
  /** The lowest value that the quantity can have, for example 0 for a time. The axis does not start below it. */
  readonly floor?: number | undefined;
  /** With `true`, each tick of the axis is a whole number. Use it for a count. The default is `false`. */
  readonly whole?: boolean | undefined;
  /** The values that the axis shows also when no card has them. Give them to keep the axis through updates. */
  readonly span?: readonly [number, number] | undefined;
  /**
   * The scale of the axis. Use `log` for values across many powers of 10, for example waits from a second to an hour. The default is `linear`.
   * A log axis can also have the value 0 and values below it: the axis is almost linear from 0 to the smallest value.
   */
  readonly scale?: AxisScale | undefined;
}

/** One fact of a card as text, for example the count of its items. */
export interface RangeFact {
  readonly name: string;
  readonly value: string;
}

/** A card: one thing that the chart compares, for example one level of a queue. */
export interface RangeCard {
  readonly name: string;
  /** The key fact of the card. Its value is at the side of the name, and the table has a column for it. */
  readonly tag?: RangeFact | undefined;
  /** One sentence about the card, below its name. */
  readonly note?: string | undefined;
  /** The other facts of the card, below the note. */
  readonly facts?: readonly RangeFact[] | undefined;
  /** The range of each measure, in the sequence of the measures. A card with no data for a measure has `undefined` at the index of the measure. */
  readonly ranges: readonly (RangeValues | undefined)[];
}

/**
 * The data of range cards: the measures, and one card for each thing that the chart compares.
 * The chart is a set of small multiples: each card has the same parts, and each measure has one axis for each card.
 */
export interface RangeCards {
  readonly measures: readonly RangeMeasure[];
  readonly cards: readonly RangeCard[];
}

/**
 * These are the codes of the faults of range cards:
 * - `number`: a number is not finite.
 * - `order`: the low value of a range is more than its middle value or its high value. Or the middle value is more than the high value.
 * - `name`: a card, a measure or a fact has no name, or two cards or two measures have one name.
 * - `count`: a card does not have one range for each measure.
 */
export const RANGE_FAULT_CODES: readonly ["number", "order", "name", "count"] = ["number", "order", "name", "count"];

/** A code of a fault of range cards. */
export type RangeFaultCode = (typeof RANGE_FAULT_CODES)[number];

/** One fault of range cards. */
export interface RangeFault {
  readonly code: RangeFaultCode;
  /** The part of the data with the fault, for example `cards[2].ranges[0].low`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of range cards. Data with no fault gives an empty list.
 * It examines the values that the types do not hold: finite numbers, the order of the values of a range, names and counts.
 * A producer of range cards uses it as a gate in its tests.
 */
export function checkRanges(data: RangeCards): readonly RangeFault[] {
  const faults: RangeFault[] = [];
  const fault = (code: RangeFaultCode, part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const finite = (part: string, value: number | undefined): boolean => {
    if (value === undefined || Number.isFinite(value)) return true;
    fault("number", part, `${part} is not a finite number: ${String(value)}`);
    return false;
  };
  /** Two values in the wrong order. */
  const order = (part: string, low: number, lowName: string, high: number, highName: string): void => {
    if (low > high) fault("order", part, `${part}.${lowName} is more than ${part}.${highName}: ${String(low)} and ${String(high)}`);
  };
  /** A name that is empty, or the name of an earlier part. */
  const named = (part: string, value: string, earlier: readonly string[]): void => {
    if (value.trim() === "") fault("name", part, `${part} is empty`);
    else if (earlier.includes(value)) fault("name", part, `${part} is the name of an earlier part: ${value}`);
  };
  const fact = (part: string, value: RangeFact): void => {
    if (value.name.trim() === "") fault("name", `${part}.name`, `${part}.name is empty`);
  };

  data.measures.forEach((measure, at) => {
    const part = `measures[${String(at)}]`;
    named(`${part}.name`, measure.name, data.measures.slice(0, at).map((item) => item.name));
    finite(`${part}.floor`, measure.floor);
    const span = measure.span;
    if (span !== undefined && finite(`${part}.span[0]`, span[0]) && finite(`${part}.span[1]`, span[1]) && span[0] > span[1]) {
      fault("order", `${part}.span`, `${part}.span[0] is more than ${part}.span[1]: ${String(span[0])} and ${String(span[1])}`);
    }
  });
  data.cards.forEach((card, at) => {
    const part = `cards[${String(at)}]`;
    named(`${part}.name`, card.name, data.cards.slice(0, at).map((item) => item.name));
    if (card.tag !== undefined) fact(`${part}.tag`, card.tag);
    card.facts?.forEach((item, index) => {
      fact(`${part}.facts[${String(index)}]`, item);
    });
    if (card.ranges.length !== data.measures.length) {
      fault("count", `${part}.ranges`, `${part} has ${String(card.ranges.length)} ranges for ${String(data.measures.length)} measures`);
    }
    card.ranges.forEach((range, index) => {
      if (range === undefined) return;
      const where = `${part}.ranges[${String(index)}]`;
      const ok = [finite(`${where}.low`, range.low), finite(`${where}.mid`, range.mid), finite(`${where}.high`, range.high)].every(Boolean);
      if (!ok) return;
      if (range.mid === undefined) order(where, range.low, "low", range.high, "high");
      else {
        order(where, range.low, "low", range.mid, "mid");
        order(where, range.mid, "mid", range.high, "high");
      }
    });
  });
  return faults;
}

/** The lowest and the highest value of a measure, over each card and the span of the measure. A measure with no value has no extent. */
function extent(data: RangeCards, measure: number): readonly [number, number] | undefined {
  let low = Infinity;
  let high = -Infinity;
  const span = data.measures[measure]?.span;
  if (span !== undefined) {
    low = span[0];
    high = span[1];
  }
  for (const card of data.cards) {
    const range = card.ranges[measure];
    if (range === undefined) continue;
    if (range.low < low) low = range.low;
    if (range.high > high) high = range.high;
  }
  return low <= high ? [low, high] : undefined;
}

/** The smallest distance from 0 of a value of a measure, except 0. A measure with no such value gives `Infinity`. */
function nearest(data: RangeCards, measure: number): number {
  let near = Infinity;
  const see = (value: number | undefined): void => {
    if (value !== undefined && value !== 0) near = Math.min(near, Math.abs(value));
  };
  data.measures[measure]?.span?.forEach(see);
  for (const { ranges } of data.cards) {
    const range = ranges[measure];
    see(range?.low);
    see(range?.mid);
    see(range?.high);
  }
  return near;
}

/**
 * This function gives the axis of each measure, in the sequence of the measures. Each card shows a measure on this axis.
 * An axis goes from the lowest value of each card to the highest, and aims at `count` steps. The option `scale` of a measure gives a log axis.
 */
export function rangeAxes(data: RangeCards, count = 5): readonly ChartAxis[] {
  return data.measures.map((measure, at) => {
    const ends = extent(data, at);
    const { floor, whole } = measure;
    if (ends === undefined) return niceAxis(0, 1, count, { whole });
    if (measure.scale !== "log") return niceAxis(ends[0], ends[1], count, { floor, whole });
    return logAxis(ends[0], ends[1], count, { floor, whole, near: nearest(data, at) });
  });
}

/** The function that gives the text of a value of a measure. A page gives it for a unit or for a different language. */
export interface RangeFormat {
  /** This function gives the text of a value of the measure with the index `measure`, for example "4 min". It also gives the texts of the ticks. */
  readonly value?: ((value: number, measure: number) => string) | undefined;
}

/**
 * This function gives the function of the texts of the values of range cards. With no function in `format`, it gives a default.
 * A default text has the decimals that its number needs, and at most two more than a tick of an axis of five steps.
 */
export function rangeFormat(data: RangeCards, format: RangeFormat = {}): (value: number, measure: number) => string {
  if (format.value !== undefined) return format.value;
  const axes = rangeAxes(data);
  return (value, measure) => {
    const axis = axes[measure];
    return axis === undefined ? String(value) : valueText(axis, value);
  };
}

/** The words of range cards. A page in a different language gives its own words. */
export interface RangeWords {
  /** The names of the three values of a range. The default names are for the 10th, the 50th and the 90th percentiles. */
  readonly low: string;
  readonly mid: string;
  readonly high: string;
  /** This function gives the text of one value of a range, from the name of the value and the text of the value. */
  readonly point: (point: string, value: string) => string;
  /** This function joins the texts of the values of a range. */
  readonly values: (parts: readonly string[]) => string;
  /** This function gives the text of a range from the texts of its two ends. */
  readonly span: (from: string, to: string) => string;
  /** This function gives the text of one value with its name, for a person who does not see the chart. */
  readonly item: (name: string, value: string) => string;
  /** The text of a measure that a card has no data for. */
  readonly none: string;
  /** This function gives the name of a measure with a log axis in the picture. Thus a person does not read its lengths as a linear axis. */
  readonly log: (measure: string) => string;
  /** This function gives the text of the count of the cards. */
  readonly count: (count: number) => string;
  /** This function gives the text of a value of a card, for example "2 s (L0)". */
  readonly at: (value: string, card: string) => string;
  /**
   * This function compares the cards on one value of a measure. It gets the text of the least value and of the largest value.
   * With one card, it gets no largest value.
   */
  readonly compare: (measure: string, point: string, least: string, most: string | undefined) => string;
  /** This function gives the place of a card in the sequence of the cards, for example "2 of 4". */
  readonly rank: (rank: number, count: number) => string;
  /** The head of the column of the names of the cards in the table. */
  readonly card: string;
  /** This function gives the head of the column of one value of a measure in the table. */
  readonly head: (measure: string, point: string) => string;
  /** The text of a chart with no card. */
  readonly empty: string;
  /** This function gives the text of a chart that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words of range cards. */
export const RANGE_WORDS: RangeWords = {
  low: "p10",
  mid: "p50",
  high: "p90",
  point: (point, value) => `${point} ${value}`,
  values: (parts) => parts.join(", "),
  span: CHART_WORDS.span,
  item: CHART_WORDS.item,
  none: "No data",
  log: (measure) => `${measure} (log)`,
  count: (count) => (count === 1 ? "1 card" : `${String(count)} cards`),
  at: (value, card) => `${value} (${card})`,
  compare: (measure, point, least, most) => (most === undefined ? `${measure} ${point} ${least}` : `${measure} ${point} from ${least} to ${most}`),
  rank: (rank, count) => `${String(rank)} of ${String(count)}`,
  card: "Card",
  head: (measure, point) => `${measure} ${point}`,
  empty: "No card",
  fault: CHART_WORDS.fault,
};

/** The texts of the values of one range. */
export interface RangeValueTexts {
  readonly low: string;
  /** The text of the middle value. A range with no middle value has no such text. */
  readonly mid: string | undefined;
  readonly high: string;
}

/** The texts of one card, for a readout, a table and a screen reader. */
export interface RangeCardTexts {
  readonly name: string;
  /** The place of the card in the sequence of the cards, for example "2 of 4". */
  readonly rank: string;
  readonly tag: RangeFact | undefined;
  readonly note: string | undefined;
  readonly facts: readonly RangeFact[];
  /** The texts of the range of each measure, in the sequence of the measures. A measure with no data has no texts. */
  readonly ranges: readonly (RangeValueTexts | undefined)[];
}

/** This function gives the texts of each card, in the sequence of the cards. The index of a card in this list is its index in the chart. */
export function rangeCardTexts(data: RangeCards, format: RangeFormat = {}, words: RangeWords = RANGE_WORDS): readonly RangeCardTexts[] {
  const text = rangeFormat(data, format);
  const count = data.cards.length;
  return data.cards.map((card, at) => ({
    name: card.name,
    rank: words.rank(at + 1, count),
    tag: card.tag,
    note: card.note,
    facts: card.facts ?? [],
    ranges: data.measures.map((_, measure) => {
      const range = card.ranges[measure];
      if (range === undefined) return undefined;
      return { low: text(range.low, measure), mid: range.mid === undefined ? undefined : text(range.mid, measure), high: text(range.high, measure) };
    }),
  }));
}

/** This function gives the text of the values of one range, for example "p10 1 s, p50 2 s, p90 9 s". A measure with no data gives the word `none`. */
export function rangeValuesText(range: RangeValueTexts | undefined, words: RangeWords = RANGE_WORDS): string {
  if (range === undefined) return words.none;
  const parts = [words.point(words.low, range.low)];
  if (range.mid !== undefined) parts.push(words.point(words.mid, range.mid));
  parts.push(words.point(words.high, range.high));
  return words.values(parts);
}

/**
 * This function gives one card as one text, for a person who does not see the chart.
 * The text has the place and the name of the card, its key fact, the range of each measure and the other facts. It does not have the note.
 */
export function rangeCardText(data: RangeCards, card: RangeCardTexts, words: RangeWords = RANGE_WORDS): string {
  const facts = (card.tag === undefined ? card.facts : [card.tag, ...card.facts]).map((fact) => words.item(fact.name, fact.value));
  const ranges = data.measures.map((measure, at) => words.item(measure.name, rangeValuesText(card.ranges[at], words)));
  return `${[card.rank, card.name, ...ranges, ...facts].join(". ")}.`;
}

/**
 * This function gives range cards as one text, for a person who does not see them.
 * The text has the count of the cards. For each measure, it has the least and the largest middle value, with the name of each card.
 * A measure with no middle value compares the high values.
 */
export function rangeText(data: RangeCards, format: RangeFormat = {}, words: RangeWords = RANGE_WORDS): string {
  const count = data.cards.length;
  if (count === 0) return `${words.empty}.`;
  const text = rangeFormat(data, format);
  const parts = [words.count(count)];
  data.measures.forEach((measure, at) => {
    const middle = data.cards.some((card) => card.ranges[at]?.mid !== undefined);
    let least: { value: number; card: string } | undefined;
    let most: { value: number; card: string } | undefined;
    let cards = 0;
    for (const card of data.cards) {
      const range = card.ranges[at];
      const value = middle ? range?.mid : range?.high;
      if (value === undefined) continue;
      cards += 1;
      if (least === undefined || value < least.value) least = { value, card: card.name };
      if (most === undefined || value > most.value) most = { value, card: card.name };
    }
    if (least === undefined || most === undefined) return;
    const point = middle ? words.mid : words.high;
    const one = (item: { value: number; card: string }): string => words.at(text(item.value, at), item.card);
    parts.push(words.compare(measure.name, point, one(least), cards > 1 ? one(most) : undefined));
  });
  return `${parts.join(". ")}.`;
}

/** The table of range cards: the head of each column, and one row of texts for each card. */
export interface RangeTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * This function gives the table of range cards, with one row for each card.
 * A row has the name of the card, the values of each measure, and the facts. A measure with no middle value has no column for it.
 * The facts have one column for each name, in the sequence of their first use. A page shows the table as the table view of the chart.
 */
export function rangeTable(data: RangeCards, format: RangeFormat = {}, words: RangeWords = RANGE_WORDS): RangeTable {
  const texts = rangeCardTexts(data, format, words);
  const middles = data.measures.map((_, at) => data.cards.some((card) => card.ranges[at]?.mid !== undefined));
  const names: string[] = [];
  for (const card of texts) {
    for (const fact of card.tag === undefined ? card.facts : [card.tag, ...card.facts]) if (!names.includes(fact.name)) names.push(fact.name);
  }
  const head = [
    words.card,
    ...data.measures.flatMap((measure, at) => [words.head(measure.name, words.low), ...(middles[at] === true ? [words.head(measure.name, words.mid)] : []), words.head(measure.name, words.high)]),
    ...names,
  ];
  const rows = texts.map((card) => {
    const facts = card.tag === undefined ? card.facts : [card.tag, ...card.facts];
    return [
      card.name,
      ...data.measures.flatMap((_, at) => {
        const range = card.ranges[at];
        return [range?.low ?? "", ...(middles[at] === true ? [range?.mid ?? ""] : []), range?.high ?? ""];
      }),
      ...names.map((name) => facts.find((fact) => fact.name === name)?.value ?? ""),
    ];
  });
  return { head, rows };
}

/**
 * The measures of the picture of a card, in CSS pixels. The picture has one row for each measure.
 * - `line`: the height of the line of the name and the value of a measure, at the top of a row.
 * - `gap`: the space between the line and the bar, and between the bar and the texts of the ticks.
 * - `bar`: the height of a bar. `mid` is the height of the mark of the middle value, across the bar.
 * - `ticks`: the height of the line of the texts of the ticks, at the bottom of a row.
 * - `space`: the space between two rows.
 * - `least`: the width of a bar with a low value that is equal to its high value. Such a bar thus stays in view.
 */
export const RANGE_MEASURES: {
  readonly line: number;
  readonly gap: number;
  readonly bar: number;
  readonly mid: number;
  readonly ticks: number;
  readonly space: number;
  readonly least: number;
} = { line: 16, gap: 2, bar: 10, mid: 16, ticks: 16, space: 8, least: 3 };

/** The default space around the rows of the picture of a card. It keeps the mark of a middle value at an end of the axis in the picture. */
export const RANGE_INSET: ChartInset = { top: 0, right: 2, bottom: 0, left: 2 };

/** The height of one row of the picture of a card, in CSS pixels, with no space below it. */
const ROW = RANGE_MEASURES.line + RANGE_MEASURES.gap + RANGE_MEASURES.bar + RANGE_MEASURES.gap + RANGE_MEASURES.ticks;

/** This function gives the height of the picture of a card with `count` measures, in CSS pixels. A card with no measure has no picture. */
export function rangeStripHeight(count: number, inset: Partial<ChartInset> = {}): number {
  if (count <= 0) return 0;
  const { top, bottom } = { ...RANGE_INSET, ...inset };
  return top + count * ROW + (count - 1) * RANGE_MEASURES.space + bottom;
}

/** The picture of a range on an axis: its bar, and the place of its middle value. */
export interface RangeBarPicture {
  /** The bar from the low value to the high value. It has the width `least` of `RANGE_MEASURES` or more. */
  readonly bar: Rect;
  /** The `x` of the middle value. A range with no middle value has no such place. */
  readonly mid: number | undefined;
}

/**
 * This function gives the bar of a range on an axis, in the box of `track`: the whole axis at the height of the bar.
 * A value out of the axis goes to the nearest end of the track. A measure with no data has no bar.
 */
export function rangeBar(range: RangeValues | undefined, axis: ChartAxis, track: Rect): RangeBarPicture | undefined {
  if (range === undefined || track.w <= 0) return undefined;
  const x = (value: number): number => track.x + Math.max(0, Math.min(1, axisPart(axis, value))) * track.w;
  const low = x(range.low);
  const high = x(range.high);
  const least = Math.min(RANGE_MEASURES.least, track.w);
  // A short bar grows to the width `least` at its middle, and it stays in the track.
  const width = Math.max(least, high - low);
  const start = Math.max(track.x, Math.min(track.x + track.w - width, (low + high) / 2 - width / 2));
  return { bar: { x: start, y: track.y, w: width, h: track.h }, mid: range.mid === undefined ? undefined : x(range.mid) };
}

/** The picture of the row of one measure of a card. */
export interface RangeRowPicture {
  /** The index of the measure. */
  readonly measure: number;
  /** The top of the line of the name and the value of the measure. The line has the height `line` of `RANGE_MEASURES`. */
  readonly top: number;
  /** The track: the whole axis, at the height of a bar. */
  readonly track: Rect;
  /** The bar of the range of the card. A measure with no data has no bar. */
  readonly bar: RangeBarPicture | undefined;
  /** The ticks of the axis of the measure, below the track. */
  readonly ticks: readonly ChartTick[];
  /** The middle `y` of the line of the texts of the ticks. */
  readonly tickY: number;
}

/** The picture of one card: the geometry of each row, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface RangeStrip {
  readonly size: ChartSize;
  readonly rows: readonly RangeRowPicture[];
}

/** The options of the picture of a card. */
export interface RangeStripOptions {
  /** The space around the rows. The default is `RANGE_INSET`. */
  readonly inset?: Partial<ChartInset> | undefined;
  /** The texts of the values: the default texts of the ticks have the decimals of the step of their axis. */
  readonly format?: RangeFormat | undefined;
}

/**
 * This function gives the picture of the card with the index `card`, in a box of the width `width`. The function needs no browser.
 * Give it data with no fault (`checkRanges` tells the faults), and the axes of `rangeAxes`. Each card thus has the same axes.
 * The picture has one row for each measure. A row has a line for the name and the value, the bar of the range, and the ticks of the axis.
 */
export function rangeStrip(data: RangeCards, card: number, width: number, axes: readonly ChartAxis[], options: RangeStripOptions = {}): RangeStrip {
  const { line, gap, bar, ticks, space } = RANGE_MEASURES;
  const inset = { ...RANGE_INSET, ...options.inset };
  const size = { width, height: rangeStripHeight(data.measures.length, inset) };
  const frame = plotOf(size, inset);
  const ranges = data.cards[card]?.ranges ?? [];
  const value = options.format?.value;
  // A strip that is narrower than its inset has a track of no width at its left edge, in the picture.
  const left = Math.min(frame.x, Math.max(0, width));
  const rows = data.measures.map((_, at): RangeRowPicture => {
    const top = frame.y + at * (ROW + space);
    const track = { x: left, y: top + line + gap, w: frame.w, h: bar };
    const axis = axes[at] ?? niceAxis(0, 1);
    const text = (tick: number): string => (value === undefined ? axisText(axis, tick) : value(tick, at));
    return { measure: at, top, track, bar: rangeBar(ranges[at], axis, track), ticks: frame.w > 0 ? ticksAcross(axis, track, text) : [], tickY: track.y + bar + gap + ticks / 2 };
  });
  return { size, rows };
}

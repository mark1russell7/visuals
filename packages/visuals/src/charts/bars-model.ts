import type { Point, Rect } from "@mark1russell7/layout-contract";
import { axisPart, axisText, niceAxis, valueText, type ChartAxis } from "./axis.ts";
import { TEXT_GAP, TICK_GAP } from "./dom.ts";
import { X_TICK_SPACE, Y_TICK_SPACE, stepCount, ticksAcross, ticksUp, type ChartSize, type ChartTick } from "./frame.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One value with its name. It is a row of the shape `categories` of `@mark1russell7/splay/shapes`, after its check, with a series as an option. */
export interface BarItem {
  /** The name of the category. */
  readonly name: string;
  readonly value: number;
  /** The name of the series. The items with no name of a series are one series. */
  readonly series?: string | null | undefined;
}

/** The data of a bar chart: one item for each value. */
export interface BarsData {
  readonly items: readonly BarItem[];
}

/**
 * The largest count of the series of a bar chart.
 * Three colors stay different for each person, also for a person who does not see each color.
 */
export const BARS_SERIES_LIMIT = 3;

/** The default count of the categories that a bar chart shows, with the category of the other names. */
export const BARS_LIMIT = 12;

/** The width of a chart, in CSS pixels, below which the bars are flat. */
export const BARS_NARROW = 480;

/**
 * These are the codes of the faults of a bar chart:
 *
 * - `number`: a value is not a finite number, or the sum of the values is not a finite number.
 * - `name`: the name of a category is empty, or a series has two values for one name.
 * - `series`: the name of a series is empty, or the data has more than `BARS_SERIES_LIMIT` series.
 */
export const BARS_FAULT_CODES = ["number", "name", "series"] as const;

/** The code of a fault of a bar chart. */
export type BarsFaultCode = (typeof BARS_FAULT_CODES)[number];

/** One fault of the data of a bar chart. */
export interface BarsFault {
  readonly code: BarsFaultCode;
  /** The part of the data with the fault, for example `items[3].value`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of the data of a bar chart. Data with no fault gives an empty list.
 * It examines the values that the types do not hold: finite numbers and the names.
 * Data with no item has no fault: it is a chart with no data.
 */
export function checkBars(data: BarsData): readonly BarsFault[] {
  const faults: BarsFault[] = [];
  const fault = (code: BarsFaultCode, part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const seen = new Map<string, Set<string>>();
  let sum = 0;
  data.items.forEach(({ name, value, series }, at) => {
    const part = `items[${String(at)}]`;
    const group = series ?? "";
    if (series !== undefined && series !== null && series.trim() === "") fault("series", `${part}.series`, `${part}.series is empty`);
    const names = seen.get(group) ?? new Set();
    seen.set(group, names);
    if (name.trim() === "") fault("name", `${part}.name`, `${part}.name is empty`);
    else if (names.has(name)) fault("name", `${part}.name`, `${part} has the name of an item before it in its series: ${name}`);
    names.add(name);
    if (Number.isFinite(value)) sum += Math.abs(value);
    else fault("number", `${part}.value`, `${part}.value is not a finite number: ${String(value)}`);
  });
  if (!Number.isFinite(sum)) fault("number", "items", "the sum of the values is too large for a number");
  if (seen.size > BARS_SERIES_LIMIT) fault("series", "items", `the data has ${String(seen.size)} series, and a bar chart has ${String(BARS_SERIES_LIMIT)} series or fewer`);
  return faults;
}

/** One value of a category: the value of one bar. */
export interface BarsCell {
  /** The value of the bar. The bar of the other names has the sum of their values. */
  readonly value: number;
  /** The indexes of the items of the data that the bar shows. Only the bar of the other names can have more than one. */
  readonly items: readonly number[];
}

/** One category of a bar chart. */
export interface BarsCategory {
  /** The names of the data in the category: one name, or each name of the category of the other names. */
  readonly names: readonly string[];
  /** This value is true for the category of the other names. */
  readonly other: boolean;
  /** The value of each series, in the sequence of the series. A series with no value for the name has no cell. */
  readonly cells: readonly (BarsCell | undefined)[];
  /** The sum of the values of the series. */
  readonly total: number;
}

/** The data of a bar chart by category, in the sequence that a picture needs. `barsSet` makes it. */
export interface BarsSet {
  /** The names of the series, in the sequence of their first items. The series of the items with no name of a series has an empty name. */
  readonly series: readonly string[];
  readonly categories: readonly BarsCategory[];
}

/** The choice of the categories of a bar chart. */
export interface BarsChoice {
  /**
   * The largest count of categories, 2 or more. The default is `BARS_LIMIT`.
   * Data with more names keeps the names with the largest values, and one last category has the sum of the other names.
   */
  readonly limit?: number | undefined;
  /** The sequence of the categories: the sequence of the data, or the largest value first. The default is `data`. */
  readonly sort?: "data" | "value" | undefined;
}

/**
 * This function gives the data of a bar chart by category. Each item of the data is in one cell, and only in one.
 * Give it data with no fault: `checkBars` tells the faults.
 */
export function barsSet(data: BarsData, choice: BarsChoice = {}): BarsSet {
  const series = [...new Set(data.items.map((item) => item.series ?? ""))];
  const byName = new Map<string, number[]>();
  data.items.forEach((item, at) => {
    const items = byName.get(item.name) ?? [];
    byName.set(item.name, items);
    items.push(at);
  });
  const category = (names: readonly string[], other: boolean): BarsCategory => {
    const items = names.flatMap((name) => byName.get(name) ?? []);
    const sum = (indexes: readonly number[]): number => indexes.reduce((all, at) => all + data.items[at]!.value, 0);
    const cells = series.map((group): BarsCell | undefined => {
      const own = items.filter((at) => (data.items[at]!.series ?? "") === group);
      return own.length === 0 ? undefined : { value: sum(own), items: own };
    });
    return { names, other, cells, total: sum(items) };
  };
  const all = [...byName.keys()].map((name) => category([name], false));
  const limit = Math.max(2, Math.floor(choice.limit ?? BARS_LIMIT));
  // A category with a large value below 0 is as important as a category with a large value above 0.
  const weight = (item: BarsCategory): number => item.cells.reduce((sum, cell) => sum + Math.abs(cell?.value ?? 0), 0);
  // The sort is stable, so equal categories keep the sequence of the data.
  const kept = new Set(all.length > limit ? [...all].sort((a, b) => weight(b) - weight(a)).slice(0, limit - 1) : all);
  const shown = all.filter((item) => kept.has(item));
  if (choice.sort === "value") shown.sort((a, b) => b.total - a.total);
  const rest = all.filter((item) => !kept.has(item)).flatMap((item) => item.names);
  return { series, categories: rest.length === 0 ? shown : [...shown, category(rest, true)] };
}

/** The functions that give the texts of the numbers of a bar chart. A page gives them for a unit or a different language. */
export interface BarsFormat {
  /** This function gives the text of a value, for example "12 jobs". */
  readonly value?: ((value: number) => string) | undefined;
}

/** The words of a bar chart. A page in a different language gives its own words. */
export interface BarsWords extends ChartWords {
  /** The name of the series of the items with no name of a series. */
  readonly value: string;
  /** The head of the column of the names in the table. */
  readonly name: string;
  /** This function gives the name of the category of the other names, from their count. */
  readonly other: (count: number) => string;
  /** The name of the sum of the series of a category. */
  readonly total: string;
}

/** The English words of a bar chart. */
export const BARS_WORDS: BarsWords = {
  ...CHART_WORDS,
  value: "Value",
  name: "Name",
  other: (count) => `Other (${String(count)})`,
  total: "Total",
};

/** This function gives the name of a category. */
export const barsName = (category: BarsCategory, words: BarsWords = BARS_WORDS): string => (category.other ? words.other(category.names.length) : (category.names[0] ?? ""));

/** This function gives the name of a series. */
const seriesName = (name: string, words: BarsWords): string => (name === "" ? words.value : name);

/** The choice of the form of a bar chart. */
export interface BarsForm {
  /** With `true`, the bars of one category are one on top of the other. The default is `false`: they are next to each other. */
  readonly stacked?: boolean | undefined;
  /** With `true`, each tick of the values is a whole number. Use it for a count. The default is `false`. */
  readonly whole?: boolean | undefined;
}

/**
 * This function gives the axis of the values. The axis always has the value 0, because a person compares the lengths of the bars.
 * A stack has the sum of its values above 0 on one side of the zero, and the sum of its values below 0 on the other side.
 */
function axisOf(set: BarsSet, form: BarsForm, count?: number): ChartAxis {
  let low = 0, high = 0;
  for (const { cells } of set.categories) {
    let below = 0, above = 0;
    for (const cell of cells) {
      const value = cell?.value ?? 0;
      below = form.stacked === true ? below + Math.min(0, value) : Math.min(below, value);
      above = form.stacked === true ? above + Math.max(0, value) : Math.max(above, value);
    }
    low = Math.min(low, below);
    high = Math.max(high, above);
  }
  return niceAxis(low, high, count, { floor: 0, whole: form.whole });
}

/**
 * This function gives the function of the texts of the values of a bar chart.
 * A default text has the decimals that its number needs. It has at most two more than a tick of an axis of five steps.
 */
export function barsFormat(set: BarsSet, format: BarsFormat = {}): (value: number) => string {
  const axis = axisOf(set, {});
  return format.value ?? ((value) => valueText(axis, value));
}

/**
 * This function gives one bar as a text, for a person who does not see the chart: the name, the series and the value.
 * In a stack with two values or more, the text also has the sum of the category.
 */
export function barText(set: BarsSet, category: number, series: number, form: BarsForm & { readonly format?: BarsFormat | undefined } = {}, words: BarsWords = BARS_WORDS): string {
  const here = set.categories[category];
  const cell = here?.cells[series];
  if (here === undefined || cell === undefined) return "";
  const text = barsFormat(set, form.format);
  const name = barsName(here, words);
  const value = text(cell.value);
  if (set.series.length === 1) return `${words.item(name, value)}.`;
  const total = form.stacked === true && here.cells.filter((item) => item !== undefined).length > 1 ? ` ${words.item(words.total, text(here.total))}.` : "";
  return `${name}. ${words.item(seriesName(set.series[series] ?? "", words), value)}.${total}`;
}

/** This function gives each bar of a chart as one text, for a screen reader. */
export function barsText(set: BarsSet, format: BarsFormat = {}, words: BarsWords = BARS_WORDS): string {
  const text = barsFormat(set, format);
  return set.categories
    .map((category) => {
      const name = barsName(category, words);
      if (set.series.length === 1) return `${words.item(name, text(category.total))}.`;
      const values = category.cells.flatMap((cell, at) => (cell === undefined ? [] : [words.item(seriesName(set.series[at] ?? "", words), text(cell.value))]));
      return `${name}. ${values.join(". ")}.`;
    })
    .join(" ");
}

/** The table of a bar chart: the head of each column, and one row of texts for each name. */
export interface BarsTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * This function gives the table of a bar chart, with one row for each name. A page shows it as the table view of the chart.
 * The table has each name of the data, also when the chart puts some names in one bar.
 */
export function barsTable(data: BarsData, format: BarsFormat = {}, words: BarsWords = BARS_WORDS): BarsTable {
  const set = barsSet(data, { limit: Infinity });
  const text = barsFormat(set, format);
  return {
    head: [words.name, ...set.series.map((name) => seriesName(name, words))],
    rows: set.categories.map((category) => [barsName(category, words), ...category.cells.map((cell) => (cell === undefined ? "" : text(cell.value)))]),
  };
}

/** The direction of the bars: `up` from the bottom to the top, or `flat` from the left to the right with one row for each name. */
export type BarsDirection = "up" | "flat";

/** The options of the picture of a bar chart, with no size. */
export interface BarsPictureOptions extends BarsForm {
  /** The direction of the bars. With `auto`, the bars are flat on a narrow chart, and where a name does not fit below its bar. The default is `auto`. */
  readonly direction?: BarsDirection | "auto" | undefined;
  readonly format?: BarsFormat | undefined;
  readonly words?: BarsWords | undefined;
  /** This function gives the width of a text of the chart, in CSS pixels. The default is an estimate that needs no browser. The estimate also replaces a width of 0. */
  readonly measure?: ((text: string) => number) | undefined;
}

/** The options of the model of a bar chart. */
export interface BarsModelOptions extends BarsPictureOptions, BarsChoice {
  readonly size: ChartSize;
}

/** A text of the picture of a bar chart, with its place. */
export interface BarsLabel {
  readonly text: string;
  /** The place of the side `align` of the text. */
  readonly x: number;
  /** The place of the middle of the height of the text. */
  readonly y: number;
  readonly align: ChartTick["align"];
  /** The box of the text. No two boxes of a chart overlap. */
  readonly box: Rect;
}

/** One bar in the picture. */
export interface Bar {
  /** The index of the category in the set. */
  readonly category: number;
  /** The index of the series in the set. */
  readonly series: number;
  readonly value: number;
  /** The indexes of the items of the data that the bar shows. */
  readonly items: readonly number[];
  readonly box: Rect;
  /** The part of the picture for the bar, across its direction. A pointer in this part chooses the bar, also above a short bar. */
  readonly from: number;
  readonly to: number;
  /** This value is true for a bar that has its end free: no bar of the same stack is after it. */
  readonly last: boolean;
}

/** The model of a bar chart: the geometry of each part, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface BarsModel {
  /** The size of the picture. Flat bars have the height that their rows need, and not the height of the options. */
  readonly size: ChartSize;
  readonly direction: BarsDirection;
  readonly plot: Rect;
  /** The axis of the values. It always has the value 0. */
  readonly axis: ChartAxis;
  /** The place of each tick of the values: a `y` for bars that go up, and an `x` for flat bars. */
  readonly grid: readonly number[];
  /** The place of the value 0, as for `grid`. */
  readonly zero: number;
  /** The bars, by category and then by series. */
  readonly bars: readonly Bar[];
  /** The name of each category. A name that does not fit is shorter, and it ends with "…". */
  readonly names: readonly BarsLabel[];
  /** The value at the end of each bar, or of each stack. A chart with no space for one of them has none. */
  readonly values: readonly BarsLabel[];
  /** The texts of the ticks. Some texts go when they have no space. */
  readonly ticks: readonly BarsLabel[];
}

/** The height of a text of the chart, in CSS pixels. */
const LINE = 14;

/** The space between two bars of one category, in CSS pixels. */
const BAR_GAP = 2;

/** The largest thickness of a bar, in CSS pixels. */
const BAR_MOST = 40;

/** The part of the space of a category that its bars use. The other part is the space between two categories. */
const GROUP_PART = 0.76;

/** The space of one flat bar, with its gap, in CSS pixels. A text has space in it. */
const ROW = 18;

/** The space between the rows of two categories of flat bars, in CSS pixels. */
const ROW_GAP = 10;

/** The space between a bar and its value, in CSS pixels. */
const VALUE_GAP = 4;

/** The largest part of the width of a chart that the names of flat bars use. */
const NAME_PART = 0.4;

/** This function estimates the width of a text, in CSS pixels. A wide letter has the height of the text. */
const estimate = (text: string): number => [...text].reduce((sum, letter) => sum + ((letter.codePointAt(0) ?? 0) < 0x1100 ? 7.5 : 13), 0);

/** This function gives the measure of a picture. A browser gives the width 0 for a picture that is not in view. */
const measureOf =
  (options: BarsPictureOptions): ((text: string) => number) =>
  (text) =>
    options.measure?.(text) || estimate(text);

/** This function makes a text shorter until it fits in a width. A width with no space for one letter gives an empty text. */
function shorter(text: string, width: number, measure: (text: string) => number): string {
  if (measure(text) <= width) return text;
  const letters = [...text];
  const cut = (count: number): string => `${letters.slice(0, count).join("").trimEnd()}…`;
  // The search gives the largest count of letters that fits.
  let low = 0, high = letters.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (measure(cut(middle)) <= width) low = middle;
    else high = middle - 1;
  }
  return low > 0 && measure(cut(low)) <= width ? cut(low) : "";
}

/** This function tells if two boxes are nearer than a gap. */
const near = (a: Rect, b: Rect, gap: number): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h && b.y < a.y + a.h;

/** This function keeps the first text and each text at an equal count after it, so that no two texts overlap. */
function thin(labels: readonly BarsLabel[]): readonly BarsLabel[] {
  for (let every = 1; every < labels.length; every += 1) {
    const kept = labels.filter((_, at) => at % every === 0);
    if (kept.every((label, at) => kept.slice(0, at).every((other) => !near(label.box, other.box, TEXT_GAP)))) return kept;
  }
  return labels.slice(0, 1);
}

/** The largest width of a list of texts. */
const widest = (texts: readonly string[], measure: (text: string) => number): number => texts.reduce((most, text) => Math.max(most, measure(text)), 0);

/**
 * This function gives the direction of the bars for a chart of a width.
 * With `auto`, a chart below `BARS_NARROW` has flat bars. A wider chart has flat bars when a name does not fit below its bar.
 */
export function barsDirection(set: BarsSet, width: number, options: BarsPictureOptions = {}): BarsDirection {
  if (options.direction !== undefined && options.direction !== "auto") return options.direction;
  if (width < BARS_NARROW) return "flat";
  const measure = measureOf(options);
  const axis = axisOf(set, options);
  const write = options.format?.value ?? ((value: number): string => axisText(axis, value));
  const slot = (width - widest(axis.ticks.map(write), measure) - TICK_GAP) / Math.max(1, set.categories.length);
  return widest(set.categories.map((category) => barsName(category, options.words)), measure) + TEXT_GAP <= slot ? "up" : "flat";
}

/**
 * This function gives the picture of a set of categories for a box of `size`. The function needs no browser.
 * Flat bars use only the width of the box: the height of the picture comes from the count of their rows.
 * A set with no category gives a picture with no bar and no text.
 */
export function barsPicture(set: BarsSet, size: ChartSize, options: BarsPictureOptions = {}): BarsModel {
  const measure = measureOf(options);
  const direction = barsDirection(set, size.width, options);
  const flat = direction === "flat";
  const stacked = options.stacked === true;
  const count = set.categories.length;
  const names = set.categories.map((category) => barsName(category, options.words));
  /** The bars of one category that are next to each other. */
  const lanes = stacked ? 1 : Math.max(1, set.series.length);
  const said = barsFormat(set, options.format);

  /** The texts at the ends of the bars: one for each bar, or one for each stack. */
  const ends = set.categories.flatMap((category, at) =>
    stacked
      ? [{ category: at, lane: 0, value: category.total, text: said(category.total) }]
      : category.cells.flatMap((cell, lane) => (cell === undefined ? [] : [{ category: at, lane, value: cell.value, text: said(cell.value) }])),
  );
  const above = widest(ends.filter((end) => end.value >= 0).map((end) => end.text), measure);
  const below = widest(ends.filter((end) => end.value < 0).map((end) => end.text), measure);

  // The box of the plot. The texts of the chart are around it.
  const axisFor = (length: number, space: number): ChartAxis => axisOf(set, options, stepCount(length, space, 8));
  let plot: Rect;
  let axis: ChartAxis;
  const row = lanes * ROW + ROW_GAP;
  const space = (text: number): number => (text > 0 ? text + VALUE_GAP : 0);
  if (flat) {
    const column = Math.min(widest(names, measure), Math.max(0, size.width) * NAME_PART);
    const left = Math.ceil(column) + TICK_GAP + space(below);
    plot = { x: left, y: ROW_GAP / 2, w: Math.max(0, size.width - left - Math.max(TEXT_GAP, space(above))), h: count * row };
    axis = axisFor(plot.w, X_TICK_SPACE);
  } else {
    const top = LINE + VALUE_GAP, foot = LINE + TICK_GAP + (below > 0 ? LINE + VALUE_GAP : 0);
    const h = Math.max(0, size.height - top - foot);
    axis = axisFor(h, Y_TICK_SPACE);
    const left = Math.ceil(widest(axis.ticks.map((value) => options.format?.value?.(value) ?? axisText(axis, value)), measure)) + TICK_GAP + 2;
    plot = { x: left, y: top, w: Math.max(0, size.width - left - 2), h };
  }

  /** The length of the axis of the values, and the space of one category on the other axis. */
  const length = flat ? plot.w : plot.h;
  const slot = flat ? row : count === 0 ? 0 : plot.w / count;
  const pitch = flat ? ROW : Math.min(BAR_MOST + BAR_GAP, (slot * GROUP_PART) / lanes);
  const thick = Math.max(0, pitch - Math.min(BAR_GAP, pitch / 4));
  const zero = flat ? plot.x + axisPart(axis, 0) * length : plot.y + (1 - axisPart(axis, 0)) * length;
  // A length comes from its value only, and not from the two places of its ends. Thus a larger value never has a shorter bar.
  const lengthOf = (value: number): number => (Math.abs(value) / (axis.max - axis.min)) * length;
  /** The start of a lane of a category, on the axis across the bars. */
  const laneAt = (category: number, lane: number): number => (flat ? plot.y : plot.x) + category * slot + (slot - lanes * pitch) / 2 + lane * pitch;
  /** The box of a bar from `start`, a length from the zero, on the side of the sign of its value. */
  const boxOf = (category: number, lane: number, value: number, start: number): Rect => {
    const long = lengthOf(value), across = laneAt(category, lane) + (pitch - thick) / 2, less = value < 0;
    return flat ? { x: less ? zero - start - long : zero + start, y: across, w: long, h: thick } : { x: across, y: less ? zero + start : zero - start - long, w: thick, h: long };
  };

  const bars = set.categories.flatMap((category, at): Bar[] => {
    // The length of the stack on each side of the zero.
    let up = 0, down = 0;
    const made = category.cells.flatMap((cell, series): Omit<Bar, "last">[] => {
      if (cell === undefined) return [];
      const lane = stacked ? 0 : series, less = cell.value < 0;
      const box = boxOf(at, lane, cell.value, !stacked ? 0 : less ? down : up);
      if (less) down += lengthOf(cell.value);
      else up += lengthOf(cell.value);
      const from = stacked ? laneAt(at, 0) - (slot - pitch) / 2 : laneAt(at, lane);
      return [{ category: at, series, value: cell.value, items: cell.items, box, from, to: from + (stacked ? slot : pitch) }];
    });
    return made.map((bar, index) => ({ ...bar, last: !stacked || !made.slice(index + 1).some((other) => other.value !== 0 && other.value < 0 === bar.value < 0) }));
  });

  const label = (text: string, x: number, y: number, align: ChartTick["align"]): BarsLabel => {
    const w = measure(text);
    return { text, x, y, align, box: { x: align === "start" ? x : align === "end" ? x - w : x - w / 2, y: y - LINE / 2, w, h: LINE } };
  };

  /** The end of the bar or of the stack with a text. */
  const endOf = (category: number, lane: number, less: boolean): number =>
    bars.reduce((end, { box, ...bar }) => {
      if (bar.category !== category || (!stacked && bar.series !== lane) || bar.value < 0 !== less) return end;
      const at = flat ? (less ? box.x : box.x + box.w) : less ? box.y + box.h : box.y;
      return flat === less ? Math.min(end, at) : Math.max(end, at);
    }, zero);
  // A bar with no bar next to it has the whole space of its category for its text.
  const wide = flat || Math.max(above, below) + VALUE_GAP <= (lanes === 1 ? slot : pitch);
  const values = !wide
    ? []
    : ends.map(({ category, lane, value, text }) => {
        const less = value < 0, middle = laneAt(category, lane) + pitch / 2;
        // Flat bars go to the right, and bars that go up have a smaller `y` at their end.
        const end = endOf(category, lane, less);
        if (flat) return label(text, end + (less ? -VALUE_GAP : VALUE_GAP), middle, less ? "end" : "start");
        return label(text, middle, end + (less ? 1 : -1) * (VALUE_GAP / 2 + LINE / 2), "middle");
      });

  const foot = plot.y + plot.h + TICK_GAP + LINE / 2;
  const nameLabels = names.flatMap((name, at) => {
    const middle = (flat ? plot.y : plot.x) + (at + 0.5) * slot;
    const text = shorter(name, flat ? plot.x - space(below) - TICK_GAP : slot - VALUE_GAP, measure);
    if (text === "") return [];
    return [flat ? label(text, plot.x - space(below) - TICK_GAP, middle, "end") : label(text, middle, foot + (below > 0 ? LINE + VALUE_GAP : 0), "middle")];
  });

  const write = options.format?.value ?? ((value: number): string => axisText(axis, value));
  const marks = count === 0 ? [] : flat ? ticksAcross(axis, plot, write) : ticksUp(axis, plot, write);
  return {
    size: flat ? { width: size.width, height: count === 0 ? 0 : foot + LINE / 2 } : size,
    direction,
    plot,
    axis,
    grid: marks.map((tick) => tick.at),
    zero,
    bars,
    names: nameLabels,
    values,
    ticks: thin(marks.map((tick) => (flat ? label(tick.text, tick.at, foot, tick.align) : label(tick.text, plot.x - TICK_GAP, tick.at, "end")))),
  };
}

/**
 * This function gives the model of a bar chart from its data: the scale, the ticks, the bars and the texts.
 * The function needs no browser. Give it data with no fault: `checkBars` tells the faults.
 */
export function barsModel(data: BarsData, options: BarsModelOptions): BarsModel {
  return barsPicture(barsSet(data, options), options.size, options);
}

/** This function gives the distance of a place from a range: 0 in the range. */
const away = (at: number, from: number, to: number): number => Math.max(0, from - at, at - to);

/**
 * This function gives the index of the bar that is nearest to a place of the picture, or `undefined` for a chart with no bar.
 * The place across the bars comes first, so a pointer above a short bar chooses that bar. In a stack, the place along the bars then gives the bar.
 */
export function barAt(model: BarsModel, place: Point): number | undefined {
  const flat = model.direction === "flat";
  let nearest: number | undefined;
  let best: readonly [number, number] = [Infinity, Infinity];
  model.bars.forEach(({ box, from, to }, index) => {
    const across = away(flat ? place.y : place.x, from, to);
    const along = flat ? away(place.x, box.x, box.x + box.w) : away(place.y, box.y, box.y + box.h);
    if (across > best[0] || (across === best[0] && along >= best[1])) return;
    best = [across, along];
    nearest = index;
  });
  return nearest;
}

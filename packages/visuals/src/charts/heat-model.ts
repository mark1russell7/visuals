import type { Point, Rect } from "@mark1russell7/layout-contract";
import { axisText, niceAxis, valueText, type ChartAxis } from "./axis.ts";
import { TEXT_GAP, TICK_GAP } from "./dom.ts";
import type { ChartSize, ChartTick } from "./frame.ts";
import type { ChartOmission } from "./parts.ts";
import { estimateWidth, shorterText } from "../text-fit.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One value of a pair of a row and a column. It is a row of the shape `matrix` of `@mark1russell7/splay/shapes`, after its check. */
export interface HeatItem {
  readonly row: string;
  readonly column: string;
  readonly value: number;
}

/** The data of a heat map: one item for each pair of a row and a column. A group by two columns of a table gives this data. */
export interface HeatData {
  readonly cells: readonly HeatItem[];
}

/** The default count of the steps of the color scale that a heat map asks for. The scale has this count or one more. */
export const HEAT_STEPS = 5;

/**
 * The count of the colors of the style sheet, from the lightest to the strongest. Each step of a scale has one of these colors.
 * A person who does not see each color still tells them apart, because each color has a different lightness.
 */
export const HEAT_LEVELS = 7;

/** The smallest and the largest count of steps that the option `steps` accepts. A scale has at most one more step, so it has at most `HEAT_LEVELS` steps. */
export const HEAT_STEP_RANGE: { readonly min: 2; readonly max: 6 } = { min: 2, max: 6 };

/**
 * These are the codes of the faults of a heat map:
 *
 * - `number`: a value is not a finite number.
 * - `name`: the name of a row or of a column is empty.
 * - `pair`: two items have the same row and the same column.
 */
export const HEAT_FAULT_CODES = ["number", "name", "pair"] as const;

/** The code of a fault of a heat map. */
export type HeatFaultCode = (typeof HEAT_FAULT_CODES)[number];

/** One fault of the data of a heat map. */
export interface HeatFault {
  readonly code: HeatFaultCode;
  /** The part of the data with the fault, for example `cells[3].value`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of the data of a heat map. Data with no fault gives an empty list.
 * Data with no item has no fault: it is a heat map with no data.
 */
export function checkHeat(data: HeatData): readonly HeatFault[] {
  const faults: HeatFault[] = [];
  const seen = new Map<string, Set<string>>();
  data.cells.forEach(({ row, column, value }, at) => {
    const part = `cells[${String(at)}]`;
    if (row.trim() === "") faults.push({ code: "name", part: `${part}.row`, message: `${part}.row is empty` });
    if (column.trim() === "") faults.push({ code: "name", part: `${part}.column`, message: `${part}.column is empty` });
    const columns = seen.get(row) ?? new Set();
    seen.set(row, columns);
    if (columns.has(column)) faults.push({ code: "pair", part, message: `${part} has the row and the column of an item before it: ${row}, ${column}` });
    columns.add(column);
    if (!Number.isFinite(value)) faults.push({ code: "number", part: `${part}.value`, message: `${part}.value is not a finite number: ${String(value)}` });
  });
  return faults;
}

/** The data of a heat map as a grid: the names of the rows and of the columns, and the item of each pair. `heatSet` makes it. */
export interface HeatSet {
  /** The names of the rows, in the sequence of their first items. */
  readonly rows: readonly string[];
  /** The names of the columns, in the sequence of their first items. */
  readonly columns: readonly string[];
  /** The index of the item of each pair, by row and then by column. A pair with no item has `undefined`. */
  readonly items: readonly (readonly (number | undefined)[])[];
}

/**
 * This function gives the data of a heat map as a grid. Each pair of a row and a column has one place, also a pair with no item.
 * Give it data with no fault: `checkHeat` tells the faults. With two items for one pair, the first item stays.
 */
export function heatSet(data: HeatData): HeatSet {
  const rows = [...new Set(data.cells.map((item) => item.row))];
  const columns = [...new Set(data.cells.map((item) => item.column))];
  const rowAt = new Map(rows.map((name, at) => [name, at]));
  const columnAt = new Map(columns.map((name, at) => [name, at]));
  const items = rows.map((): (number | undefined)[] => columns.map(() => undefined));
  data.cells.forEach((item, at) => {
    const line = items[rowAt.get(item.row) ?? 0];
    const column = columnAt.get(item.column) ?? 0;
    if (line !== undefined && line[column] === undefined) line[column] = at;
  });
  return { rows, columns, items };
}

/** One step of the color scale: a range of values with one color. */
export interface HeatStep {
  /** The index of the step. The first step has the smallest values. */
  readonly index: number;
  /** The color of the step, from 1 (the lightest) to `HEAT_LEVELS` (the strongest). A larger index does not have a lighter color. */
  readonly level: number;
  /** The start of the range. A value at the start is in this step. */
  readonly from: number;
  /** The end of the range. A value at the end is in the next step. The last step also has the value at its end. */
  readonly to: number;
}

/** The color scale of a heat map. */
export interface HeatScale {
  /** The range of the values, with the ends of the steps as its ticks. */
  readonly axis: ChartAxis;
  /** The steps, from the smallest values to the largest values. A scale with no value has no step. */
  readonly steps: readonly HeatStep[];
}

/** The options of the color scale of a heat map. */
export interface HeatScaleOptions {
  /** The count of the steps that the scale asks for. The scale has this count or one more. The default is `HEAT_STEPS`. */
  readonly steps?: number | undefined;
  /** With `true`, the end of each step is a whole number. Use it for a count. The default is `false`. */
  readonly whole?: boolean | undefined;
}

/** This function gives the count of steps that a scale asks for: the option, if it is a whole number in `HEAT_STEP_RANGE`. */
const stepCountOf = (options: HeatScaleOptions): number => {
  const asked = options.steps;
  return asked !== undefined && Number.isInteger(asked) && asked >= HEAT_STEP_RANGE.min && asked <= HEAT_STEP_RANGE.max ? asked : HEAT_STEPS;
};

/**
 * This function gives the color of a step from its index and the count of steps. The colors spread over each level of the style sheet.
 * The level increases with the index, so a larger value does not have a lighter color. One step has the middle level.
 */
export function heatLevel(index: number, count: number): number {
  if (count <= 1) return Math.ceil(HEAT_LEVELS / 2);
  const at = Math.min(count - 1, Math.max(0, index));
  return 1 + Math.round((at * (HEAT_LEVELS - 1)) / (count - 1));
}

/**
 * This function gives the color scale of a set of values. The ends of the steps are round numbers: 1, 2 or 5 times a power of 10.
 * A value that is not finite is not in the scale. A set with no finite value gives a scale with no step.
 */
export function heatScale(values: readonly number[], options: HeatScaleOptions = {}): HeatScale {
  let low = Infinity, high = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  const nice = niceAxis(low, high, stepCountOf(options), { whole: options.whole });
  if (low > high) return { axis: nice, steps: [] };
  // A value near 0 that is smaller than each normal number can be out of the round range. Then the range grows to the value.
  const axis = { ...nice, min: Math.min(nice.min, low), max: Math.max(nice.max, high) };
  // An axis with too many ticks for the colors of the style sheet gets steps of equal size.
  // An axis near the ends of the numbers of the computer can have no tick at an end. It also gets steps of equal size.
  const round = axis.ticks.length >= 2 && axis.ticks.length - 1 <= HEAT_LEVELS && axis.ticks[0] === axis.min && axis.ticks.at(-1) === axis.max;
  const ticks = round ? axis.ticks : equalTicks(axis.min, axis.max, stepCountOf(options));
  const count = ticks.length - 1;
  const steps = ticks.slice(0, -1).map((from, index): HeatStep => ({ index, level: heatLevel(index, count), from, to: ticks[index + 1] ?? axis.max }));
  return { axis: { ...axis, ticks }, steps };
}

/** This function gives the ends of `count` steps of equal size from `min` to `max`. */
const equalTicks = (min: number, max: number, count: number): readonly number[] =>
  // The sum of two parts does not overflow, and the difference of two large ends can.
  Array.from({ length: count + 1 }, (_, at) => (at === 0 ? min : at === count ? max : Math.min(max, Math.max(min, min * (1 - at / count) + max * (at / count)))));

/**
 * This function gives the index of the step of a value. A value below the first step is in the first step, and a value above the last step is in the last step.
 * The index does not decrease when the value increases. A scale with no step, or a value that is not finite, gives `undefined`.
 */
export function heatStep(scale: HeatScale, value: number): number | undefined {
  if (scale.steps.length === 0 || !Number.isFinite(value)) return undefined;
  let index = 0;
  for (const step of scale.steps) if (value >= step.from) index = step.index;
  return index;
}

/** The functions that give the texts of the numbers of a heat map. A page gives them for a unit or a different language. */
export interface HeatFormat {
  /** This function gives the text of a value, for example "12 jobs". */
  readonly value?: ((value: number) => string) | undefined;
}

/** The words of a heat map. A page in a different language gives its own words. */
export interface HeatWords extends ChartWords {
  /** The text of a pair with no value. */
  readonly none: string;
  /** This function gives the text of a cell for a screen reader, from the names of its row and column and its value. */
  readonly cell: (row: string, column: string, value: string) => string;
}

/** The English words of a heat map. */
export const HEAT_WORDS: HeatWords = {
  ...CHART_WORDS,
  none: "No value",
  cell: (row, column, value) => `${row}, ${column}: ${value}`,
};

/** The options of the picture of a heat map, with no size. */
export interface HeatPictureOptions extends HeatScaleOptions {
  readonly format?: HeatFormat | undefined;
  readonly words?: HeatWords | undefined;
  /** This function gives the width of a text of the chart, in CSS pixels. The default is an estimate that needs no browser. The estimate also replaces a width of 0. */
  readonly measure?: ((text: string) => number) | undefined;
}

/** The options of the model of a heat map. */
export interface HeatModelOptions extends HeatPictureOptions {
  /** The size of the box of the chart. The heat map uses its width. Its height comes from the count of the rows. */
  readonly size: ChartSize;
}

/** A name of a row or of a column, with its place. */
export interface HeatLabel {
  /** The text in the picture. A name that does not fit is shorter, and it ends with "…". A name with no space for one letter has an empty text. */
  readonly text: string;
  /** The full name. A screen reader reads it. */
  readonly name: string;
  /** The place of the side `align` of the text. */
  readonly x: number;
  /** The place of the middle of the height of the text. */
  readonly y: number;
  readonly align: ChartTick["align"];
  readonly box: Rect;
}

/** One cell of the picture of a heat map: one pair of a row and a column. */
export interface HeatCell {
  /** The index of the row in the set. */
  readonly row: number;
  /** The index of the column in the set. */
  readonly column: number;
  /** The value of the pair, or `undefined` for a pair with no item. */
  readonly value: number | undefined;
  /** The index of the item of the data, or `undefined` for a pair with no item. */
  readonly item: number | undefined;
  /** The index of the step of the value, or `undefined` for a pair with no item. */
  readonly step: number | undefined;
  /** The color of the step, from 1 to `HEAT_LEVELS`, or `undefined` for a pair with no item. */
  readonly level: number | undefined;
  /** This value is true for a strong color. The number on a strong color has the color of the surface, so it stays clear. */
  readonly strong: boolean;
  readonly box: Rect;
  /** The text of the value, or the text of a pair with no value. */
  readonly text: string;
  /** This value is true when the text of the value fits in the cell. The cell shows its number only then. */
  readonly fits: boolean;
  /** The whole cell as one text, for a screen reader: the row, the column and the value. */
  readonly label: string;
}

/** One entry of the legend of a heat map: a step with the text of its range. */
export interface HeatLegendEntry {
  readonly step: number;
  readonly level: number;
  /** The range of the step, for example "20 to 40". */
  readonly text: string;
}

/** The model of a heat map: the geometry of each part, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface HeatModel {
  /** The size of the picture. Its height comes from the count of the rows, and not from the options. */
  readonly size: ChartSize;
  /** The box of the cells. */
  readonly plot: Rect;
  readonly scale: HeatScale;
  /** The cells, by row and then by column. Each pair of a row and a column has one cell. */
  readonly cells: readonly HeatCell[];
  /** The name of each row, at the left of its cells. */
  readonly rows: readonly HeatLabel[];
  /** The name of each column, above its cells. */
  readonly columns: readonly HeatLabel[];
  /** The steps of the scale, with the texts of their ranges. */
  readonly legend: readonly HeatLegendEntry[];
}

/** The lowest color with a strong color. Its number has the color of the surface. */
const STRONG_LEVEL = 5;

/** The height of a text of the chart, in CSS pixels. */
const LINE = 14;

/** The height of one row of cells, in CSS pixels. */
export const HEAT_ROW = 28;

/** The space between the side of a cell and its number, in CSS pixels. */
const CELL_PAD = 4;

/** The largest part of the width of a chart that the names of the rows use. */
const NAME_PART = 0.35;

/** This function gives the measure of a picture. A browser gives the width 0 for a picture that is not in view. */
const measureOf =
  (options: HeatPictureOptions): ((text: string) => number) =>
  (text) =>
    options.measure?.(text) || estimateWidth(text);

/**
 * This function gives the function of the texts of the values of a heat map.
 * A default text has the decimals that its number needs. It has at most two more than an end of a step.
 */
export function heatFormat(scale: HeatScale, format: HeatFormat = {}): (value: number) => string {
  return format.value ?? ((value) => valueText(scale.axis, value));
}

/** This function gives the legend of a scale: the text of the range of each step. The ends of the steps have the decimals of the step. */
export function heatLegend(scale: HeatScale, format: HeatFormat = {}, words: HeatWords = HEAT_WORDS): readonly HeatLegendEntry[] {
  const write = format.value ?? ((value: number): string => axisText(scale.axis, value));
  return scale.steps.map((step) => ({ step: step.index, level: step.level, text: words.span(write(step.from), write(step.to)) }));
}

/**
 * This function gives the parts of the options of a heat map that its picture does not use, with the reason.
 * The part is a count of steps that is not a whole number in `HEAT_STEP_RANGE`. The view logs the parts as warnings through otel-ts.
 */
export function heatOmissions(options: HeatScaleOptions = {}): readonly ChartOmission[] {
  const asked = options.steps;
  if (asked === undefined || stepCountOf(options) === asked) return [];
  return [{ part: "steps", message: `steps is not a whole number from ${String(HEAT_STEP_RANGE.min)} to ${String(HEAT_STEP_RANGE.max)}: ${String(asked)}` }];
}

/** This function gives the largest width of a list of texts. */
const widest = (texts: readonly string[], measure: (text: string) => number): number => texts.reduce((most, text) => Math.max(most, measure(text)), 0);

/** This function gives the values of the items of a set. */
const valuesOf = (data: HeatData, set: HeatSet): readonly number[] => set.items.flatMap((line) => line.flatMap((at) => (at === undefined ? [] : [data.cells[at]?.value ?? NaN])));

/**
 * This function gives the picture of a heat map for a box of `size`. The function needs no browser.
 * The picture uses only the width of the box: its height comes from the count of the rows.
 * A set with no row gives a picture with no cell and no text.
 */
export function heatPicture(data: HeatData, set: HeatSet, size: ChartSize, options: HeatPictureOptions = {}): HeatModel {
  const measure = measureOf(options);
  const words = options.words ?? HEAT_WORDS;
  const scale = heatScale(valuesOf(data, set), options);
  const write = heatFormat(scale, options.format);
  const width = Math.max(0, size.width);
  const names = Math.min(Math.ceil(widest(set.rows, measure)), width * NAME_PART);
  const top = set.columns.length === 0 ? 0 : LINE + TICK_GAP;
  const left = set.rows.length === 0 ? 0 : names + TICK_GAP;
  const plot: Rect = { x: left, y: top, w: Math.max(0, width - left), h: set.rows.length * HEAT_ROW };
  const slot = set.columns.length === 0 ? 0 : plot.w / set.columns.length;

  const label = (text: string, name: string, x: number, y: number, align: ChartTick["align"]): HeatLabel => {
    const w = measure(text);
    return { text, name, x, y, align, box: { x: align === "start" ? x : align === "end" ? x - w : x - w / 2, y: y - LINE / 2, w, h: LINE } };
  };
  const rows = set.rows.map((name, at) => label(shorterText(name, names, measure), name, left - TICK_GAP, top + (at + 0.5) * HEAT_ROW, "end"));
  const columns = set.columns.map((name, at) => label(shorterText(name, slot - TEXT_GAP / 2, measure), name, left + (at + 0.5) * slot, LINE / 2, "middle"));

  const cells = set.items.flatMap((line, row) =>
    line.map((item, column): HeatCell => {
      const value = item === undefined ? undefined : data.cells[item]?.value;
      const step = value === undefined ? undefined : heatStep(scale, value);
      const level = step === undefined ? undefined : scale.steps[step]?.level;
      const text = value === undefined ? words.none : write(value);
      const box: Rect = { x: left + column * slot, y: top + row * HEAT_ROW, w: slot, h: HEAT_ROW };
      return {
        row,
        column,
        value,
        item,
        step,
        level,
        strong: level !== undefined && level >= STRONG_LEVEL,
        box,
        text,
        fits: value !== undefined && measure(text) + 2 * CELL_PAD <= slot && LINE <= HEAT_ROW,
        label: words.cell(set.rows[row] ?? "", set.columns[column] ?? "", text),
      };
    }),
  );
  return {
    size: { width, height: set.rows.length === 0 ? 0 : plot.y + plot.h },
    plot,
    scale,
    cells,
    rows,
    columns,
    legend: heatLegend(scale, options.format, words),
  };
}

/**
 * This function gives the model of a heat map from its data: the cells, the color scale with its steps, the legend and the names.
 * The function needs no browser. Give it data with no fault: `checkHeat` tells the faults.
 */
export function heatModel(data: HeatData, options: HeatModelOptions): HeatModel {
  return heatPicture(data, heatSet(data), options.size, options);
}

/** This function gives the index of the cell at a place of the picture, or `undefined` for a place out of the cells. */
export function heatAt(model: HeatModel, place: Point): number | undefined {
  const index = model.cells.findIndex(({ box }) => place.x >= box.x && place.x < box.x + box.w && place.y >= box.y && place.y < box.y + box.h);
  return index < 0 ? undefined : index;
}

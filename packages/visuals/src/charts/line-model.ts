import type { Point, Rect } from "@mark1russell7/layout-contract";
import { axisText, fixedAxis, niceAxis, valueText, type AxisRule, type ChartAxis } from "./axis.ts";
import { X_TICK_SPACE, Y_TICK_SPACE, linesAcross, nearestAt, pathOf, placeIn, plotOf, stepCount, ticksAcross, ticksUp, type ChartInset, type ChartSize, type ChartTick } from "./frame.ts";
import { drawnReferences, referenceOmissions, titleOf, usedLimits, type AxisLimits, type AxisTitles, type ChartOmission, type ChartReference, type ReferenceTone, type UsedLimits } from "./parts.ts";
import { TIME_LIMIT, timeAxis, timeTexts, timeTicks, type TimeAxis } from "./time-axis.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One value of a series at one time. It is a row of the shape `time-series` of `@mark1russell7/splay/shapes`, after its check. */
export interface LinePoint {
  /** The time, in milliseconds after 1970-01-01, 00:00 UTC. */
  readonly time: number;
  readonly value: number;
  /** The name of the series. The points with no name are one series. */
  readonly series?: string | null | undefined;
  /** The lower end of the band at this time. A point has the two ends of the band, or no end. */
  readonly lo?: number | null | undefined;
  /** The upper end of the band at this time. The band holds the value. */
  readonly hi?: number | null | undefined;
}

/** The data of a line chart: the points of each series, in any sequence. */
export interface LineData {
  readonly points: readonly LinePoint[];
}

/** The names of two series. The difference curve shows the first series minus the second series. */
export type LinePair = readonly [string, string];

/**
 * The largest count of the series with a color in a line chart.
 * The eight default colors stay different for each person, also for a person with a color vision deficiency. A muted series has no color, so this limit does not count it.
 */
export const LINE_SERIES_LIMIT = 8;

/**
 * These are the codes of the faults of a line chart:
 *
 * - `number`: a value is not a finite number.
 * - `time`: a time is not a time of a date. Two points of a series at one time are not a fault.
 * - `band`: a point has one end of a band only, or its band does not hold its value.
 * - `series`: the name of a series is empty, or the data has more than `LINE_SERIES_LIMIT` series that are not muted.
 * - `difference`: the difference does not name two different series of the data.
 */
export const LINE_FAULT_CODES = ["number", "time", "band", "series", "difference"] as const;

/** The code of a fault of a line chart. */
export type LineFaultCode = (typeof LINE_FAULT_CODES)[number];

/** One fault of the data of a line chart. */
export interface LineFault {
  readonly code: LineFaultCode;
  /** The part of the data with the fault, for example `points[3].value`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** One point of a series, with the ends of its band. */
export interface LineKnot {
  readonly time: number;
  readonly value: number;
  /** The band at the time. A point with no band has no value here. */
  readonly band: LineBand | undefined;
}

/** The two ends of a band at one time. */
export interface LineBand {
  readonly from: number;
  readonly to: number;
}

/** One series of a line chart, with its points in the sequence of the time. */
export interface LineSeries {
  /** The name of the series. The series of the points with no name has an empty name. */
  readonly name: string;
  readonly knots: readonly LineKnot[];
  /** With `true`, the value of a point holds until the next point. The line then has steps. */
  readonly stepped?: boolean | undefined;
}

/** The difference of two series: the first series minus the second series, at each time that the two series have together. */
export interface LineDifference {
  readonly names: LinePair;
  readonly points: readonly { readonly time: number; readonly value: number }[];
}

/** The data of a line chart by series, in the sequence that a picture needs. `lineSet` makes it. */
export interface LineSet {
  /** The series: first the names of the choice, and then the sequence of their first points in the data. The muted series come after each series with a color. A series keeps its color when a page adds a series after it. */
  readonly series: readonly LineSeries[];
  /**
   * The stops of the chart: each time that a series has, in increasing order. A time with one point of each series is one stop.
   * With more points of a series at one time, that time is here one time for each of these points.
   */
  readonly times: readonly number[];
  readonly difference: LineDifference | undefined;
  /** The reference lines that the chart draws, in the sequence of the choice. A reference line is not a series, so `LINE_SERIES_LIMIT` does not count it. */
  readonly references: readonly ChartReference[];
  /** The titles of the axes. They are the heads of the table. */
  readonly titles?: AxisTitles | undefined;
}

/** The choice of the difference curve of a line chart. */
export interface LineDifferenceChoice {
  /** The names of the two series of the difference curve. With no names, the chart has no difference curve. */
  readonly difference?: LinePair | undefined;
}

/** The choice of the parts of a line chart that the page names, for example the difference curve and the titles of the axes. */
export interface LineChoice extends LineDifferenceChoice {
  /**
   * The names of the series, in the sequence of their colors. A series keeps its color when a filter removes the points of a different series.
   * A series with no point has its name in the legend and no line. A series of the data that is not in this list comes after it.
   */
  readonly series?: readonly string[] | undefined;
  /**
   * The names of the series with no color of their own. They are thin gray lines behind the other lines, so a chart can show more than `LINE_SERIES_LIMIT` series.
   * The layer `seriesNames` of `./charts/line-layers` writes the name of each line at its end. A name that the data does not have is not drawn: `lineOmissions` tells it.
   */
  readonly muted?: readonly string[] | undefined;
  /**
   * The names of the series with steps, or `true` for each series. The value of a point holds until the next point, for example a price or a limit.
   * The band, the difference curve and the readout hold too. The default is a straight line between two points.
   */
  readonly stepped?: boolean | readonly string[] | undefined;
  /** The titles of the axes, with their units. The view shows them at the plot, and the table has them as its heads. The default is no title. */
  readonly titles?: AxisTitles | undefined;
  /**
   * The reference lines, for example a target and a limit. Each line is dashed, and its name is at its end, in the legend and in the table.
   * A line with an empty name, or with a value that is not a finite number, is not drawn: `lineOmissions` tells it.
   */
  readonly references?: readonly ChartReference[] | undefined;
}

/** This function tells if a field of a row has no value. A row from a JSON document has `null` for a field with no value. */
const absent = (value: unknown): value is null | undefined => value === undefined || value === null;

/**
 * This function gives the faults of the data of a line chart. Data with no fault gives an empty list.
 * It examines the values that the types do not hold: finite numbers, the times, the bands and the names.
 * Data with no point has no fault: it is a chart with no data.
 */
export function checkLine(data: LineData, choice: LineChoice = {}): readonly LineFault[] {
  const faults: LineFault[] = [];
  const fault = (code: LineFaultCode, part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const seen = new Set<string>();
  data.points.forEach((point, at) => {
    const part = `points[${String(at)}]`;
    const finite = (name: string, value: number): boolean => {
      if (Number.isFinite(value)) return true;
      fault("number", `${part}.${name}`, `${part}.${name} is not a finite number: ${String(value)}`);
      return false;
    };
    const { time, value, lo, hi } = point;
    const name = point.series ?? "";
    if (!absent(point.series) && name.trim() === "") fault("series", `${part}.series`, `${part}.series is empty`);
    seen.add(name);
    if (!(Math.abs(time) <= TIME_LIMIT)) fault("time", `${part}.time`, `${part}.time is not a time of a date: ${String(time)}`);
    const number = finite("value", value);
    if (absent(lo) && absent(hi)) return;
    if (absent(lo) || absent(hi)) {
      fault("band", part, `${part} has one end of a band only`);
      return;
    }
    const ends = finite("lo", lo) && finite("hi", hi);
    if (number && ends && !(lo <= value && value <= hi)) fault("band", part, `the band of ${part} does not hold its value: ${String(value)} is not from ${String(lo)} to ${String(hi)}`);
  });
  const known = new Set([...(choice.series ?? []), ...seen]);
  const colored = [...known].filter((name) => !choice.muted?.includes(name)).length;
  if (colored > LINE_SERIES_LIMIT) fault("series", "points", `the data has ${String(colored)} series, and a line chart has ${String(LINE_SERIES_LIMIT)} series or fewer`);
  const pair = choice.difference;
  if (pair !== undefined && seen.size > 0) {
    const missing = pair.find((name) => !known.has(name));
    if (missing !== undefined) fault("difference", "difference", `the difference names a series that the data does not have: ${missing}`);
    else if (pair[0] === pair[1]) fault("difference", "difference", `the difference names one series two times: ${pair[0]}`);
  }
  return faults;
}

/** This function gives the index of the first point that is not before a time. With `past`, it gives the index of the first point after the time. */
function firstAt(knots: readonly LineKnot[], time: number, past = false): number {
  let low = 0, high = knots.length;
  while (low < high) {
    const middle = (low + high) >> 1, at = knots[middle]!.time;
    if (at < time || (past && at === time)) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * This function gives the point of a line at a time. Between two points, the line and the ends of its band are straight. A line with steps has the value and the band of the point before the time.
 * Before the first point and after the last point, the line has no value. Between a point with a band and a point with no band, a straight line has no band.
 * With more points at the time, `turn` is the index of one of them, from 0. A line with fewer points at the time gives its last point there.
 */
export function lineAt(series: LineSeries, time: number, turn = 0): LineKnot | undefined {
  const knots = series.knots;
  const low = firstAt(knots, time);
  const after = knots[low];
  if (after === undefined) return undefined;
  if (after.time === time) return turn === 0 ? after : knots[Math.min(low + turn, firstAt(knots, time, true) - 1)];
  const before = knots[low - 1];
  if (before === undefined) return undefined;
  if (series.stepped === true) return { ...before, time };
  const part = (time - before.time) / (after.time - before.time);
  const between = (from: number, to: number): number => from + part * (to - from);
  return {
    time,
    value: between(before.value, after.value),
    band: before.band === undefined || after.band === undefined ? undefined : { from: between(before.band.from, after.band.from), to: between(before.band.to, after.band.to) },
  };
}

/** This function gives numbers in increasing order, each number one time. */
const increasing = (numbers: Iterable<number>): readonly number[] => [...new Set(numbers)].sort((a, b) => a - b);

/** One stop of a chart: a time, and the index of the stop between the stops at that time. */
interface LineStop {
  readonly time: number;
  readonly turn: number;
}

/** This function gives the stops of some series, in increasing order of the time. A time has as many stops as the series with the most points at that time. */
function stopsOf(series: readonly LineSeries[]): readonly LineStop[] {
  const most = new Map<number, number>();
  for (const { knots } of series) {
    let count = 0;
    knots.forEach(({ time }, at) => {
      count = time === knots[at - 1]?.time ? count + 1 : 1;
      if (count > (most.get(time) ?? 0)) most.set(time, count);
    });
  }
  return increasing(most.keys()).flatMap((time) => Array.from({ length: most.get(time)! }, (_, turn) => ({ time, turn })));
}

/** This function gives the index of a stop between the stops at its time, from 0. */
export function turnOf(times: readonly number[], index: number): number {
  let first = index;
  while (first > 0 && times[first - 1] === times[index]) first -= 1;
  return index - first;
}

/** This function gives the difference of two series at each of their stops, where the two have a value. */
const differencesOf = (first: LineSeries, second: LineSeries): readonly (LineStop & { readonly value: number })[] =>
  stopsOf([first, second]).flatMap(({ time, turn }) => {
    const a = lineAt(first, time, turn), b = lineAt(second, time, turn);
    return a === undefined || b === undefined ? [] : [{ time, turn, value: a.value - b.value }];
  });

/**
 * This function gives the difference of two series. Its points are at each time of the two series, from the later start to the earlier end.
 * The two lines are straight between these times, so the difference curve is straight there too. A step of a line gives two points at one time: before the step and after it.
 */
function differenceOf(names: LinePair, first: LineSeries, second: LineSeries): LineDifference {
  const points: { time: number; value: number }[] = [];
  /** The value of a line immediately before a time. Only a line with steps has a different value there. */
  const held = (series: LineSeries, time: number): number => ((series.stepped === true ? series.knots[firstAt(series.knots, time) - 1] : undefined) ?? lineAt(series, time))?.value ?? 0;
  for (const { time, turn, value } of differencesOf(first, second)) {
    const before = turn > 0 ? value : held(first, time) - held(second, time);
    if (points.length > 0 && before !== value) points.push({ time, value: before });
    points.push({ time, value });
  }
  return { names, points };
}

/**
 * This function gives the data of a line chart by series, with the points of each series in the sequence of the time.
 * Give it data with no fault: `checkLine` tells the faults.
 */
export function lineSet(data: LineData, choice: LineChoice = {}): LineSet {
  const groups = new Map<string, LineKnot[]>(choice.series?.map((name) => [name, []]));
  for (const { time, value, series, lo, hi } of data.points) {
    const name = series ?? "";
    const knots = groups.get(name) ?? [];
    groups.set(name, knots);
    knots.push({ time, value, band: absent(lo) || absent(hi) ? undefined : { from: lo, to: hi } });
  }
  const behind = (name: string): number => Number(choice.muted?.includes(name) ?? false);
  const { stepped } = choice;
  const steps = (name: string): boolean => (typeof stepped === "object" ? stepped.includes(name) : stepped === true);
  const series = [...groups].map(([name, knots]): LineSeries => ({ name, knots: knots.sort((a, b) => a.time - b.time), ...(steps(name) && { stepped: true }) })).sort((a, b) => behind(a.name) - behind(b.name));
  const [first, second] = (choice.difference ?? []).map((name) => series.find((item) => item.name === name));
  return {
    series,
    times: stopsOf(series).map((stop) => stop.time),
    difference: choice.difference !== undefined && first !== undefined && second !== undefined ? differenceOf(choice.difference, first, second) : undefined,
    references: drawnReferences(choice.references),
    ...(choice.titles && { titles: choice.titles }),
  };
}

/** The functions that give the texts of the numbers of a line chart. A page gives them for a unit, a time zone or a different language. */
export interface LineFormat {
  /** This function gives the text of a time, for example "Dec 3". With no function, the texts are in UTC. */
  readonly x?: ((time: number) => string) | undefined;
  /** This function gives the text of a value, for example "12 jobs". */
  readonly y?: ((value: number) => string) | undefined;
}

/** The functions of the texts of a line chart. `lineFormat` gives them. */
export interface LineTexts {
  readonly x: (time: number) => string;
  readonly y: (value: number) => string;
  /** This function gives the text of a value of the difference curve. A value above 0 has a plus sign. */
  readonly difference: (value: number) => string;
}

/** The words of a line chart. A page in a different language gives its own words. */
export interface LineWords extends ChartWords {
  /** The name of the series of the points with no name. */
  readonly value: string;
  /** The head of the column of the times in the table. */
  readonly time: string;
  /** This function gives the name of the band of a series. */
  readonly band: (name: string) => string;
  /** This function gives the name of the difference curve, from the names of its two series. */
  readonly difference: (first: string, second: string) => string;
}

/** The English words of a line chart. */
export const LINE_WORDS: LineWords = {
  ...CHART_WORDS,
  value: "Value",
  time: "Time",
  band: (name) => `${name} range`,
  difference: (first, second) => `${first} minus ${second}`,
};

/** The names of the parts of a line chart, for a legend, a readout and a table. */
export interface LineNames {
  readonly series: readonly string[];
  /** The name of the band of each series. A series with no band has no name here. */
  readonly bands: readonly (string | undefined)[];
  readonly difference: string | undefined;
  /** The name of each reference line. */
  readonly references: readonly string[];
}

/** This function gives the names of the parts of a line chart. */
export function lineNames(set: LineSet, words: LineWords = LINE_WORDS): LineNames {
  const nameOf = (name: string): string => (name === "" ? (titleOf(set.titles, "y") ?? words.value) : name);
  const pair = set.difference?.names;
  return {
    series: set.series.map((series) => nameOf(series.name)),
    bands: set.series.map((series) => (series.knots.some((knot) => knot.band !== undefined) ? words.band(nameOf(series.name)) : undefined)),
    difference: pair && words.difference(nameOf(pair[0]), nameOf(pair[1])),
    references: set.references.map((line) => line.name),
  };
}

/** The range of the values of a line chart, with the two ends of each band and the value of each reference line. A set with no time has no range. */
function extentOf(set: LineSet): { readonly low: number; readonly high: number } {
  let low = Infinity, high = -Infinity;
  if (set.times.length === 0) return { low, high };
  for (const { value } of set.references) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  for (const series of set.series) {
    for (const { value, band } of series.knots) {
      low = Math.min(low, value, band?.from ?? value);
      high = Math.max(high, value, band?.to ?? value);
    }
  }
  return { low, high };
}

/** This function gives the axis of the values of the difference curve. The axis has the value 0. */
function differenceAxis(difference: LineDifference, count?: number, whole?: boolean): ChartAxis {
  let low = 0, high = 0;
  for (const { value } of difference.points) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  return niceAxis(low, high, count, { whole });
}

/** This function puts a plus sign before the text of a value above 0. A text with a sign or with no digit above 0 stays the same. */
const signed = (value: number, text: string): string => (value > 0 && /[1-9]/.test(text) && !/^[+-]/.test(text) ? `+${text}` : text);

/**
 * This function gives the functions of the texts of a line chart. A function that `format` does not have gets a default.
 * A default text of a value has the decimals that its number needs. It has at most two more than a tick of an axis of five steps.
 * The texts of a readout and of a table thus do not change with the size of the picture.
 */
export function lineFormat(set: LineSet, format: LineFormat = {}): LineTexts {
  const { low, high } = extentOf(set);
  const y = niceAxis(low, high);
  const d = set.difference && differenceAxis(set.difference);
  return {
    x: format.x ?? timeTexts(set.times),
    y: format.y ?? ((value) => valueText(y, value)),
    difference: (value) => signed(value, format.y?.(value) ?? valueText(d ?? y, value)),
  };
}

/** The values of a line chart at one time. */
export interface LineReadout {
  /** The index of the stop in `times` of the set. */
  readonly index: number;
  readonly time: number;
  /** The point of the line of each series at the time. A line that does not reach the time has no point. */
  readonly values: readonly (LineKnot | undefined)[];
  /** The value of the difference curve at the time. A curve that does not reach the time has no value. */
  readonly difference: number | undefined;
}

/** This function gives the values of a line chart at the stop `index` of `times`, or `undefined` for an index with no stop. */
export function lineReadout(set: LineSet, index: number): LineReadout | undefined {
  const time = set.times[index];
  if (time === undefined) return undefined;
  const turn = turnOf(set.times, index);
  const values = set.series.map((series) => lineAt(series, time, turn));
  // The curve also has a value at the time of a third series.
  const [first, second] = (set.difference?.names ?? []).map((name) => values[set.series.findIndex((series) => series.name === name)]);
  return { index, time, values, difference: first && second && first.value - second.value };
}

/**
 * This function gives the values of a line chart at one time as one text, for a person who does not see the chart.
 * The text has the time, each line with a value at the time, its band, the difference, and the value of each reference line.
 */
export function lineText(set: LineSet, readout: LineReadout, format: LineFormat = {}, words: LineWords = LINE_WORDS): string {
  const names = lineNames(set, words);
  const text = lineFormat(set, format);
  const parts = [text.x(readout.time)];
  readout.values.forEach((knot, at) => {
    if (knot === undefined) return;
    parts.push(words.item(names.series[at] ?? "", text.y(knot.value)));
    if (knot.band !== undefined) parts.push(words.item(names.bands[at] ?? "", words.span(text.y(knot.band.from), text.y(knot.band.to))));
  });
  if (readout.difference !== undefined) parts.push(words.item(names.difference ?? "", text.difference(readout.difference)));
  set.references.forEach((line, at) => parts.push(words.item(names.references[at] ?? "", text.y(line.value))));
  return `${parts.join(". ")}.`;
}

/** The table of a line chart: the head of each column, and one row of texts for each stop. */
export interface LineTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * This function gives the table of a line chart, with one row for each time. Two points of a series at one time have a row each. A page shows it as the table view of the chart.
 * A row has the value and the band of each series, the difference, and the value of each reference line. A series with no point at a time has an empty text in that row.
 * The table has each series of the data, also when the data has more series than a picture can have.
 * The title of the times is the first head. The title of the values is before the name of each series.
 */
export function lineTable(set: LineSet, format: LineFormat = {}, words: LineWords = LINE_WORDS): LineTable {
  const names = lineNames(set, words);
  const text = lineFormat(set, format);
  const title = titleOf(set.titles, "y");
  /** This function gives the head of a column of values. The column of the points with no name has the title alone. */
  const headOf = (name = "", own = true): string => (title === undefined || !own ? name : words.item(title, name));
  /** The texts of each column by their time. A time with more points has more texts. */
  const columns: { readonly head: string; readonly cells: ReadonlyMap<number, readonly string[]> }[] = [];
  const column = <Item extends { readonly time: number }>(head: string, items: readonly Item[], write: (item: Item) => string): void => {
    const cells = new Map<number, string[]>();
    for (const item of items) {
      const texts = cells.get(item.time);
      if (texts === undefined) cells.set(item.time, [write(item)]);
      else texts.push(write(item));
    }
    columns.push({ head, cells });
  };
  set.series.forEach((series, at) => {
    const own = series.name !== "";
    column(headOf(names.series[at], own), series.knots, (knot) => text.y(knot.value));
    const band = names.bands[at];
    if (band !== undefined) column(headOf(band, own), series.knots, (knot) => (knot.band === undefined ? "" : words.span(text.y(knot.band.from), text.y(knot.band.to))));
  });
  const [first, second] = (set.difference?.names ?? []).map((name) => set.series.find((series) => series.name === name));
  if (first !== undefined && second !== undefined) column(headOf(names.difference), differencesOf(first, second), (point) => text.difference(point.value));
  const stops = set.times.map((time) => ({ time }));
  set.references.forEach((line, at) => {
    column(headOf(names.references[at]), stops, () => text.y(line.value));
  });
  let turn = 0;
  return {
    head: [titleOf(set.titles, "x") ?? words.time, ...columns.map((item) => item.head)],
    rows: set.times.map((time, index) => {
      turn = time === set.times[index - 1] ? turn + 1 : 0;
      return [text.x(time), ...columns.map(({ cells }) => cells.get(time)?.[turn] ?? "")];
    }),
  };
}

/** The default space around the plot of a line chart. */
export const LINE_INSET: ChartInset = { top: 8, right: 12, bottom: 26, left: 40 };

/** The space between the plot of the lines and the plot of the difference, in CSS pixels. The name of the difference is in this space. */
const PANEL_GAP = 32;

/** The part of the height of the two plots that the plot of the difference has. */
const PANEL_PART = 0.3;

/** The options of the picture of a line chart, with no size. The rules of the axis of the values are `floor` and `whole`. */
export interface LinePictureOptions extends AxisRule {
  /** The space around the plots. The default is `LINE_INSET`. */
  readonly inset?: Partial<ChartInset> | undefined;
  /** The texts of the ticks. A default text of a value has the decimals of the step of its axis. */
  readonly format?: LineFormat | undefined;
  /** With `true`, the axis of the values has the value 0. The default is `false`: the axis has the range of the values. */
  readonly zero?: boolean | undefined;
  /** The names of the series with a dashed line, for example a plan or a scope. A name that the data does not have is not drawn: `lineOmissions` tells it. */
  readonly dashed?: readonly string[] | undefined;
  /** The start and the end of the axis of the time, in milliseconds after 1970-01-01, 00:00 UTC. A limit makes the axis longer, and it does not cut a point. */
  readonly times?: AxisLimits | undefined;
  /** The start and the end of the axis of the values. A limit makes the axis longer, and it does not cut a value, a band or a reference line. */
  readonly values?: AxisLimits | undefined;
}

/** The options of the model of a line chart. */
export interface LineModelOptions extends LinePictureOptions, LineChoice {
  readonly size: ChartSize;
}

/** One place of a band in the picture: its `x`, and the `y` of its two ends. `top` is the upper end, so it is not more than `bottom`. */
export interface LineEdge {
  readonly x: number;
  readonly top: number;
  readonly bottom: number;
}

/** The geometry of one series. */
export interface LineMark {
  /** The place of each point of the series. */
  readonly places: readonly Point[];
  /** The path of the line. */
  readonly path: string;
  /** The places of the points that share their time with a different point of the series. The picture always shows them as dots. */
  readonly together: readonly Point[];
  /** The place of the band at each point with a band. */
  readonly edges: readonly LineEdge[];
  /** The closed path of the band. A band has one part for each run of points with a band. A series with no band has an empty path. */
  readonly band: string;
  /** This value is true for a series with a dashed line. */
  readonly dashed: boolean;
}

/** The geometry of one reference line. */
export interface LineReferenceMark {
  /** The index of the line in `references` of the set. */
  readonly index: number;
  readonly name: string;
  readonly value: number;
  /** This value is true for a line with the color of an alert. */
  readonly alert: boolean;
  /** The tone of a line that is a level. */
  readonly tone: ReferenceTone | undefined;
  /** The `y` of the line. */
  readonly y: number;
  /** The path of the line, across the plot. */
  readonly path: string;
  /** The place of the end of the name: at the right side of the plot, above the line, or below a line near the top. */
  readonly label: Point;
}

/** The plot of the difference curve, below the plot of the lines. It has the same axis of the time, and its own axis of the values. */
export interface LineDifferencePlot {
  readonly plot: Rect;
  readonly y: ChartAxis;
  readonly yTicks: readonly ChartTick[];
  readonly places: readonly Point[];
  readonly path: string;
  /** The `y` of the value 0. The two series are equal where the curve is at this line. */
  readonly zero: number;
}

/** The model of a line chart: the geometry of each part, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface LineModel {
  readonly size: ChartSize;
  /** The box of the plot of the lines. */
  readonly plot: Rect;
  /** The axis of the time. */
  readonly x: TimeAxis;
  /** The axis of the values. */
  readonly y: ChartAxis;
  readonly xTicks: readonly ChartTick[];
  readonly yTicks: readonly ChartTick[];
  /** The geometry of each series, in the sequence of the series of the set. */
  readonly lines: readonly LineMark[];
  /** The plot of the difference curve. Two series with no time together have no such plot. */
  readonly difference: LineDifferencePlot | undefined;
  /** The `x` of each stop in `times` of the set. */
  readonly times: readonly number[];
  /** The `y` of the value 0, when the axis of the values has values below 0 and above 0. */
  readonly zero: number | undefined;
  /** The geometry of each reference line. A chart with no data has none. */
  readonly references: readonly LineReferenceMark[];
}

/** The half of the width of the band of one point with no neighbor, in CSS pixels. */
const ALONE = 3;

/** This function gives the geometry of one series in a plot. */
function markOf(series: LineSeries, plot: Rect, place: (point: Point) => Point, dashed: boolean): LineMark {
  const places: Point[] = [];
  /** The places that the line goes through: each point, and the corner of each step before its point. */
  const turns: Point[] = [];
  const edges: LineEdge[] = [];
  const runs: LineEdge[][] = [];
  let run: LineEdge[] | undefined;
  for (const { time, value, band } of series.knots) {
    const at = place({ x: time, y: value });
    if (series.stepped === true) {
      const before = places[places.length - 1], held = run?.[run.length - 1];
      if (before !== undefined) turns.push({ x: at.x, y: before.y });
      // The band of the point before holds until this point.
      if (held !== undefined) run?.push({ ...held, x: at.x });
    }
    places.push(at);
    turns.push(at);
    if (band === undefined) {
      run = undefined;
      continue;
    }
    const edge = { x: at.x, top: place({ x: time, y: band.to }).y, bottom: place({ x: time, y: band.from }).y };
    edges.push(edge);
    if (run === undefined) runs.push((run = []));
    run.push(edge);
  }
  const closed = (edgesOfRun: readonly LineEdge[]): string => {
    const only = edgesOfRun[0]!;
    // The band of one point has no width. A narrow box in the plot shows it.
    const wide = edgesOfRun.length > 1 ? edgesOfRun : [-ALONE, ALONE].map((move) => ({ ...only, x: Math.min(plot.x + plot.w, Math.max(plot.x, only.x + move)) }));
    return `${pathOf([...wide.map((edge) => ({ x: edge.x, y: edge.top })), ...wide.map((edge) => ({ x: edge.x, y: edge.bottom })).reverse()])}Z`;
  };
  const together = places.filter((_, at) => [at - 1, at + 1].some((near) => series.knots[near]?.time === series.knots[at]?.time));
  return { places, path: pathOf(turns), together, edges, band: runs.map(closed).join(""), dashed };
}

/** The space between a reference line and its name, in CSS pixels. */
const NAME_GAP = 4;

/** The height of the name of a reference line, in CSS pixels. A line nearer than this to the top of the plot has its name below it. */
const NAME_HEIGHT = 14;

/** The limits of the two axes of a line chart that the chart uses, with the limits that it does not use. */
interface LineScope {
  readonly times: UsedLimits;
  readonly values: UsedLimits;
}

/** This function gives the limits of the axes that a picture uses. A limit that cuts a value of the data is not used. */
function scopeOf(set: LineSet, options: LinePictureOptions): LineScope {
  const { low, high } = extentOf(set);
  const zero = options.zero === true && set.times.length > 0;
  const values = usedLimits(options.values, zero ? Math.min(0, low) : low, zero ? Math.max(0, high) : high, "values", options.floor);
  const found = usedLimits(options.times, set.times[0] ?? Infinity, set.times[set.times.length - 1] ?? -Infinity, "times");
  // A limit of the time is a time of a date.
  const date = (end: "min" | "max"): ChartOmission[] => {
    const value = found[end];
    return value === undefined || Math.abs(value) <= TIME_LIMIT ? [] : [{ part: `times.${end}`, message: `times.${end} is not a time of a date: ${String(value)}` }];
  };
  const far = [...date("min"), ...date("max")];
  const times: UsedLimits = far.length === 0 ? found : { min: date("min").length > 0 ? undefined : found.min, max: date("max").length > 0 ? undefined : found.max, omissions: [...found.omissions, ...far] };
  return { times, values };
}

/**
 * This function gives the parts of the options of a line chart that its picture does not draw, with the reason. Data with no time gives an empty list.
 * The parts are a reference line with an empty name or with no finite value, and a limit that cuts a value.
 * A dashed name, a muted name or a name with steps that the data does not have is also a part.
 * The view logs them as warnings through otel-ts.
 */
export function lineOmissions(set: LineSet, options: LinePictureOptions & LineChoice = {}): readonly ChartOmission[] {
  if (set.times.length === 0) return [];
  const names = new Set(set.series.map((series) => series.name));
  const scope = scopeOf(set, options);
  return [
    ...referenceOmissions(options.references),
    ...(["dashed", "muted", "stepped"] as const).flatMap((list) =>
      [options[list]].flatMap((chosen) => (typeof chosen === "object" ? chosen : [])).flatMap((name, at): ChartOmission[] => {
        const part = `${list}[${String(at)}]`;
        return names.has(name) ? [] : [{ part, message: `${part} names a series that the data does not have: ${name}` }];
      }),
    ),
    ...scope.times.omissions,
    ...scope.values.omissions,
  ];
}

/**
 * This function gives the picture of a set of series in a box of `size`. The function needs no browser.
 * A set with no series gives a picture with no mark and no tick.
 */
export function linePicture(set: LineSet, size: ChartSize, options: LinePictureOptions = {}): LineModel {
  const inner = plotOf(size, { ...LINE_INSET, ...options.inset });
  const difference = set.difference !== undefined && set.difference.points.length > 0 ? set.difference : undefined;
  const lower = difference === undefined ? 0 : Math.max(0, inner.h - PANEL_GAP) * PANEL_PART;
  const plot = difference === undefined ? inner : { ...inner, h: Math.max(0, inner.h - PANEL_GAP - lower) };

  const empty = set.times.length === 0;
  const { low, high } = extentOf(set);
  const zero = options.zero === true;
  const scope = scopeOf(set, options);
  const x = timeAxis(scope.times.min ?? set.times[0] ?? Number.NaN, scope.times.max ?? set.times[set.times.length - 1] ?? Number.NaN, stepCount(plot.w, X_TICK_SPACE, 10));
  const { min, max } = scope.values;
  const lowest = Math.min(zero ? Math.min(0, low) : low, min ?? Infinity), highest = Math.max(zero ? Math.max(0, high) : high, max ?? -Infinity);
  const y = fixedAxis(niceAxis(lowest, highest, stepCount(plot.h, Y_TICK_SPACE, 8), options), min, max);
  const place = (point: Point): Point => placeIn(plot, x, y, point);
  const dashed = new Set(options.dashed);
  const write = options.format?.y;

  const below = (data: LineDifference): LineDifferencePlot => {
    const box = { ...inner, y: inner.y + inner.h - lower, h: lower };
    const axis = differenceAxis(data, stepCount(lower, Y_TICK_SPACE, 8), options.whole);
    const places = data.points.map((point) => placeIn(box, x, axis, { x: point.time, y: point.value }));
    return {
      plot: box,
      y: axis,
      yTicks: ticksUp(axis, box, (value) => signed(value, write?.(value) ?? axisText(axis, value))),
      places,
      path: pathOf(places),
      zero: placeIn(box, x, axis, { x: x.min, y: 0 }).y,
    };
  };

  return {
    size,
    plot,
    x,
    y,
    xTicks: empty ? [] : ticksAcross(x, plot, options.format?.x ?? timeTicks(x.unit)),
    yTicks: empty ? [] : ticksUp(y, plot, write ?? ((value) => axisText(y, value))),
    lines: set.series.map((series) => markOf(series, plot, place, dashed.has(series.name))),
    difference: difference && below(difference),
    times: set.times.map((time) => place({ x: time, y: y.min }).x),
    zero: !empty && y.min < 0 && y.max > 0 ? place({ x: x.min, y: 0 }).y : undefined,
    references: empty
      ? []
      : set.references.map((line, index): LineReferenceMark => {
          const at = place({ x: x.min, y: line.value }).y;
          const below = at - plot.y < NAME_HEIGHT + NAME_GAP;
          return {
            index,
            name: line.name,
            value: line.value,
            alert: line.alert === true,
            tone: line.tone,
            y: at,
            path: linesAcross(plot, [at]),
            label: { x: plot.x + plot.w, y: below ? at + NAME_GAP + NAME_HEIGHT - 3 : at - NAME_GAP },
          };
        }),
  };
}

/**
 * This function gives the model of a line chart from its data: the scales, the lines, the bands and the difference curve.
 * The function needs no browser. Give it data with no fault: `checkLine` tells the faults.
 */
export function lineModel(data: LineData, options: LineModelOptions): LineModel {
  return linePicture(lineSet(data, options), options.size, options);
}

/**
 * This function gives the index of the stop that is nearest to an `x` of the picture, or `undefined` for a chart with no data.
 * With more stops at that time, it gives the stop of the point that is nearest to the height `y`. With no `y`, it gives the first of them.
 */
export function lineTimeAt(model: LineModel, x: number, y?: number): number | undefined {
  const first = nearestAt(model.times, x);
  if (first === undefined || y === undefined || model.times[first + 1] !== model.times[first]) return first;
  let nearest = first, distance = Infinity;
  for (const { together } of model.lines) {
    together
      .filter((place) => place.x === model.times[first])
      .forEach((place, turn) => {
        const far = Math.abs(place.y - y);
        if (far < distance) [nearest, distance] = [first + turn, far];
      });
  }
  return nearest;
}

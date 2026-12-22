import type { Point, Rect } from "@mark1russell7/layout-contract";
import { axisText, niceAxis, tightAxis, valueText, type AxisRule, type ChartAxis } from "./axis.ts";
import { X_TICK_SPACE, Y_TICK_SPACE, nearestAt, pathOf, placeIn, plotOf, stepCount, ticksAcross, ticksUp, type ChartInset, type ChartSize, type ChartTick } from "./frame.ts";
import { TIME_LIMIT, timeAxis, timeTexts, timeTicks, type TimeAxis } from "./time-axis.ts";
import { CHART_WORDS } from "./words.ts";

/** One step of a fan: a place on the axis of the steps, and the value of each level at that place. */
export interface FanStep {
  /** The place of the step, for example a time in minutes. */
  readonly x: number;
  /** One value for each level of the fan, in the sequence of the levels. A value is not less than the value before it. */
  readonly values: readonly number[];
}

/** A line on top of a fan, for example the path that the real system took. */
export interface FanLine {
  readonly name: string;
  /** The points of the line, with `x` in increasing order. The line can start and end at each place. */
  readonly points: readonly Point[];
}

/**
 * A fan: the spread of many possible paths of one quantity, as quantiles at each step.
 * The fan has no path of its own. A producer counts the quantiles of its paths, and the fan shows them.
 */
export interface Fan {
  /**
   * The levels of the quantiles, from 0 to 1, in increasing order: for example `[0.1, 0.25, 0.5, 0.75, 0.9]`.
   * The count is odd. The level in the middle is the middle line, and each pair around it is one band.
   */
  readonly levels: readonly number[];
  /** The steps, with `x` in increasing order. */
  readonly steps: readonly FanStep[];
  /** The lines on top of the fan. A fan has `FAN_LINE_LIMIT` lines or fewer. */
  readonly lines?: readonly FanLine[] | undefined;
  /**
   * With `true`, each `x` is a time in milliseconds after 1970-01-01, 00:00 UTC. The ticks of the steps are then at full units in UTC.
   * The default texts of the steps are dates. The default is `false`: an `x` is a number in the unit of the producer.
   */
  readonly utc?: boolean | undefined;
}

/**
 * The largest count of the lines of a fan. The fan and its lines have one color each.
 * Three colors stay different for each person, also for a person who does not see each color.
 */
export const FAN_LINE_LIMIT = 2;

/**
 * These are the codes of the faults of a fan:
 * - `levels`: the count of the levels is not odd, a level is not from 0 to 1, or the levels are not in increasing order.
 * - `values`: a step does not have one value for each level, or a value is less than the value before it.
 * - `number`: a number is not finite, or an `x` of a fan with `utc` is not a time of a date.
 * - `order`: the steps or the points of a line are not in increasing order of `x`.
 * - `name`: the name of a line is empty, or two lines have one name.
 * - `lines`: the fan has more lines than `FAN_LINE_LIMIT`.
 */
export const FAN_FAULT_CODES: readonly ["levels", "values", "number", "order", "name", "lines"] = ["levels", "values", "number", "order", "name", "lines"];

/** A code of a fault of a fan. */
export type FanFaultCode = (typeof FAN_FAULT_CODES)[number];

/** One fault of a fan. */
export interface FanFault {
  readonly code: FanFaultCode;
  /** The part of the fan with the fault, for example `steps[3].values[1]`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of a fan. A fan with no fault gives an empty list.
 * It examines the values that the types do not hold: the levels, finite numbers, the sequence of the steps and the names.
 * A producer of fans uses it as a gate in its tests. A fan with no step has no fault: it is a chart with no data.
 */
export function checkFan(fan: Fan): readonly FanFault[] {
  const faults: FanFault[] = [];
  const fault = (code: FanFaultCode, part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const finite = (part: string, value: number): boolean => {
    if (Number.isFinite(value)) return true;
    fault("number", part, `${part} is not a finite number: ${String(value)}`);
    return false;
  };

  /** An `x` is a finite number. With `utc`, it is also a time that a date can have. */
  const place = (part: string, value: number): boolean => {
    if (!finite(part, value)) return false;
    if (fan.utc !== true || Math.abs(value) <= TIME_LIMIT) return true;
    fault("number", part, `${part} is not a time of a date: ${String(value)}`);
    return false;
  };

  const count = fan.levels.length;
  if (count % 2 !== 1) fault("levels", "levels", `the fan has ${String(count)} levels, and the count of the levels of a fan is odd`);
  fan.levels.forEach((level, at) => {
    const part = `levels[${String(at)}]`;
    if (!finite(part, level)) return;
    if (level < 0 || level > 1) fault("levels", part, `${part} is not from 0 to 1: ${String(level)}`);
    const before = fan.levels[at - 1];
    if (before !== undefined && Number.isFinite(before) && level <= before) fault("levels", part, `${part} is not more than the level before it: ${String(level)} after ${String(before)}`);
  });

  fan.steps.forEach((step, at) => {
    const part = `steps[${String(at)}]`;
    const before = fan.steps[at - 1];
    if (place(`${part}.x`, step.x) && before !== undefined && Number.isFinite(before.x) && step.x <= before.x) {
      fault("order", `${part}.x`, `${part}.x is not more than the step before it: ${String(step.x)} after ${String(before.x)}`);
    }
    if (step.values.length !== count) fault("values", `${part}.values`, `${part} has ${String(step.values.length)} values, and the fan has ${String(count)} levels`);
    step.values.forEach((value, level) => {
      const name = `${part}.values[${String(level)}]`;
      const lower = step.values[level - 1];
      if (finite(name, value) && lower !== undefined && Number.isFinite(lower) && value < lower) fault("values", name, `${name} is less than the value before it: ${String(value)} after ${String(lower)}`);
    });
  });

  const lines = fan.lines ?? [];
  if (lines.length > FAN_LINE_LIMIT) fault("lines", "lines", `the fan has ${String(lines.length)} lines, and a fan has ${String(FAN_LINE_LIMIT)} lines or fewer`);
  lines.forEach((line, at) => {
    const part = `lines[${String(at)}]`;
    if (line.name.trim() === "") fault("name", `${part}.name`, `${part} has no name`);
    else if (lines.findIndex((other) => other.name === line.name) !== at) fault("name", `${part}.name`, `${part} has the name of a line before it: ${line.name}`);
    line.points.forEach((point, index) => {
      const name = `${part}.points[${String(index)}]`;
      const before = line.points[index - 1];
      const x = place(`${name}.x`, point.x);
      finite(`${name}.y`, point.y);
      if (x && before !== undefined && Number.isFinite(before.x) && point.x <= before.x) fault("order", `${name}.x`, `${name}.x is not more than the point before it: ${String(point.x)} after ${String(before.x)}`);
    });
  });
  return faults;
}

/** The index of the level in the middle of a fan: the level of its middle line. */
export function fanMiddle(fan: Fan): number {
  return Math.floor(fan.levels.length / 2);
}

/** One band of a fan: the indexes of its two levels. */
export interface FanBandLevels {
  /** The index of the lower level of the band. */
  readonly low: number;
  /** The index of the upper level of the band. */
  readonly high: number;
}

/** This function gives the bands of a fan, from the narrowest band to the widest band. A fan with one level has no band. */
export function fanBands(fan: Fan): readonly FanBandLevels[] {
  const middle = fanMiddle(fan);
  const bands: FanBandLevels[] = [];
  for (let out = 1; out <= middle; out += 1) bands.push({ low: middle - out, high: middle + out });
  return bands;
}

/**
 * This function gives the value of a line at a place of the axis of the steps.
 * Between two points, the value is on the straight line between them. Before the first point and after the last point, the line has no value.
 */
export function lineValue(points: readonly Point[], x: number): number | undefined {
  let before: Point | undefined;
  for (const point of points) {
    if (point.x === x) return point.y;
    if (point.x > x) return before === undefined ? undefined : before.y + ((x - before.x) / (point.x - before.x)) * (point.y - before.y);
    before = point;
  }
  return undefined;
}

/** The functions that give the texts of the numbers of a fan. A page gives them for a unit or for a different language. */
export interface FanFormat {
  /** This function gives the text of a place on the axis of the steps, for example "+15 min". */
  readonly x?: ((x: number) => string) | undefined;
  /** This function gives the text of a value, for example "12 jobs". */
  readonly y?: ((y: number) => string) | undefined;
}

/** The two functions of the texts of a fan, each with a value. `fanFormat` gives them. */
export interface FanTexts {
  readonly x: (x: number) => string;
  readonly y: (y: number) => string;
}

/** The words of a fan. A page in a different language gives its own words. */
export interface FanWords {
  /** The name of the middle line of a fan whose middle level is 0.5. */
  readonly median: string;
  /** This function gives the name of a level, for example "p10" for the level 0.1. */
  readonly level: (level: number) => string;
  /** This function gives the text of a range, from the texts of its two ends. A band has this text for its name and for its values. */
  readonly span: (from: string, to: string) => string;
  /** This function gives the text of one value with its name, for a person who does not see the chart. */
  readonly item: (name: string, value: string) => string;
  /** The head of the column of the steps in the table of a fan. */
  readonly step: string;
  /** The text of a fan with no step. */
  readonly empty: string;
  /** This function gives the text of a fan that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
  /**
   * This function gives the name of a band from its two levels, for example "8 of 10 runs" for the levels 0.1 and 0.9.
   * The legend and the readout show the name. With no function, or with no name, a band has the text of `span` for the names of its levels.
   */
  readonly band?: ((low: number, high: number) => string | undefined) | undefined;
}

/** The English words of a fan. */
export const FAN_WORDS: FanWords = {
  median: "Median",
  level: (level) => `p${String(Math.round(level * 1000) / 10)}`,
  span: CHART_WORDS.span,
  item: CHART_WORDS.item,
  step: "Step",
  empty: CHART_WORDS.empty,
  fault: CHART_WORDS.fault,
};

/** This function gives the name of each level of a fan. The middle level of 0.5 is the median. */
function levelNames(fan: Fan, words: FanWords): readonly string[] {
  const middle = fanMiddle(fan);
  return fan.levels.map((level, at) => (at === middle && level === 0.5 ? words.median : words.level(level)));
}

/** The names of the parts of a fan, for a legend, a readout and a table. */
export interface FanNames {
  /** The name of the middle line. */
  readonly middle: string;
  /** The name of each band, from the narrowest band to the widest band. */
  readonly bands: readonly string[];
  /** The name of each line. */
  readonly lines: readonly string[];
}

/** This function gives the names of the parts of a fan. */
export function fanNames(fan: Fan, words: FanWords = FAN_WORDS): FanNames {
  const names = levelNames(fan, words);
  return {
    middle: names[fanMiddle(fan)] ?? "",
    bands: fanBands(fan).map((band) => words.band?.(fan.levels[band.low] ?? Number.NaN, fan.levels[band.high] ?? Number.NaN) ?? words.span(names[band.low] ?? "", names[band.high] ?? "")),
    lines: (fan.lines ?? []).map((line) => line.name),
  };
}

/** The values of a fan at one step. */
export interface FanReadout {
  /** The index of the step. */
  readonly index: number;
  readonly x: number;
  /** The value of the middle line. */
  readonly middle: number;
  /** The two values of each band, from the narrowest band to the widest band. */
  readonly bands: readonly { readonly from: number; readonly to: number }[];
  /** The value of each line at the step. A line that does not reach the step has no value. */
  readonly lines: readonly (number | undefined)[];
}

/** This function gives the values of a fan at the step `index`, or `undefined` for an index with no step. */
export function fanReadout(fan: Fan, index: number): FanReadout | undefined {
  const step = fan.steps[index];
  if (step === undefined) return undefined;
  return {
    index,
    x: step.x,
    middle: step.values[fanMiddle(fan)] ?? Number.NaN,
    bands: fanBands(fan).map((band) => ({ from: step.values[band.low] ?? Number.NaN, to: step.values[band.high] ?? Number.NaN })),
    lines: (fan.lines ?? []).map((line) => lineValue(line.points, step.x)),
  };
}

/** The range of the steps and of the values of a fan, with each point of each line. A fan with no number has no range. */
function extentOf(fan: Fan): { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const grow = (x: number, low: number, high: number): void => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, low);
    y1 = Math.max(y1, high);
  };
  for (const step of fan.steps) grow(step.x, step.values[0] ?? Number.NaN, step.values[step.values.length - 1] ?? Number.NaN);
  for (const line of fan.lines ?? []) for (const point of line.points) grow(point.x, point.y, point.y);
  return { x0, x1, y0, y1 };
}

/**
 * This function gives the two functions of the texts of a fan. A function that `format` does not have gets a default.
 * A default text has the decimals that its number needs, and at most two more than a tick of an axis of five steps.
 * The texts of a readout and of a table thus do not change with the size of the picture.
 * With `utc`, the default text of a step is its date in UTC, with the smallest unit that one of the steps needs.
 */
export function fanFormat(fan: Fan, format: FanFormat = {}): FanTexts {
  if (format.x !== undefined && format.y !== undefined) return { x: format.x, y: format.y };
  const { x0, x1, y0, y1 } = extentOf(fan);
  const x = tightAxis(x0, x1);
  const y = niceAxis(y0, y1);
  return { x: format.x ?? (fan.utc === true ? timeTexts([...fan.steps, ...(fan.lines ?? []).flatMap((line) => line.points)].map((point) => point.x)) : (value) => valueText(x, value)), y: format.y ?? ((value) => valueText(y, value)) };
}

/** The default space around the plot of a fan. */
export const FAN_INSET: ChartInset = { top: 8, right: 12, bottom: 26, left: 40 };

/** The options of the picture of a fan. The rules of the axis of the values are `floor` and `whole`. */
export interface FanPictureOptions extends AxisRule {
  /** The space around the plot. The default is `FAN_INSET`. */
  readonly inset?: Partial<ChartInset> | undefined;
  /** The texts of the ticks. A default text has the decimals of the step of its axis. */
  readonly format?: FanFormat | undefined;
  /** With `true`, the axis of the values has the value 0. The default is `false`: the axis has the range of the values. */
  readonly zero?: boolean | undefined;
}

/** The picture of a fan: the geometry of each part, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface FanPicture {
  readonly size: ChartSize;
  /** The box of the plot: the part of the picture that has the data. */
  readonly plot: Rect;
  /** The axis of the steps. */
  readonly x: ChartAxis;
  /** The axis of the values. */
  readonly y: ChartAxis;
  readonly xTicks: readonly ChartTick[];
  readonly yTicks: readonly ChartTick[];
  /** The closed path of each band, from the narrowest band to the widest band. Paint them in the opposite sequence. */
  readonly bands: readonly string[];
  /** The path of the middle line. */
  readonly middle: string;
  /** The path of each line of the fan. */
  readonly lines: readonly string[];
  /** The `x` of each step in the picture. */
  readonly steps: readonly number[];
  /** The `y` of the value 0, when the axis of the values has values below 0 and above 0. */
  readonly zero: number | undefined;
}

/** This function gives the two axes of a fan in a plot. A fan with no number is `empty`: it has no tick. */
function axesOf(fan: Fan, plot: Rect, options: FanPictureOptions): { readonly x: ChartAxis | TimeAxis; readonly y: ChartAxis; readonly empty: boolean } {
  const extent = extentOf(fan);
  const zero = options.zero === true;
  const steps = stepCount(plot.w, X_TICK_SPACE, 10);
  return {
    x: fan.utc === true ? timeAxis(extent.x0, extent.x1, steps) : tightAxis(extent.x0, extent.x1, steps),
    y: niceAxis(zero ? Math.min(0, extent.y0) : extent.y0, zero ? Math.max(0, extent.y1) : extent.y1, stepCount(plot.h, Y_TICK_SPACE, 8), options),
    empty: !Number.isFinite(extent.x0),
  };
}

/** This function gives the path of each line of a fan. */
const linePaths = (fan: Fan, place: (point: Point) => Point): readonly string[] => (fan.lines ?? []).map((line) => pathOf(line.points.map(place)));

/**
 * This function gives the picture of a fan in a box of `size`. The function needs no browser.
 * Give it a fan with no fault: `checkFan` tells the faults. A fan with no step and no line gives a picture with no path and no tick.
 */
export function fanPicture(fan: Fan, size: ChartSize, options: FanPictureOptions = {}): FanPicture {
  const plot = plotOf(size, { ...FAN_INSET, ...options.inset });
  const { x, y, empty } = axesOf(fan, plot, options);
  const place = (point: Point): Point => placeIn(plot, x, y, point);
  const at = (level: number): Point[] => fan.steps.map((step) => place({ x: step.x, y: step.values[level] ?? Number.NaN }));
  const xText = options.format?.x ?? ("unit" in x ? timeTicks(x.unit) : (value: number): string => axisText(x, value));
  const yText = options.format?.y ?? ((value: number): string => axisText(y, value));

  return {
    size,
    plot,
    x,
    y,
    xTicks: empty ? [] : ticksAcross(x, plot, xText),
    yTicks: empty ? [] : ticksUp(y, plot, yText),
    // The upper border from the first step to the last step, then the lower border back to the first step.
    bands: fan.steps.length === 0 ? [] : fanBands(fan).map((band) => `${pathOf([...at(band.high), ...at(band.low).reverse()])}Z`),
    middle: pathOf(at(fanMiddle(fan))),
    lines: linePaths(fan, place),
    steps: fan.steps.map((step) => place({ x: step.x, y: y.min }).x),
    zero: !empty && y.min < 0 && y.max > 0 ? place({ x: x.min, y: 0 }).y : undefined,
  };
}

/**
 * This function gives the picture of a fan after a change of its lines only. It makes only the paths of the lines again.
 * It gives `undefined` when the change moves an axis. Then `fanPicture` gives the picture.
 */
export function fanLinePicture(picture: FanPicture, fan: Fan, options: FanPictureOptions = {}): FanPicture | undefined {
  const { x, y, empty } = axesOf(fan, picture.plot, options);
  const same = (axis: ChartAxis, old: ChartAxis): boolean => axis.min === old.min && axis.max === old.max && axis.step === old.step;
  if (empty || picture.xTicks.length === 0 || !same(x, picture.x) || !same(y, picture.y)) return undefined;
  return { ...picture, lines: linePaths(fan, (point) => fanPlace(picture, point)) };
}

/** This function gives the place in the picture of a point of the data: a step and a value. */
export function fanPlace(picture: FanPicture, point: Point): Point {
  return placeIn(picture.plot, picture.x, picture.y, point);
}

/** This function gives the index of the step that is nearest to an `x` of the picture, or `undefined` for a fan with no step. */
export function fanStepAt(picture: FanPicture, x: number): number | undefined {
  return nearestAt(picture.steps, x);
}

/**
 * This function gives the values of a fan at one step as one text, for a person who does not see the chart.
 * The text has the step, the middle line, each band and each line that has a value at the step.
 */
export function fanText(fan: Fan, readout: FanReadout, format: FanFormat = {}, words: FanWords = FAN_WORDS): string {
  const names = fanNames(fan, words);
  const text = fanFormat(fan, format);
  const parts = [text.x(readout.x), words.item(names.middle, text.y(readout.middle))];
  readout.bands.forEach((band, at) => parts.push(words.item(names.bands[at] ?? "", words.span(text.y(band.from), text.y(band.to)))));
  readout.lines.forEach((value, at) => {
    if (value !== undefined) parts.push(words.item(names.lines[at] ?? "", text.y(value)));
  });
  return `${parts.join(". ")}.`;
}

/** The table of a fan: the head of each column, and one row of texts for each step. */
export interface FanTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * This function gives the table of a fan, with one row for each step.
 * A row has the step, the value of each level and the value of each line.
 * A page shows it as the table view of the chart. A line that does not reach a step has an empty text in that row.
 */
export function fanTable(fan: Fan, format: FanFormat = {}, words: FanWords = FAN_WORDS): FanTable {
  const lines = fan.lines ?? [];
  const text = fanFormat(fan, format);
  return {
    head: [words.step, ...levelNames(fan, words), ...lines.map((line) => line.name)],
    rows: fan.steps.map((step) => [
      text.x(step.x),
      ...step.values.map((value) => text.y(value)),
      ...lines.map((line) => {
        const value = lineValue(line.points, step.x);
        return value === undefined ? "" : text.y(value);
      }),
    ]),
  };
}

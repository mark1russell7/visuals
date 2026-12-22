/** An axis of a chart: the range of the values that it shows, and the values of its ticks. */
export interface ChartAxis {
  readonly min: number;
  readonly max: number;
  /** The distance between two ticks. On a log axis, it is the distance between the first two ticks. */
  readonly step: number;
  /** The values of the ticks, in increasing order. Each tick is in the range. */
  readonly ticks: readonly number[];
  /**
   * The law of the places on the axis. An axis with no `log` is linear. With the value 0, each equal factor has an equal length.
   * With a value above 0, the axis also has the value 0 and the values below it: a symmetric log. It is almost linear from 0 to that value.
   */
  readonly log?: number | undefined;
}

/** The scale of an axis: `linear`, or `log` for values across many powers of 10. */
export type AxisScale = "linear" | "log";

/** The axis of a chart with no value. */
export const EMPTY_AXIS: ChartAxis = { min: 0, max: 1, step: 1, ticks: [0, 1] };

/** The largest count of ticks that an axis gives. A step that is too small for its range gives the two ends only. */
const TICK_LIMIT = 1000;

/** The count of the smaller steps that an axis tries when its step gives fewer than two ticks. */
const SMALLER_STEPS = 3;

/** The largest count of decimals of a text. */
const DECIMAL_LIMIT = 12;

/** The count of decimals that the text of a value can have more than the text of a tick. */
const MORE_DECIMALS = 2;

/** This function removes the error of a product of binary numbers: 3 times 0.1 is 0.3. */
const clean = (value: number): number => Number(value.toPrecision(12));

/**
 * This function gives a multiple of a step with no error of a binary number.
 * A large number with a small step, for example a counter of bytes, has more than 12 digits. Such a number keeps each digit.
 */
function multiple(count: number, step: number): number {
  const exact = count * step;
  const short = clean(exact);
  return Math.abs(short - exact) < step * 1e-6 ? short : exact;
}

/**
 * This function gives the distance between the ticks of an axis: 1, 2 or 5 times a power of 10.
 * An axis of the length `span` has `count` steps of this distance, or fewer.
 */
export function tickStep(span: number, count: number): number {
  if (!(span > 0 && span < Infinity)) return 1;
  const raw = span / Math.max(1, Math.floor(count));
  const power = 10 ** Math.floor(Math.log10(raw));
  // The quotient 5.000000000000001 is 5.
  const part = clean(raw / power);
  // A length near the ends of the numbers of the computer has no such step: its power of 10 is 0, or its step is not finite.
  // Then the step is the length of one step, or the whole length when that quotient is 0. Thus the step is more than 0.
  // A finite value x gives x % Infinity = x. Infinity and NaN give NaN.
  return clean((part <= 1 ? 1 : part <= 2 ? 2 : part <= 5 ? 5 : 10) * power) % Infinity || raw || span;
}

/** This function gives the multiples of `step` from `min` to `max`. */
function ticksIn(min: number, max: number, step: number): readonly number[] {
  // A value that is a multiple with a small error is a multiple.
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  // Above the safe integers, the next multiple is not a different number. Such a range has only its two ends.
  if (last - first + 1 > TICK_LIMIT || !Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return [min, max];
  const ticks: number[] = [];
  for (let at = first; at <= last; at += 1) ticks.push(multiple(at, step));
  return ticks;
}

/** The rules of the axis of the values of a chart. They come from the quantity, not from its values. */
export interface AxisRule {
  /**
   * The lowest value that the quantity can have, for example 0 for a count. The axis does not start below it.
   * An axis for a value below the floor starts at its usual place, so the value stays in the range.
   */
  readonly floor?: number | undefined;
  /** With `true`, each tick is a whole number: the step of the axis is 1 or more. Use it for a count. The default is `false`. */
  readonly whole?: boolean | undefined;
}

/**
 * This function gives an axis for the values from `low` to `high`. The range grows to a tick at each end.
 * It is the axis of the values of a chart. The axis aims at `count` steps between its ticks, and has at most one more.
 * `rule` gives the floor of the quantity, and makes each tick a whole number.
 */
export function niceAxis(low: number, high: number, count = 5, rule: AxisRule = {}): ChartAxis {
  if (!Number.isFinite(low) || !Number.isFinite(high) || low > high) return EMPTY_AXIS;
  // One value has no range. The axis shows the value in the middle of a range.
  const pad = low === high ? (low === 0 ? 1 : Math.abs(low) / 2) : 0;
  const floor = rule.floor !== undefined && low >= rule.floor ? rule.floor : -Infinity;
  const from = Math.max(floor, low - pad);
  const to = high + pad;
  const step = Math.max(rule.whole === true ? 1 : 0, tickStep(to - from, count));
  const min = Math.max(floor, multiple(Math.floor(from / step + 1e-9), step));
  const end = multiple(Math.ceil(to / step - 1e-9), step);
  // A whole step is much larger than a value such as 1e-12. Its axis has one step, because an axis with no length has no place for a value.
  const max = end > min ? end : min + step;
  // Values near the ends of the numbers of the computer can give an end or a length that is not finite. Then the range does not grow.
  return max - min < Infinity ? { min, max, step, ticks: ticksIn(min, max, step) } : tightAxis(low, high, count);
}

/**
 * This function gives an axis for the values from `low` to `high`. The range does not grow, so a tick is not always at an end.
 * It is the axis of the steps of a chart. The first step is at the start of the axis, and the last step is at its end.
 * A range with a length has two ticks or more. Thus some ranges have more ticks than `count` plus 1.
 */
export function tightAxis(low: number, high: number, count = 5): ChartAxis {
  if (!Number.isFinite(low) || !Number.isFinite(high) || low > high) return EMPTY_AXIS;
  if (low === high) return { min: low, max: high, step: 1, ticks: [low] };
  let step = tickStep(high - low, count);
  let ticks = ticksIn(low, high, step);
  // A step that is larger than half of the range can give one tick or no tick. The next smaller step gives more.
  for (let smaller = 0; ticks.length < 2 && smaller < SMALLER_STEPS; smaller += 1) {
    step = tickStep(step * 0.4, 1);
    ticks = ticksIn(low, high, step);
  }
  return { min: low, max: high, step, ticks };
}

/** The first digits of the ticks of a log axis. */
const DIGITS = [1, 2, 5] as const;

/** This function gives a tick of the log axes: 1 at 0, 2 at 1, 5 at 2, 10 at 3, and 0.5 at -1. The number comes from its text, so it has no error of a power. */
export const logTick = (at: number): number => Number(`${String(DIGITS[((at % 3) + 3) % 3])}e${String(Math.floor(at / 3))}`);

/** This function gives the place in the ticks of the log axes of the last tick that is not more than a positive value. */
export function tickBelow(value: number): number {
  // The start is one tick lower, because a logarithm can have a small error.
  let at = 3 * Math.floor(Math.log10(value)) - 1;
  while (logTick(at + 1) <= value) at += 1;
  return at;
}

/** This function gives the place of a value on the scale of an axis, in the unit of that scale. A value of 0 or less has no place on a log axis with no 0. */
function scaled(axis: ChartAxis, value: number): number {
  if (axis.log === undefined) return value;
  return axis.log > 0 ? Math.sign(value) * Math.log1p(Math.abs(value) / axis.log) : Math.log(Math.max(0, value));
}

/**
 * This function gives the place of a value on an axis: 0 at the start of the range and 1 at its end.
 * A value out of the range gives a place below 0 or above 1. An axis with one value has each value in its middle.
 * On a log axis with no 0, a value of 0 or less gives `-Infinity`.
 */
export function axisPart(axis: ChartAxis, value: number): number {
  const start = scaled(axis, axis.min);
  return axis.max > axis.min ? (scaled(axis, value) - start) / (scaled(axis, axis.max) - start) : 0.5;
}

/**
 * This function gives the count of the decimals of a tick near a value. A step of 0.5 has 1 decimal, and a step of 20 has 0.
 * A log axis has no equal step, so the power of 10 of the value gives its decimals.
 */
function stepDecimals(axis: ChartAxis, value: number): number {
  const step = axis.log === undefined ? axis.step : value === 0 ? 1 : 10 ** Math.floor(tickBelow(Math.abs(value)) / 3);
  if (!(step > 0) || !Number.isFinite(step)) return 0;
  let decimals = 0;
  while (decimals < DECIMAL_LIMIT && clean(step * 10 ** decimals) % 1 !== 0) decimals += 1;
  return decimals;
}

/** This function gives the text of a number with a fixed count of decimals. The value -0.04 with one decimal is zero, and zero has no sign. */
function fixed(value: number, decimals: number): string {
  const text = value.toFixed(decimals);
  return Number(text) === 0 ? (0).toFixed(decimals) : text;
}

/**
 * This function gives the text of a tick of an axis, with the decimals of the step of the axis.
 * Thus each tick of one linear axis has the same count of decimals. A tick of a log axis has the decimals that it needs. The text has no group separator.
 */
export function axisText(axis: ChartAxis, value: number): string {
  return fixed(value, stepDecimals(axis, value));
}

/**
 * This function gives the text of a value of a chart, for a readout or a table.
 * The text has the decimals that the value needs. It has at most two more decimals than a tick of the axis.
 */
export function valueText(axis: ChartAxis, value: number): string {
  const most = Math.min(DECIMAL_LIMIT, stepDecimals(axis, value) + MORE_DECIMALS);
  for (let decimals = 0; decimals < most; decimals += 1) {
    if (Math.abs(value - Number(value.toFixed(decimals))) <= Math.abs(value) * 1e-12) return fixed(value, decimals);
  }
  return fixed(value, most);
}

/**
 * This function gives an axis with fixed ends: `min` and `max` replace the ends of `axis`, and the ticks out of the new range go.
 * Give it ends that are in the range of `axis`, or near it. An end with no value keeps the end of `axis`. A range with no length gives `axis`.
 * A log axis with no 0 stays as it is for a `min` of 0 or less.
 */
export function fixedAxis(axis: ChartAxis, min: number = axis.min, max: number = axis.max): ChartAxis {
  // A log axis with no 0 has no place for an end of 0 or less.
  if (!(min < max) || (axis.log === 0 && min <= 0)) return axis;
  const slack = axis.step * 1e-9;
  return { ...axis, min, max, ticks: axis.ticks.filter((tick) => tick >= min - slack && tick <= max + slack) };
}

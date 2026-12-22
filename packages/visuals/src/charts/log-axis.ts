import { axisPart, EMPTY_AXIS, logTick, tickBelow, type AxisRule, type ChartAxis } from "./axis.ts";

/** This function gives the place in the ticks of the log axes of the first tick that is not less than a positive value. */
function tickAbove(value: number): number {
  const at = tickBelow(value);
  return logTick(at) < value ? at + 1 : at;
}

/** This function gives the end of a log axis at a value, or away from 0 to the next tick. */
const logOut = (value: number): number => (value === 0 ? 0 : Math.sign(value) * Math.min(Number.MAX_VALUE, logTick(tickAbove(Math.abs(value)))));

/** This function gives the end of a log axis at a value, or toward 0 to the next tick. */
const logIn = (value: number): number => (value === 0 ? 0 : Math.sign(value) * logTick(tickBelow(Math.abs(value))));

/** The rules of a log axis. */
export interface LogAxisRule extends AxisRule {
  /**
   * The smallest distance from 0 of a value that the chart shows, except 0. An axis with the value 0 uses it: the axis is almost linear from 0 to this value.
   * The default is a thousandth of the largest value.
   */
  readonly near?: number | undefined;
}

/** The smallest space between the value 0 and its next tick on a log axis, as a part of the space of one step. */
const ZERO_SPACE = 0.6;

/**
 * This function gives a log axis for the values from `low` to `high`. The range grows at each end to 1, 2 or 5 times a power of 10.
 * With a `low` above 0, each equal factor has an equal length. With 0 or a value below it, the axis is a symmetric log: it has a place for each value.
 *
 * The ticks are 1, 2 and 5 times each power of 10. An axis with more than `count` steps has only powers of 10: each power, each second power or fewer.
 * Then the ticks have equal distances.
 */
export function logAxis(low: number, high: number, count = 5, rule: LogAxisRule = {}): ChartAxis {
  if (!Number.isFinite(low) || !Number.isFinite(high) || low > high) return EMPTY_AXIS;
  // One value has no range. The axis shows the value in the middle of a range.
  const pad = low === high ? (low === 0 ? 1 : Math.abs(low) / 2) : 0;
  const floor = rule.floor !== undefined && low >= rule.floor ? rule.floor : -Infinity;
  const from = Math.max(floor, low - pad);
  const to = high + pad;
  const min = Math.max(floor, from < 0 ? logOut(from) : logIn(from));
  const max = to < 0 ? logIn(to) : logOut(to);
  const most = Math.max(-min, max);
  const near = Math.min(most, rule.near !== undefined && rule.near > 0 ? rule.near : most / 1000);
  // The quotient of two values of an axis is finite.
  const log = min > 0 ? 0 : logIn(Math.max(rule.whole === true ? 1 : 0, near, most / 1e300));
  const axis = { min, max, step: max - min, ticks: [min, max], log };
  if (!(min < max)) return { ...axis, ticks: [min] };

  /** The ticks of one side of the 0, from the distance `start` to the distance `end`. The place of each tick is a multiple of `every`. */
  const side = (start: number, end: number, every: number): number[] => {
    const list: number[] = [];
    if (!(end > 0)) return list;
    const last = tickBelow(end);
    for (let at = Math.ceil(tickAbove(start) / every) * every; at <= last; at += every) {
      const tick = logTick(at);
      if (rule.whole !== true || Number.isInteger(tick)) list.push(tick);
    }
    return list;
  };
  const steps = Math.max(1, Math.floor(count));
  /** The ticks at each place that is a multiple of `every`. A tick that is too near the 0 goes. */
  const level = (every: number): readonly number[] => {
    if (log === 0) return side(min, max, every);
    const zero = axisPart(axis, 0);
    const far = (tick: number): boolean => Math.abs(axisPart(axis, tick) - zero) >= ZERO_SPACE / steps;
    const below = side(Math.max(log, -max), -min, every).map((tick) => -tick);
    return [...below.reverse().filter(far), ...(max >= 0 ? [0] : []), ...side(log, max, every).filter(far)];
  };
  let every = 1;
  let ticks = level(every);
  while (ticks.length > steps + 1) {
    // Three places are one power of 10.
    every = every === 1 ? 3 : every + 3;
    ticks = level(every);
  }
  if (ticks.length < 2) {
    // A short range has fewer than two powers of 10. Its ends are ticks then.
    const ends = [min, ...ticks.filter((tick) => tick > min && tick < max), max];
    ticks = ends.length > steps + 1 ? [min, max] : ends;
  }
  return { ...axis, step: (ticks[1] ?? max) - (ticks[0] ?? min), ticks };
}

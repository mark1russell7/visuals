import type { ChartAxis } from "./axis.ts";

/** The unit of the steps of an axis of the time, or the unit of a text of a time. */
export type TimeUnit = "ms" | "second" | "minute" | "hour" | "day" | "month" | "year";

/** An axis of the time. Its values are milliseconds after 1970-01-01, 00:00 UTC. Its ticks are at full units of the time in UTC. */
export interface TimeAxis extends ChartAxis {
  /** The unit of the distance between two ticks. */
  readonly unit: TimeUnit;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The mean length of a month. It chooses the step of an axis. A tick of months is at the first day of its month. */
const MONTH = 30.436875 * DAY;

/** The first Monday after 1970-01-01. A step of weeks has its ticks on a Monday. */
const MONDAY = 4 * DAY;

/** The largest time that a date can have, in milliseconds. The least time is the negative value. */
export const TIME_LIMIT = 8.64e15;

/** One distance between two ticks of the time: a count of a unit, and its length in milliseconds. */
interface TimeStep {
  readonly unit: TimeUnit;
  readonly count: number;
  readonly length: number;
}

const stepsOf = (unit: TimeUnit, length: number, counts: readonly number[]): readonly TimeStep[] => counts.map((count) => ({ unit, count, length: count * length }));

/** The steps of an axis of the time, from the smallest step to the largest step. */
const STEPS: readonly TimeStep[] = [
  ...stepsOf("ms", 1, [1, 2, 5, 10, 20, 50, 100, 200, 500]),
  ...stepsOf("second", SECOND, [1, 5, 15, 30]),
  ...stepsOf("minute", MINUTE, [1, 5, 15, 30]),
  ...stepsOf("hour", HOUR, [1, 3, 6, 12]),
  ...stepsOf("day", DAY, [1, 2, 7, 14]),
  ...stepsOf("month", MONTH, [1, 3, 6]),
  ...stepsOf("year", 12 * MONTH, [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5]),
];

/** This function gives the time of the first day of a month. `index` is the count of the months after the start of the year 0. */
function monthStart(index: number): number {
  const year = Math.floor(index / 12);
  return new Date(0).setUTCFullYear(year, index - year * 12, 1);
}

/** This function gives the ticks of a step from `low` to `high`, in increasing order. */
function ticksOf(low: number, high: number, step: TimeStep): readonly number[] {
  const months = step.unit === "year" ? 12 * step.count : step.unit === "month" ? step.count : 0;
  const origin = step.unit === "day" && step.count % 7 === 0 ? MONDAY : 0;
  const date = new Date(low);
  let at = months > 0 ? Math.floor((date.getUTCFullYear() * 12 + date.getUTCMonth()) / months) : Math.ceil((low - origin) / step.length);
  // The first month can start before the range. It can also start before the first date, and then it has no time.
  if (months > 0 && !(monthStart(at * months) >= low)) at += 1;
  const ticks: number[] = [];
  for (; ; at += 1) {
    const time = months > 0 ? monthStart(at * months) : origin + at * step.length;
    // A month after the largest date has no time.
    if (!(time <= high)) break;
    ticks.push(time);
  }
  return ticks;
}

/**
 * This function gives an axis of the time from `low` to `high`, in milliseconds. The range does not grow, so a tick is not always at an end.
 * The distance between two ticks is a step that a person reads: 15 minutes, 6 hours, a week or 3 months. The ticks are in UTC.
 * The axis has `count` steps or fewer. A range with one tick or no tick gets the next smaller step.
 */
export function timeAxis(low: number, high: number, count = 5): TimeAxis {
  if (!(low >= -TIME_LIMIT && high <= TIME_LIMIT && low <= high)) return { min: 0, max: 1, step: 1, ticks: [], unit: "ms" };
  let index = STEPS.findIndex((step) => (high - low) / step.length <= count);
  if (index < 0) index = STEPS.length - 1;
  let step: TimeStep = STEPS[index]!;
  let ticks = ticksOf(low, high, step);
  while (high > low && ticks.length < 2 && index > 0) {
    index -= 1;
    step = STEPS[index]!;
    ticks = ticksOf(low, high, step);
  }
  return { min: low, max: high, step: step.length, ticks: ticks.length > 0 ? ticks : [low], unit: step.unit };
}

/** This function gives a function that writes a time in UTC, in the form of English (United States). */
const writer = (options: Intl.DateTimeFormatOptions): ((time: number) => string) => {
  const format = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", hourCycle: "h23", ...options });
  return (time) => format.format(time);
};

/** The parts of the time of a day for each unit that is less than a day. */
const CLOCK: Readonly<Partial<Record<TimeUnit, Intl.DateTimeFormatOptions>>> = {
  hour: { hour: "2-digit", minute: "2-digit" },
  minute: { hour: "2-digit", minute: "2-digit" },
  second: { hour: "2-digit", minute: "2-digit", second: "2-digit" },
  ms: { hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 },
};

/**
 * This function gives the function of the texts of the ticks of an axis of the time: "14:30", "Dec 3", "Dec 2026" or "2026".
 * On an axis of hours, a tick at the start of a day has the text of its day.
 */
export function timeTicks(unit: TimeUnit): (time: number) => string {
  const day = writer({ month: "short", day: "numeric" });
  const clock = CLOCK[unit];
  if (clock !== undefined) {
    const write = writer(clock);
    return (time) => (time % DAY === 0 ? day(time) : write(time));
  }
  return unit === "day" ? day : writer(unit === "month" ? { month: "short", year: "numeric" } : { year: "numeric" });
}

/**
 * This function gives the function of the texts of a list of times, for a readout or a table: "Dec 3, 2026" or "Dec 3, 2026, 14:30 UTC".
 * Each text has the smallest unit that one of the times needs. Times at the start of a day have only their date.
 */
export function timeTexts(times: readonly number[]): (time: number) => string {
  const full = (length: number): boolean => times.every((time) => time % length === 0);
  const unit: TimeUnit = full(DAY) ? "day" : full(MINUTE) ? "minute" : full(SECOND) ? "second" : "ms";
  const write = writer({ year: "numeric", month: "short", day: "numeric", ...CLOCK[unit] });
  return unit === "day" ? write : (time) => `${write(time)} UTC`;
}

import type { Point } from "@mark1russell7/layout-contract";
import { pixel } from "./frame.ts";
import { timeTexts, TIME_LIMIT } from "./time-axis.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One value of a signal at a time, in milliseconds after 1970-01-01, 00:00 UTC. */
export interface WavePoint {
  readonly time: number;
  readonly value: number;
}

/** The limit of a signal. A value of `near` or more is near the limit, and a value of `over` or more is over it. */
export interface WaveLimit {
  readonly near: number;
  readonly over: number;
}

/** One live signal: a value of a machine or of a service, with its values over time. */
export interface WaveSignal {
  /** The name of the signal. Each signal of a chart has a different name. */
  readonly name: string;
  /** The unit of the values, for example `%` or `°C`. */
  readonly unit?: string | undefined;
  /** The values, from the oldest to the newest. A signal with no point has no reading. */
  readonly points: readonly WavePoint[];
  readonly limit?: WaveLimit | undefined;
  /** With `true`, the wave starts at the value 0. Use it for a count and for a percent. */
  readonly zero?: boolean | undefined;
  /** The least value of the top of the wave, for example 100 for a percent. */
  readonly top?: number | undefined;
}

/** The data of the waves: signals over one span of time. */
export interface Waves {
  readonly signals: readonly WaveSignal[];
  /** The span of the time. The default is the span of the points of all the signals. */
  readonly span?: WaveSpan | undefined;
}

/** A span of time, in milliseconds. */
export interface WaveSpan {
  readonly from: number;
  readonly to: number;
}

/**
 * The levels of a signal, from the best to the worst:
 *
 * - `unknown`: the signal has no reading.
 * - `ok`: the value is below the limit, or the signal has no limit.
 * - `near`: the value is near the limit.
 * - `over`: the value is over the limit.
 */
export const WAVE_LEVELS = ["unknown", "ok", "near", "over"] as const;

/** The level of a signal. */
export type WaveLevel = (typeof WAVE_LEVELS)[number];

/** This function gives the level of a value against a limit. A value that is not a finite number has the level `unknown`. */
export function waveLevel(value: number | undefined, limit: WaveLimit | undefined): WaveLevel {
  if (value === undefined || !Number.isFinite(value)) return "unknown";
  if (limit === undefined) return "ok";
  return value >= limit.over ? "over" : value >= limit.near ? "near" : "ok";
}

/** This function gives the level of the last value of a signal. */
export const signalLevel = (signal: Pick<WaveSignal, "points" | "limit">): WaveLevel => waveLevel(signal.points.at(-1)?.value, signal.limit);

/** This function gives the worst of a list of levels. An empty list gives `unknown`. */
export const worstLevel = (levels: Iterable<WaveLevel>): WaveLevel => WAVE_LEVELS[Math.max(0, ...[...levels].map((level) => WAVE_LEVELS.indexOf(level)))]!;

/** This function gives the indexes of the signals with the worst level first. Two signals of one level keep the order of the data. */
export function wavesOrder(signals: readonly Pick<WaveSignal, "points" | "limit">[]): readonly number[] {
  const rank = signals.map((signal) => WAVE_LEVELS.indexOf(signalLevel(signal)));
  return signals.map((_signal, index) => index).sort((a, b) => rank[b]! - rank[a]! || a - b);
}

/**
 * These are the codes of the faults of the waves:
 *
 * - `name`: a signal has no name, or the name of an earlier signal.
 * - `number`: a time, a value or a limit is not a finite number.
 * - `order`: the times of a signal do not increase, or the span ends before it starts.
 * - `limit`: the value `near` of a limit is above its value `over`.
 */
export const WAVES_FAULT_CODES = ["name", "number", "order", "limit"] as const;

/** A code of a fault of the waves. */
export type WavesFaultCode = (typeof WAVES_FAULT_CODES)[number];

/** One fault of the data of the waves. */
export interface WavesFault {
  readonly code: WavesFaultCode;
  /** The part of the data with the fault, for example `signals[0].points[3].value`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** This function gives the faults of the data of the waves. An empty list tells that the chart can draw the data. */
export function checkWaves(data: Waves): readonly WavesFault[] {
  const faults: WavesFault[] = [];
  const fault = (code: WavesFaultCode, part: string, message: string): void => void faults.push({ code, part, message: `${part} ${message}` });
  const finite = (part: string, value: number | undefined, limit = Infinity): boolean => {
    if (value === undefined || (Number.isFinite(value) && Math.abs(value) <= limit)) return true;
    fault("number", part, limit === Infinity ? `is not a finite number: ${String(value)}` : `is not a time: ${String(value)}`);
    return false;
  };
  const { span } = data;
  if (span !== undefined) {
    const good = [finite("span.from", span.from, TIME_LIMIT), finite("span.to", span.to, TIME_LIMIT)].every(Boolean);
    if (good && span.to < span.from) fault("order", "span", `ends before it starts: ${String(span.to)} is before ${String(span.from)}`);
  }
  const names = new Set<string>();
  data.signals.forEach((signal, at) => {
    const part = `signals[${String(at)}]`;
    const name = signal.name.trim();
    if (name === "") fault("name", `${part}.name`, "is empty");
    else if (names.has(name)) fault("name", `${part}.name`, `is the name of an earlier signal: ${name}`);
    names.add(name);
    finite(`${part}.top`, signal.top);
    const { limit } = signal;
    if (limit !== undefined) {
      const good = [finite(`${part}.limit.near`, limit.near), finite(`${part}.limit.over`, limit.over)].every(Boolean);
      if (good && limit.near > limit.over) fault("limit", `${part}.limit`, `is near at ${String(limit.near)}, above the value ${String(limit.over)} that is over it`);
    }
    signal.points.forEach((point, index) => {
      const here = `${part}.points[${String(index)}]`;
      finite(`${here}.value`, point.value);
      const before = signal.points[index - 1]?.time;
      if (finite(`${here}.time`, point.time, TIME_LIMIT) && before !== undefined && !(point.time > before)) fault("order", `${here}.time`, `is not after the time before it: ${String(point.time)}`);
    });
  });
  return faults;
}

/** This function gives the span of the waves: the span of the data, or the span from the oldest point to the newest point. */
export function wavesSpan(data: Waves): WaveSpan {
  if (data.span !== undefined) return data.span;
  let from = Infinity;
  let to = -Infinity;
  for (const { points } of data.signals) {
    from = Math.min(from, points[0]?.time ?? from);
    to = Math.max(to, points.at(-1)?.time ?? to);
  }
  return from > to ? { from: 0, to: 0 } : { from, to };
}

/** The box of the picture of a wave, in CSS pixels. */
export interface WaveBox {
  readonly width: number;
  readonly height: number;
  /** The free space at each side. The default is 3, so the dot of the last value stays in the picture. */
  readonly pad?: number | undefined;
}

/** A band of a wave between two heights, in CSS pixels from the top. */
export interface WaveBand {
  readonly y: number;
  readonly height: number;
}

/** The picture of a wave in its box. The y axis goes down, as in SVG. */
export interface WavePicture {
  /** The path of the top edge. It goes through each point, and it has no peak between two points. A gap in the time starts a new part. */
  readonly edge: string;
  /** The path of the filled wave: each part of the edge, closed to the bottom of the box. */
  readonly area: string;
  /** The band of the values near the limit, and the band of the values over it. A band out of the box is `undefined`. */
  readonly bands: { readonly near: WaveBand | undefined; readonly over: WaveBand | undefined };
  /** The place of each point, in the order of the points. */
  readonly dots: readonly Point[];
  /** The values at the bottom and at the top of the box. */
  readonly low: number;
  readonly high: number;
  /** The level of the last value. */
  readonly level: WaveLevel;
}

/** A gap in the time is longer than this count of usual steps. */
const GAP_STEPS = 3;

/** The part of the range that is free above and below the values of a wave with no value 0. */
const MARGIN = 0.08;

/** This function gives the lowest and the highest number of a list that is not empty. A long list does not go on the stack of the calls. */
function endsOf(values: readonly number[]): { readonly low: number; readonly high: number } {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    if (value < low) low = value;
    if (value > high) high = value;
  }
  return { low, high };
}

/** This function gives the ends of the y axis of a wave. */
function rangeOf({ points, limit, zero, top }: Pick<WaveSignal, "points" | "limit" | "zero" | "top">): { readonly low: number; readonly high: number } {
  const values = points.map((point) => point.value);
  if (zero === true) {
    const { low, high } = endsOf([0, top ?? 0, limit?.over ?? 0, ...values]);
    return { low, high: high > low ? high : low + 1 };
  }
  const all = [...values, ...(limit === undefined ? [] : [limit.near]), ...(top === undefined ? [] : [top])];
  if (all.length === 0) return { low: 0, high: 1 };
  const { low, high } = endsOf(all);
  if (high === low) {
    const margin = Math.max(Math.abs(high) * 0.1, 1);
    return { low: low - margin, high: high + margin };
  }
  // With each value below the limit, the range goes a little above the limit. The band near the limit is then a band and not a line.
  const above = limit !== undefined && high === limit.near ? 2.5 * MARGIN : MARGIN;
  return { low: low - (high - low) * MARGIN, high: high + (high - low) * above };
}

/** This function gives the usual step of the time of a list of points: the median of the distances. */
function usualStep(points: readonly WavePoint[]): number {
  const steps = points.slice(1).map((point, at) => point.time - points[at]!.time).sort((a, b) => a - b);
  return steps[Math.floor(steps.length / 2)] ?? 0;
}

/**
 * This function gives the curve through the places of one part of a wave.
 * It is a monotone cubic curve (Fritsch and Carlson): between two points, it stays between their values, so the wave shows no false peak.
 */
function curveOf(part: readonly Point[]): string {
  const first = part[0]!;
  const start = `M${pixel(first.x)} ${pixel(first.y)}`;
  if (part.length === 1) return `${start}h0`;
  const slope = part.slice(1).map((point, at) => (point.x > part[at]!.x ? (point.y - part[at]!.y) / (point.x - part[at]!.x) : 0));
  const tangent = part.map((_point, at) => {
    const before = slope[at - 1];
    const after = slope[at];
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    // A turn is flat. The harmonic mean of the two slopes holds each other tangent in the limit of a monotone curve.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const curves = part.slice(1).map((point, at) => {
    const from = part[at]!;
    const third = (point.x - from.x) / 3;
    return `C${pixel(from.x + third)} ${pixel(from.y + tangent[at]! * third)} ${pixel(point.x - third)} ${pixel(point.y - tangent[at + 1]! * third)} ${pixel(point.x)} ${pixel(point.y)}`;
  });
  return start + curves.join("");
}

/**
 * This function gives the picture of a wave in a box. The x axis is the time of the span, or the time of the points with no span.
 *
 * - A wave with `zero` has the value 0 at its bottom. Its top holds the values, the limit `over` and the value `top`.
 * - Each other wave holds its values and the limit `near`, with a margin. Thus a wave of a temperature is not a flat line.
 * - A distance of more than three usual steps is a gap. The wave has no edge there.
 */
export function wavePicture(signal: Pick<WaveSignal, "points" | "limit" | "zero" | "top">, box: WaveBox, span?: WaveSpan): WavePicture {
  const { points, limit } = signal;
  const pad = box.pad ?? 3;
  const width = Math.max(box.width - 2 * pad, 0);
  const height = Math.max(box.height - 2 * pad, 0);
  const bottom = pad + height;
  const { low, high } = rangeOf(signal);
  const { from, to } = span ?? { from: points[0]?.time ?? 0, to: points.at(-1)?.time ?? 0 };
  const y = (value: number): number => bottom - ((value - low) / (high - low)) * height;
  const dots = points.map((point): Point => ({ x: pad + (to > from ? (point.time - from) / (to - from) : 1) * width, y: y(point.value) }));

  const gap = GAP_STEPS * usualStep(points);
  const parts: Point[][] = [];
  dots.forEach((dot, at) => {
    if (at === 0 || points[at]!.time - points[at - 1]!.time > gap) parts.push([]);
    parts.at(-1)!.push(dot);
  });
  const curves = parts.map(curveOf);

  const inside = (place: number): number => Math.min(Math.max(place, pad), bottom);
  const band = (from: number, to: number): WaveBand | undefined => (to - from < 0.05 ? undefined : { y: from, height: to - from });
  const over = limit === undefined ? pad : inside(y(limit.over));
  const near = limit === undefined ? pad : inside(y(limit.near));
  return {
    edge: curves.join(""),
    area: parts.map((part, at) => (part.length < 2 ? "" : `${curves[at]!}L${pixel(part.at(-1)!.x)} ${pixel(bottom)}L${pixel(part[0]!.x)} ${pixel(bottom)}Z`)).join(""),
    bands: { near: band(over, near), over: band(pad, over) },
    dots,
    low,
    high,
    level: signalLevel(signal),
  };
}

/** The text of a value of a signal, for example with its unit. */
export type WaveFormat = (value: number, signal: Pick<WaveSignal, "unit">) => string;

/** The text of a value when the page gives no format: at most three significant digits after a whole number, and the unit. */
export const waveValueText: WaveFormat = (value, { unit }) => {
  const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  const text = String(Number(value.toFixed(digits)));
  return unit === undefined || unit === "" ? text : /^[%°]/.test(unit) ? `${text}${unit}` : `${text} ${unit}`;
};

/** The words of the waves. A page gives the words of its own signals, for example "Alarm" for a value over its limit. */
export interface WavesWords extends ChartWords {
  /** The name of each level. */
  readonly level: Readonly<Record<WaveLevel, string>>;
  /** The state of a signal that has a value and no limit. */
  readonly free: string;
  readonly limit: string;
  /** The heads of the columns of the table. */
  readonly signal: string;
  readonly last: string;
  readonly state: string;
  readonly range: string;
  /** This function gives the text of the count of the signals at a level, for example "2 of 7 over the limit". */
  readonly count: (count: string, all: string, level: string) => string;
}

/** The English words of the waves. */
export const WAVES_WORDS: WavesWords = {
  ...CHART_WORDS,
  level: { unknown: "No reading", ok: "Below the limit", near: "Near the limit", over: "Over the limit" },
  free: "No limit",
  limit: "Limit",
  signal: "Signal",
  last: "Last value",
  state: "State",
  range: "Range",
  count: (count, all, level) => `${level}: ${count} of ${all}`,
};

/** The texts of one signal, for a card, a table and a screen reader. */
export interface WaveTexts {
  readonly name: string;
  /** The last value. A signal with no point has no text. */
  readonly last: string | undefined;
  readonly level: WaveLevel;
  /** The name of the level, or the word `free` for a signal with no limit. */
  readonly state: string;
  /** The range from the limit `near` to the limit `over`. */
  readonly limit: string | undefined;
  /** The range from the lowest value to the highest value. */
  readonly range: string | undefined;
}

/** This function gives the texts of each signal, in the order of the data. */
export function wavesTexts(data: Waves, format: WaveFormat = waveValueText, words: WavesWords = WAVES_WORDS): readonly WaveTexts[] {
  return data.signals.map((signal) => {
    const { name, limit, points } = signal;
    const level = signalLevel(signal);
    const last = points.at(-1);
    const ends = endsOf(points.map((point) => point.value));
    const span = (low: number, high: number): string => words.span(format(low, signal), format(high, signal));
    return {
      name,
      last: last && format(last.value, signal),
      level,
      state: level === "ok" && limit === undefined ? words.free : words.level[level],
      limit: limit && span(limit.near, limit.over),
      range: last && span(ends.low, ends.high),
    };
  });
}

/** This function gives one signal as one text, for a person who does not see the wave. */
export function waveText(texts: WaveTexts, words: WavesWords = WAVES_WORDS): string {
  const { name, last, state, limit, range } = texts;
  return `${[last === undefined ? name : words.item(name, last), state, limit && words.item(words.limit, limit), range && words.item(words.range, range)].filter((part) => part !== undefined && part !== "").join(". ")}.`;
}

/** This function gives the waves as one text. It starts with the count of the signals at each bad level, and it then has the text of each signal. */
export function wavesText(data: Waves, format: WaveFormat = waveValueText, words: WavesWords = WAVES_WORDS): string {
  if (data.signals.length === 0) return words.empty;
  const texts = wavesTexts(data, format, words);
  const counts = (["over", "near", "unknown"] as const).flatMap((level) => {
    const count = texts.filter((one) => one.level === level).length;
    return count === 0 ? [] : [`${words.count(String(count), String(texts.length), words.level[level])}.`];
  });
  return [...counts, ...texts.map((one) => waveText(one, words))].join(" ");
}

/** The waves as a table: the heads and one row for each signal. */
export interface WavesTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** This function gives the waves as a table, for a person who does not see the chart. A cell with no value is empty. */
export function wavesTable(data: Waves, format: WaveFormat = waveValueText, words: WavesWords = WAVES_WORDS): WavesTable {
  return {
    head: [words.signal, words.last, words.state, words.limit, words.range],
    rows: wavesTexts(data, format, words).map(({ name, last, state, limit, range }) => [name, last ?? "", state, limit ?? "", range ?? ""]),
  };
}

/** This function gives each time of the signals one time, in increasing order. The slider of the chart goes through them. */
export function wavesTimes(data: Waves): readonly number[] {
  return [...new Set(data.signals.flatMap(({ points }) => points.map((point) => point.time)))].sort((a, b) => a - b);
}

/**
 * This function gives the index of the nearest point of a signal at a time. A point farther than one usual step does not count.
 * A signal in a gap has no point there, so the chart tells no value that the signal did not have.
 */
export function waveAt(points: readonly WavePoint[], time: number): number | undefined {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (points[middle]!.time < time) low = middle + 1;
    else high = middle;
  }
  const after = points[low];
  const before = points[low - 1];
  const at = after === undefined || (before !== undefined && time - before.time < after.time - time) ? low - 1 : low;
  const found = points[at];
  return found === undefined || Math.abs(found.time - time) > usualStep(points) ? undefined : at;
}

/** This function gives the function of the texts of the times of the waves, for example "Dec 3, 2026, 14:30 UTC". */
export const wavesTimeText = (data: Waves): ((time: number) => string) => timeTexts(wavesTimes(data));

import type { Rect } from "@mark1russell7/layout-contract";
import { compare, floor, fromNumber, mul, rational, sub, toNumber, toString, type Rational } from "@mark1russell7/rational";
import { axisText, tightAxis, type ChartAxis } from "./axis.ts";
import { plotOf, stepCount, ticksAcross, type ChartTick } from "./frame.ts";
import type { ChartOmission } from "./parts.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One rhythm of a loop: its name and the count of its beats. The beats have equal distances, and the first beat is at the start of the loop. */
export interface Rhythm {
  readonly name: string;
  /** The count of the beats in one loop: a whole number from 1 to 64. */
  readonly beats: number;
}

/** The rhythms that go through one loop together, for example 3 beats against 4 beats. */
export interface Rhythms {
  readonly parts: readonly Rhythm[];
  /** The time of one loop, in seconds. With no time, the view gives each place as a part of the loop only. */
  readonly loop?: number | undefined;
}

/** The part of the loop that a view shows. The start of the loop is 0, and its end is 1. */
export interface RhythmWindow {
  readonly from: number;
  readonly to: number;
}

/** The limits of the rhythms of a view. */
export const RHYTHM_LIMITS: { readonly parts: number; readonly beats: number; readonly span: number } = {
  /** The most rhythms of one loop. */
  parts: 8,
  /** The most beats of one rhythm. */
  beats: 64,
  /** The least part of the loop that a view shows. */
  span: 1 / 4096,
};

/** The time of one loop of a player, in seconds, when the rhythms have no time. */
export const RHYTHM_PLAY_TIME = 4;

/** The time that a beat stays large after the player goes through it, in milliseconds. */
export const RHYTHM_PULSE = 180;

/** The full loop. */
export const RHYTHM_LOOP: RhythmWindow = { from: 0, to: 1 };

/** The sizes of the picture of the rhythms, in CSS pixels. */
export const RHYTHM_SIZES = {
  /** The height of the lane of one rhythm. */
  lane: 64,
  /** The place of the line of a lane, from its top. */
  line: 34,
  /** The radius of the dot of a beat. */
  beat: 6,
  /** The least distance of two marks of a lane. A lane shows more subdivisions when they have this distance. */
  gap: 28,
  /** The width of one character of a text of a mark. */
  letter: 7.5,
} as const;

const INSET = { left: 10, right: 10, top: 0, bottom: 24 };

/**
 * These are the codes of the faults of the rhythms:
 *
 * - `count`: a loop has no more than 8 rhythms.
 * - `name`: a rhythm has no name, or it has the name of an earlier rhythm.
 * - `beats`: the count of the beats is not a whole number from 1 to 64.
 * - `loop`: the time of the loop is not a positive number.
 */
export const RHYTHM_FAULT_CODES = ["count", "name", "beats", "loop"] as const;

/** A code of a fault of the rhythms. */
export type RhythmFaultCode = (typeof RHYTHM_FAULT_CODES)[number];

/** One fault of the rhythms. A view draws no picture of rhythms with a fault. */
export interface RhythmFault extends ChartOmission {
  readonly code: RhythmFaultCode;
}

/** This function gives the faults of the rhythms. Rhythms with no fault give an empty list. */
export function checkRhythms({ parts, loop }: Rhythms): readonly RhythmFault[] {
  const faults: RhythmFault[] = [];
  const fault = (code: RhythmFaultCode, part: string, says: string): void => void faults.push({ code, part, message: `${part} ${says}` });
  if (parts.length > RHYTHM_LIMITS.parts) fault("count", "parts", `has more than ${String(RHYTHM_LIMITS.parts)} rhythms: ${String(parts.length)}`);
  const names = new Set<string>();
  parts.forEach(({ name, beats }, at) => {
    const part = `parts[${String(at)}]`;
    if (name.trim() === "") fault("name", `${part}.name`, "is empty");
    else if (names.has(name)) fault("name", `${part}.name`, `is the name of an earlier rhythm: ${name}`);
    names.add(name);
    if (!(Number.isInteger(beats) && beats >= 1 && beats <= RHYTHM_LIMITS.beats)) fault("beats", `${part}.beats`, `is not a whole number from 1 to ${String(RHYTHM_LIMITS.beats)}: ${String(beats)}`);
  });
  if (loop !== undefined && !(Number.isFinite(loop) && loop > 0)) fault("loop", "loop", `is not a positive time in seconds: ${String(loop)}`);
  return faults;
}

/** A time of the loop with no rounding. */
export interface RhythmTime {
  /** The part of the loop as a fraction in lowest terms, for example `2/3`. */
  readonly exact: string;
  /** The nearest number to the part of the loop. */
  readonly at: number;
  /** The time in seconds as a fraction in lowest terms, for example `4/3`. A loop with no time has none. */
  readonly seconds?: string | undefined;
  /** The nearest number to the time in seconds. */
  readonly time?: number | undefined;
}

/** One mark of a lane: a beat, or a subdivision of a beat. */
export interface RhythmMark extends RhythmTime {
  /** The index of the rhythm. */
  readonly part: number;
  /** The index of the beat that the mark is on or after. */
  readonly beat: number;
  /** The place in the beat as a fraction, for example `1/2`. A beat has `0`. */
  readonly inside: string;
  /** The level of the mark: 0 for a beat, 1 for the half of a beat, 2 for its quarters, and more. */
  readonly level: number;
  /** The indexes of the other rhythms that have a beat at exactly this time. */
  readonly same: readonly number[];
}

/** The time of a loop as a rational number. */
const loopOf = ({ loop }: Rhythms): Rational | undefined => (loop === undefined ? undefined : fromNumber(loop));

function timeOf(place: Rational, loop: Rational | undefined): RhythmTime {
  const seconds = loop === undefined ? undefined : mul(place, loop);
  return { exact: toString(place), at: toNumber(place), ...(seconds === undefined ? {} : { seconds: toString(seconds), time: toNumber(seconds) }) };
}

const fraction = (top: number, bottom: number): Rational => rational(BigInt(top), BigInt(bottom));

/** This function tells if a rhythm has a beat at a time. The test is exact: the place in beats is a whole number. */
const beatAt = (beats: number, place: Rational): boolean => mul(place, fraction(beats, 1)).d === 1n;

/**
 * This function gives the marks of one rhythm in a window: its beats, and the subdivisions of each level up to `level`.
 * Each level divides the distance of two marks by 2. The end of the loop is the start of the next loop, so it has no mark.
 */
export function rhythmMarks(data: Rhythms, part: number, level: number = 0, { from, to }: RhythmWindow = RHYTHM_LOOP): readonly RhythmMark[] {
  const beats = data.parts[part]?.beats ?? 0;
  const loop = loopOf(data);
  const parts = 2 ** level;
  const steps = beats * parts;
  const marks: RhythmMark[] = [];
  for (let step = Math.max(0, Math.ceil(from * steps)); step < steps && step <= to * steps; step += 1) {
    const place = fraction(step, steps);
    const inside = step % parts;
    let own = inside === 0 ? 0 : level;
    for (let half = inside; half !== 0 && half % 2 === 0; half /= 2) own -= 1;
    const same = data.parts.flatMap((other, at) => (at !== part && beatAt(other.beats, place) ? [at] : []));
    marks.push({ ...timeOf(place, loop), part, beat: Math.floor(step / parts), inside: toString(fraction(inside, parts)), level: own, same });
  }
  return marks;
}

/** A time of the loop with a beat, and the rhythms that have a beat there. */
export interface RhythmBeat extends RhythmTime {
  readonly parts: readonly number[];
}

/** This function gives each time of the loop with a beat, in the order of the time. Beats of two rhythms at one time are one entry. */
export function rhythmBeats(data: Rhythms): readonly RhythmBeat[] {
  const loop = loopOf(data);
  const times = new Map<string, { readonly place: Rational; readonly parts: number[] }>();
  data.parts.forEach(({ beats }, part) => {
    for (let beat = 0; beat < beats; beat += 1) {
      const place = fraction(beat, beats);
      const key = toString(place);
      const found = times.get(key);
      if (found === undefined) times.set(key, { place, parts: [part] });
      else found.parts.push(part);
    }
  });
  return [...times.values()].sort((a, b) => compare(a.place, b.place)).map(({ place, parts }) => ({ ...timeOf(place, loop), parts }));
}

/** This function gives the beats that a player goes through from one place of the loop to a different place, without the first place. */
export function rhythmPassed(beats: readonly RhythmBeat[], from: number, to: number): readonly RhythmBeat[] {
  // The end of a loop is the start of the next loop, so the beats of a long step can come from more than one loop.
  const passed: RhythmBeat[] = [];
  for (let turn = Math.floor(from); turn <= Math.floor(to); turn += 1) passed.push(...beats.filter(({ at }) => at + turn > from && at + turn <= to));
  return passed;
}

/** The distance of a mark to the nearest beat of a different rhythm. */
export interface RhythmGap extends RhythmTime {
  /** The index of the different rhythm. */
  readonly part: number;
  /** The index of its nearest beat. */
  readonly beat: number;
  /** The side of the beat that has the mark. With `same`, the two are at the same time. */
  readonly side: "same" | "before" | "after";
}

/**
 * This function gives the distance from a mark to the nearest beat of each other rhythm, with no rounding.
 * The nearest beat can be the first beat of the next loop. Of two beats at the same distance, the function gives the earlier one.
 */
export function rhythmGaps(data: Rhythms, mark: Pick<RhythmMark, "part" | "beat" | "inside">): readonly RhythmGap[] {
  const loop = loopOf(data);
  const own = data.parts[mark.part]?.beats ?? 1;
  const [top = 0, bottom = 1] = mark.inside.split("/").map(Number);
  const place = fraction(mark.beat * bottom + top, own * bottom);
  return data.parts.flatMap(({ beats }, part) => {
    if (part === mark.part) return [];
    const before = toNumber(floor(mul(place, fraction(beats, 1))));
    const after = sub(fraction(before + 1, beats), place);
    const since = sub(place, fraction(before, beats));
    const early = compare(since, after) <= 0;
    const side = since.n === 0n ? "same" : early ? "after" : "before";
    return [{ ...timeOf(early ? since : after, loop), part, beat: early ? before : (before + 1) % beats, side }];
  });
}

/** This function gives a window inside the loop. A window that is too small or too large gets the nearest size, around its middle. */
export function rhythmWindow(middle: number, span: number): RhythmWindow {
  const size = Math.min(1, Math.max(RHYTHM_LIMITS.span, span));
  const from = Math.min(1 - size, Math.max(0, middle - size / 2));
  return { from, to: from + size };
}

/**
 * This function gives the level of the smallest subdivisions that a picture with a width shows.
 * The full loop shows only the beats. Each zoom to half of the window adds one level, when its marks have space.
 */
export function rhythmLevel(beats: number, { from, to }: RhythmWindow, width: number): number {
  const gap = width / ((to - from) * beats);
  return gap < RHYTHM_SIZES.gap ? 0 : Math.min(Math.round(Math.log2(1 / (to - from))), Math.floor(Math.log2(gap / RHYTHM_SIZES.gap)));
}

/** A mark with its place in the picture. A mark with no `label` has no space for its text. */
export interface RhythmPlace {
  readonly mark: RhythmMark;
  readonly x: number;
  readonly label?: string | undefined;
}

/** The lane of one rhythm in the picture. */
export interface RhythmLane {
  readonly part: number;
  /** The top of the lane. */
  readonly top: number;
  /** The height of the line of the lane. */
  readonly y: number;
  /** The level of the smallest subdivisions that the lane shows. */
  readonly level: number;
  readonly marks: readonly RhythmPlace[];
}

/** The picture of the rhythms in one window. */
export interface RhythmPicture {
  readonly width: number;
  readonly height: number;
  readonly plot: Rect;
  readonly window: RhythmWindow;
  readonly lanes: readonly RhythmLane[];
  /** The times at which two rhythms or more have a beat. */
  readonly shared: readonly { readonly beat: RhythmBeat; readonly x: number }[];
  readonly ticks: readonly ChartTick[];
}

/** This function gives the place of a part of the loop in the plot of a picture. */
export const rhythmX = ({ plot, window: { from, to } }: Pick<RhythmPicture, "plot" | "window">, at: number): number => plot.x + (plot.w * (at - from)) / (to - from);

/** This function gives the picture of the rhythms for a width. The height comes from the count of the rhythms. */
export function rhythmPicture(data: Rhythms, width: number, window: RhythmWindow = RHYTHM_LOOP): RhythmPicture {
  const height = INSET.top + data.parts.length * RHYTHM_SIZES.lane + INSET.bottom;
  const plot = plotOf({ width, height }, INSET);
  const frame = { plot, window };
  const { from, to } = window;
  const lanes = data.parts.map(({ beats }, part): RhythmLane => {
    const level = rhythmLevel(beats, window, plot.w);
    const marks = rhythmMarks(data, part, level, window);
    // The texts of a level show only when the longest text has space between two marks of that level.
    const fits = (one: number): boolean => {
      const longest = Math.max(0, ...marks.filter((mark) => mark.level <= one).map(({ exact }) => exact.length));
      return plot.w / ((to - from) * beats * 2 ** one) >= longest * RHYTHM_SIZES.letter + 8;
    };
    let told = level;
    while (told >= 0 && !fits(told)) told -= 1;
    const top = plot.y + part * RHYTHM_SIZES.lane;
    return { part, top, y: top + RHYTHM_SIZES.line, level, marks: marks.map((mark) => ({ mark, x: rhythmX(frame, mark.at), label: mark.level <= told ? mark.exact : undefined })) };
  });
  const loop = data.loop ?? 1;
  const axis: ChartAxis = tightAxis(from * loop, to * loop, stepCount(plot.w, 90, 8));
  return {
    ...frame,
    width,
    height,
    lanes,
    shared: rhythmBeats(data)
      .filter(({ at, parts }) => parts.length > 1 && at >= from && at <= to)
      .map((beat) => ({ beat, x: rhythmX(frame, beat.at) })),
    ticks: ticksAcross(axis, plot, (value) => (data.loop === undefined ? axisText(axis, value) : `${axisText(axis, value)} s`)),
  };
}

/** The words of the view of the rhythms. */
export interface RhythmWords extends ChartWords {
  readonly beat: string;
  readonly shared: string;
  readonly subdivision: string;
  readonly play: string;
  readonly pause: string;
  readonly closer: string;
  readonly wider: string;
  readonly earlier: string;
  readonly later: string;
  readonly all: string;
  /** The title of the table of the marks. */
  readonly table: string;
  /** The names of the columns of the table. The last column has the other rhythms with a beat at the same time. */
  readonly columns: readonly [rhythm: string, mark: string, place: string, time: string, same: string];
  /** This function gives the count of the beats of a rhythm. */
  readonly beats: (count: number) => string;
  /** This function gives the name of a mark, from the number of its beat, the count of the beats and its place in the beat. */
  readonly mark: (beat: number, beats: number, inside: string) => string;
  /** This function gives the text of a time, from the fraction of the loop and the time in seconds. */
  readonly time: (exact: string, seconds: string | undefined) => string;
  /** This function gives the text of a time in seconds, from its fraction and the nearest number. */
  readonly seconds: (exact: string, near: number) => string;
  /** This function gives the text of the distance to a beat of a different rhythm. */
  readonly gap: (side: RhythmGap["side"], distance: string, beat: number, name: string) => string;
  /** This function gives the text of the times that all the rhythms share, from their count and their fractions. */
  readonly together: (count: number, places: readonly string[]) => string;
  /** This function gives the text of the window. */
  readonly window: (from: string, to: string) => string;
}

/** This function gives a number with the count of digits that a person reads. */
const near = (value: number): string => String(Number(value.toPrecision(4)));

/** The English words of the view of the rhythms. */
export const RHYTHM_WORDS: RhythmWords = {
  ...CHART_WORDS,
  beat: "Beat",
  shared: "Beats at the same time",
  subdivision: "Subdivision",
  play: "Play",
  pause: "Pause",
  closer: "Closer",
  wider: "Wider",
  earlier: "Earlier",
  later: "Later",
  all: "Full loop",
  table: "Each time as a table",
  columns: ["Rhythm", "Mark", "Part of the loop", "Seconds", "Same time as"],
  beats: (count) => (count === 1 ? "1 beat" : `${String(count)} beats`),
  mark: (beat, beats, inside) => (inside === "0" ? `beat ${String(beat)} of ${String(beats)}` : `beat ${String(beat)} and ${inside}`),
  time: (exact, seconds) => (seconds === undefined ? `${exact} of the loop` : `${exact} of the loop, ${seconds}`),
  // A fraction of seconds that a short decimal gives with no rounding has only the decimal.
  seconds: (exact, value) => (toString(fromNumber(Number(near(value)))) === exact ? `${near(value)} s` : `${exact} s (${near(value)} s)`),
  gap: (side, distance, beat, name) => (side === "same" ? `same time as beat ${String(beat)} of ${name}` : `${distance} ${side} beat ${String(beat)} of ${name}`),
  together: (count, places) => (count === 1 ? "All beat together one time, at the start of the loop" : `All beat together ${String(count)} times, at ${places.join(", ")} of the loop`),
  window: (from, to) => (from === "0" && to === "1" ? "The full loop" : `${from} to ${to} of the loop`),
};

/** The texts of one mark: its rhythm, its name in the rhythm, its time, and its distance to each other rhythm. */
export interface RhythmTexts {
  readonly rhythm: string;
  readonly mark: string;
  readonly time: string;
  readonly gaps: readonly string[];
}

/** This function gives the texts of one mark. */
export function rhythmTexts(data: Rhythms, mark: RhythmMark, words: RhythmWords = RHYTHM_WORDS): RhythmTexts {
  const told = ({ exact, seconds, time }: RhythmTime): string => words.time(exact, seconds === undefined || time === undefined ? undefined : words.seconds(seconds, time));
  const { name = "", beats = 0 } = data.parts[mark.part] ?? {};
  return {
    rhythm: name,
    mark: words.mark(mark.beat + 1, beats, mark.inside),
    time: told(mark),
    gaps: rhythmGaps(data, mark).map((gap) => words.gap(gap.side, told(gap), gap.beat + 1, data.parts[gap.part]?.name ?? "")),
  };
}

/** This function gives the rhythms as one text: each rhythm with its beats, and the times that all of them share. */
export function rhythmText(data: Rhythms, words: RhythmWords = RHYTHM_WORDS): string {
  const all = rhythmBeats(data).filter(({ parts }) => parts.length === data.parts.length);
  const each = data.parts.map(({ name, beats }) => words.item(name, words.beats(beats)));
  return [...each, ...(data.parts.length > 1 ? [words.together(all.length, all.map(({ exact }) => exact))] : [])].map((text) => `${text}.`).join(" ");
}

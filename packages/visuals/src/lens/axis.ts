import { quantity, valueIn, type Quantity } from "@mark1russell7/quantity";
import type { Lane } from "./contract.ts";

/** The scale of the axis of a story. `log` shows the whole story, and `linear` shows the time up to the first answer. */
export type LensScale = "log" | "linear";

/** The axis of the time of a story. A place on the axis goes from 0 to 1, and each time is in seconds. */
export interface LensAxis {
  /** This function gives the place of a time. A time after the end has a place above 1. */
  readonly place: (time: number) => number;
  /** This function gives the time at a place. */
  readonly time: (place: number) => number;
  /** The last time of the axis. */
  readonly end: number;
  readonly ticks: readonly number[];
}

/** The fault of a story: its name, and the times at which it starts and ends. */
export interface LensFault {
  readonly label: string;
  /** The start of the fault. With no start, the fault starts with the story. */
  readonly start?: Quantity | undefined;
  /** The end of the fault, or null for a fault that stays. */
  readonly end: Quantity | null;
}

/** The options of the axis of a story. */
export interface LensAxisOptions {
  readonly scale?: LensScale | undefined;
  readonly fault?: LensFault | null | undefined;
  /** The least end of the axis. The default is 1 s. A story of milliseconds gives a smaller time. */
  readonly least?: Quantity | undefined;
}

/** The time constant of the logarithmic axis, as a part of its least end. Below it, the axis is approximately linear. */
const CONSTANT = 0.1;
const LOG_TICKS = [0, 0.000_01, 0.000_1, 0.001, 0.002, 0.005, 0.01, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 21_600, 86_400, 432_000];

/** This function gives the seconds of a time. */
export const secondsOf = (time: Quantity): number => valueIn(time, "s");

function stepOf(span: number): number {
  const raw = span / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((part) => part * power).find((step) => step >= raw) ?? 10 * power;
}

/** This function gives each time of the lanes in seconds: the events, the ends of the bands and the measured medians. The times have an order and no copies. */
export function laneTimes(lanes: readonly Lane[]): readonly number[] {
  const times = lanes.flatMap((lane) => [
    ...lane.marks.map((mark) => secondsOf(mark.t)),
    ...(lane.band === null ? [] : [secondsOf(lane.band.low), secondsOf(lane.band.high)]),
    ...lane.measured.flatMap((each) => (each.at === null ? [] : [secondsOf(each.at)])),
  ]);
  return [...new Set(times.filter(Number.isFinite))].sort((a, b) => a - b);
}

/**
 * This function gives the axis of a story from its lanes.
 *
 * - The scale `log` holds each time of the lanes and of the fault. So the first millisecond and the last hour are in one picture.
 * - The scale `linear` ends a small time after the first answer: a detection or a recovery.
 */
export function lensAxis(lanes: readonly Lane[], { scale = "log", fault, least = quantity(1, "s") }: LensAxisOptions = {}): LensAxis {
  const faultEnd = fault?.end == null ? undefined : secondsOf(fault.end);
  const all = [...laneTimes(lanes), ...[faultEnd ?? 0].filter(Number.isFinite)];
  const floor = Math.max(secondsOf(least), 1e-6);
  const last = Math.max(...all, floor);
  if (scale === "linear") {
    const answers = lanes.flatMap((lane) => (lane.band === null || lane.verdict === "blind" ? [] : [secondsOf(lane.band.high)])).filter(Number.isFinite);
    const end = Math.max(answers.length === 0 ? last : Math.min(...answers), faultEnd !== undefined && Number.isFinite(faultEnd) ? faultEnd : 0, floor) * 1.15;
    const step = stepOf(end);
    return { place: (time) => time / end, time: (place) => place * end, end, ticks: Array.from({ length: Math.floor(end / step) + 1 }, (_, index) => index * step) };
  }
  const constant = CONSTANT * Math.min(floor, 1);
  const end = last * 1.25;
  const span = Math.log10(1 + end / constant);
  return {
    place: (time) => Math.log10(1 + Math.max(time, 0) / constant) / span,
    time: (place) => constant * (10 ** (place * span) - 1),
    end,
    // A tick far below the time constant is at the start of the axis, so the axis does not have it.
    ticks: LOG_TICKS.filter((time) => time <= end && (time === 0 || time >= constant / 10)),
  };
}

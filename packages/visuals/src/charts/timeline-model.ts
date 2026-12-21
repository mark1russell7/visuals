/**
 * The model of the timeline: a low picture of all the data over time, with the window of time that a person chooses on it.
 *
 * The data has the shape `time-series` or the shape `lanes`. The module needs no browser.
 */
import { checkLine, linePicture, lineSet, type LineData, type LineSet } from "./line-model.ts";
import { checkLanes } from "./lanes-model.ts";
import { lanesOfSpans, type SpanRows } from "./lanes-shape.ts";
import type { Rect } from "@mark1russell7/layout-contract";
import { axisPart } from "./axis.ts";
import type { ChartInset, ChartSize, ChartTick } from "./frame.ts";
import { TIME_LIMIT, timeAxis, timeTexts, type TimeAxis } from "./time-axis.ts";
import type { TimeRange } from "./time-window.ts";
import { CHART_WORDS } from "./words.ts";

/** The data of a timeline: values over time, or spans of time. For spans, the timeline draws the count of the spans at each time. */
export type TimelineData = LineData | SpanRows;

/** The words of a timeline. A page in a different language gives its own words. */
export interface TimelineWords {
  /** The name of the slider of the start of the window. */
  readonly start: string;
  /** The name of the slider of the end of the window. */
  readonly end: string;
  /** The text of the button that removes the window. */
  readonly all: string;
  /** This function gives the text of a window or of all the time, from the texts of its two ends. */
  readonly span: (from: string, to: string) => string;
  /** The text of data with no time. */
  readonly empty: string;
  /** This function gives the text of data that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words of a timeline. */
export const TIMELINE_WORDS: TimelineWords = {
  start: "Start of the window",
  end: "End of the window",
  all: "Show all the time",
  span: CHART_WORDS.span,
  empty: CHART_WORDS.empty,
  fault: CHART_WORDS.fault,
};

/** The largest count of the steps of a window. A step is a full unit of the time in UTC, for example 15 minutes or one day. */
export const TIMELINE_STEPS = 96;

/** The space around the plot of a timeline. */
export const TIMELINE_INSET: ChartInset = { top: 6, right: 12, bottom: 24, left: 12 };

const DAY = 86_400_000;

/** The data of a timeline that a view draws. */
export interface TimelineSet {
  /** The lines of the picture. */
  readonly lines: LineSet;
  /** This value is true for spans: the line is the count of the spans, and its axis has the value 0. */
  readonly counts: boolean;
  /** All the time of the timeline, from a full unit of the time to a full unit. Data with no time has no such range. */
  readonly all: TimeRange | undefined;
  /** The times where a window can start or end, in increasing order. */
  readonly stops: readonly number[];
  /** The message of each fault of the data. Data with a fault has no picture. */
  readonly faults: readonly { readonly part: string; readonly message: string }[];
}

/** This function tells if the data of a timeline has spans. */
const hasSpans = (data: TimelineData): data is SpanRows => "spans" in data;

/**
 * This function gives the count of the spans at each time where the count changes, as the points of a line with steps.
 * A span is there from its start, and it is not there at its end.
 */
export function spanCounts(data: SpanRows): LineData {
  const changes = new Map<number, number>();
  for (const { start, end } of data.spans) {
    changes.set(start, (changes.get(start) ?? 0) + 1);
    changes.set(end, (changes.get(end) ?? 0) - 1);
  }
  let count = 0;
  const points = [...changes]
    .sort(([a], [b]) => a - b)
    .flatMap(([time, change]) => {
      const before = { time, value: count };
      count += change;
      return [before, { time, value: count }];
    });
  return { points };
}

/** This function makes the ends of a range full units of the time, so that their texts are short. */
function fullUnits(low: number, high: number): TimeRange {
  // A tick of months or years has no equal distance. The start of a day is a full unit there.
  const unit = Math.min(DAY, timeAxis(low, high, TIMELINE_STEPS).step);
  return { from: Math.max(-TIME_LIMIT, Math.floor(low / unit) * unit), to: Math.min(TIME_LIMIT, Math.ceil(high / unit) * unit) };
}

/** This function gives the faults of the data of a timeline. The lines of a timeline have one color, so their count has no limit. */
function timelineFaults(data: TimelineData): TimelineSet["faults"] {
  const part = hasSpans(data) ? "spans" : "points";
  const rows: unknown = hasSpans(data) ? data.spans : data.points;
  if (!Array.isArray(rows)) return [{ part, message: `${part} is not an array of rows` }];
  if (hasSpans(data)) return checkLanes(lanesOfSpans({ spans: data.spans.map((span) => ({ ...span, series: undefined })) }).lanes);
  return checkLine(data).filter((fault) => fault.part !== "points");
}

/** This function gives the data of a timeline: its lines, all its time, and the stops of a window. It does not throw for data with a fault. */
export function timelineSet(data: TimelineData): TimelineSet {
  const counts = hasSpans(data);
  const faults = timelineFaults(data);
  if (faults.length > 0) return { lines: lineSet({ points: [] }), counts, all: undefined, stops: [], faults };
  const lines = lineSet(counts ? spanCounts(data) : data);
  const low = lines.times[0], high = lines.times[lines.times.length - 1];
  if (low === undefined || high === undefined) return { lines, counts, all: undefined, stops: [], faults };
  const all = fullUnits(low, high);
  return { lines, counts, all, stops: [...new Set([all.from, ...timeAxis(all.from, all.to, TIMELINE_STEPS).ticks, all.to])], faults };
}

/** This function gives the stop that is nearest to a time. */
export function nearestStop(stops: readonly number[], time: number): number {
  let nearest = stops[0] ?? time;
  for (const stop of stops) if (Math.abs(stop - time) < Math.abs(nearest - time)) nearest = stop;
  return nearest;
}

/** The part of a timeline that a person holds: an end of the window, all the window, or a new window. */
export type TimelineGrip = "start" | "end" | "move" | "new";

/**
 * This function gives the window after a person moves a grip from the time `anchor` to the time `time`.
 * `before` is the window at the start of the move, and it is `undefined` for no window. The ends of the new window are stops.
 * A window that holds all the time is no window. A window has at least one step.
 */
export function moveWindow(set: TimelineSet, grip: TimelineGrip, before: TimeRange | undefined, anchor: number, time: number): TimeRange | undefined {
  const { all, stops } = set;
  if (all === undefined || stops.length < 2) return undefined;
  const { from, to } = before ?? all;
  let next: TimeRange;
  if (grip === "move") {
    // The window keeps its length, and it stays in the time of the data.
    const length = Math.min(to - from, all.to - all.from);
    const start = Math.min(all.to - length, Math.max(all.from, nearestStop(stops, from + time - anchor)));
    next = { from: start, to: start + length };
  } else {
    const held = grip === "start" ? to : grip === "end" ? from : nearestStop(stops, anchor);
    const other = nearestStop(stops, time);
    next = { from: Math.min(held, other), to: Math.max(held, other) };
    if (next.from === next.to) {
      // The window keeps one step on the side of the grip.
      const at = stops.indexOf(nearestStop(stops, next.from));
      const back = grip === "start" ? at > 0 : at === stops.length - 1;
      next = back ? { from: stops[at - 1]!, to: next.to } : { from: next.from, to: stops[at + 1]! };
    }
  }
  return next.from <= all.from && next.to >= all.to ? undefined : next;
}

/** The picture of a timeline, in CSS pixels. */
export interface TimelinePicture {
  readonly size: ChartSize;
  readonly plot: Rect;
  readonly x: TimeAxis;
  readonly xTicks: readonly ChartTick[];
  /** The path of the line of each series. */
  readonly lines: readonly string[];
}

/** This function gives the picture of a timeline in a box of `size`. Data with no time has no picture. */
export function timelinePicture(set: TimelineSet, size: ChartSize, format?: (time: number) => string): TimelinePicture | undefined {
  if (set.all === undefined) return undefined;
  const { plot, x, xTicks, lines } = linePicture(set.lines, size, { inset: TIMELINE_INSET, times: { min: set.all.from, max: set.all.to }, zero: set.counts, format: { x: format } });
  return { size, plot, x, xTicks, lines: lines.map((line) => line.path) };
}

/** This function gives the `x` of a time in the picture. A time that is not in the picture is at the end that is nearest to it. */
export const timelineX = (picture: TimelinePicture, time: number): number => picture.plot.x + Math.min(1, Math.max(0, axisPart(picture.x, time))) * picture.plot.w;

/** This function gives the time at an `x` of the picture. */
export function timelineTime(picture: TimelinePicture, x: number): number {
  const { plot } = picture;
  const part = plot.w <= 0 ? 0 : Math.min(1, Math.max(0, (x - plot.x) / plot.w));
  return picture.x.min + part * (picture.x.max - picture.x.min);
}

/** This function gives the part of a timeline at an `x`. `reach` is the largest distance from an end of the window, in CSS pixels. */
export function timelineGrip(picture: TimelinePicture, range: TimeRange | undefined, x: number, reach: number): TimelineGrip {
  const start = timelineX(picture, range?.from ?? picture.x.min), end = timelineX(picture, range?.to ?? picture.x.max);
  const far = [Math.abs(x - start), Math.abs(x - end)] as const;
  if (Math.min(...far) <= reach) return far[0] < far[1] || (far[0] === far[1] && x < start) ? "start" : "end";
  return range !== undefined && x > start && x < end ? "move" : "new";
}

/** This function gives the function of the texts of the times of a timeline: the stops and the ends of the window. */
export const timelineTexts = (set: TimelineSet, range: TimeRange | undefined): ((time: number) => string) => timeTexts([...set.stops, ...(range === undefined ? [] : [range.from, range.to])]);

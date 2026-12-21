/**
 * The window of time that the viewers of a page share, and the rows of a shape in that window.
 *
 * One viewer has the brush: the timeline of `./charts/timeline`. Each other viewer gets only the rows in the window.
 * The module needs no browser.
 */
import { fieldOf, isRecord } from "@mark1russell7/optional/read";
import { instantOf } from "./instant.ts";

/** A range of time, in milliseconds after 1970-01-01, 00:00 UTC. The range has its two ends. */
export interface TimeRange {
  readonly from: number;
  readonly to: number;
}

/** The window of time of a page. Each viewer that has the same window shows the rows of the same time. */
export interface TimeWindow {
  /** This function gives the range of the window. With no window, it gives `undefined`, and each viewer shows all its rows. */
  range(): TimeRange | undefined;
  /**
   * This function sets the window. Two ends in the wrong sequence change their places, and `undefined` removes the window.
   * It throws a `RangeError` for an end that is not a finite number.
   */
  set(range: TimeRange | undefined): void;
  /** This function removes the window, so each viewer shows all its rows. */
  clear(): void;
  /**
   * This function starts `listener` after each change of the window. A call that changes nothing starts no listener.
   * The listener gets the window of the present, also when a listener before it changes the window again.
   * The function that it gives removes the listener.
   */
  listen(listener: (range: TimeRange | undefined) => void): () => void;
}

/** This function tells if two windows are the same. */
export const sameRange = (a: TimeRange | undefined, b: TimeRange | undefined): boolean => a?.from === b?.from && a?.to === b?.to;

/** This function gives a range with its two ends in the correct sequence. */
function ordered(range: TimeRange): TimeRange {
  const { from, to } = range;
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new RangeError(`The window of time has an end that is not a finite number: ${String(from)} to ${String(to)}.`);
  return from <= to ? { from, to } : { from: to, to: from };
}

/** This function makes a window of time and its listeners. It has no framework, and it needs no page. Give one window to each viewer of a page. */
export function createTimeWindow(range?: TimeRange): TimeWindow {
  // The events of the platform tell a listener that throws to the page, and the other listeners still start.
  const events = new EventTarget();
  let now = range === undefined ? undefined : ordered(range);
  const put = (next: TimeRange | undefined): void => {
    if (sameRange(now, next)) return;
    now = next;
    events.dispatchEvent(new Event("change"));
  };
  return {
    range: () => now,
    set(next): void {
      put(next === undefined ? undefined : ordered(next));
    },
    clear(): void {
      put(undefined);
    },
    listen(listener): () => void {
      // Each call has its own function, so one listener can listen two times.
      const start = (): void => {
        listener(now);
      };
      events.addEventListener("change", start);
      return () => {
        events.removeEventListener("change", start);
      };
    },
  };
}

/** The fields that have the time of the rows of a part of the data. */
export interface RowTimes {
  /** The key of the array of the rows in the data, for example `spans`. */
  readonly part: string;
  /** The field with the time of a row, or with the start of its span. */
  readonly start: string;
  /** The field with the end of the span of a row. With no such field, a row is at one time. */
  readonly end?: string | undefined;
}

/** The times of the rows of each shape that has them, by the id of the shape. For a different shape, the page names the fields. */
export const SHAPE_TIMES: Readonly<Record<string, RowTimes>> = {
  "time-series": { part: "points", start: "time" },
  lanes: { part: "spans", start: "start", end: "end" },
};

/** This function gives the fields of the time of a shape, or `undefined` for a shape with no time. */
export const shapeTimes = (shape: string): RowTimes | undefined => (Object.hasOwn(SHAPE_TIMES, shape) ? SHAPE_TIMES[shape] : undefined);

/** This function tells if a row is in a window. A row with no time that the function can read stays: a filter does not hide a fault. */
function rowIn(row: unknown, { start, end }: RowTimes, { from, to }: TimeRange): boolean {
  if (!isRecord(row)) return true;
  const first = instantOf(fieldOf(row, start));
  if (first === undefined) return true;
  const last = end === undefined ? first : instantOf(fieldOf(row, end));
  // A span with no end that the function can read did not end.
  if (last === undefined) return first <= to;
  // A span that only touches an end of the window has no time in it.
  return last > first && to > from ? first < to && last > from : first <= to && last >= from;
}

/**
 * This function gives the data of a shape with only the rows in a window of time. A span stays when a part of it is in the window.
 *
 * The rows are the same objects in the same sequence, and each other part of the data stays. A time is in milliseconds, or it is an ISO 8601 text.
 * With no window, or for data with no such part, the function gives the same data. The two ends of a window can have each sequence.
 * `times` names the fields of the time. A shape of `SHAPE_TIMES` needs no such name.
 */
export function rowsInWindow<Data>(data: Data, range: TimeRange | undefined, times: RowTimes | undefined): Data {
  if (range === undefined || times === undefined || !isRecord(data)) return data;
  const rows = fieldOf(data, times.part);
  if (!Array.isArray(rows)) return data;
  const window = ordered(range);
  return { ...data, [times.part]: (rows as readonly unknown[]).filter((row) => rowIn(row, times, window)) };
}

/** The parts of the bond between a window and one viewer. */
export interface WindowBinding<Data> {
  readonly window: TimeWindow;
  /** The id of the shape of the data, for example `lanes`. It gives the fields of the time. */
  readonly shape?: string | undefined;
  /** The fields of the time, for a shape with no time of its own, for example a table. */
  readonly times?: RowTimes | undefined;
  /** The data with each row. */
  readonly data: Data;
  /**
   * This function shows the rows in the window. It starts at once, and after each change of the window or of the data.
   * A page uses the `update` of a mount or the `setData` of a view in it. For a viewer of totals, the page adds the rows up first.
   */
  readonly show: (data: Data, range: TimeRange | undefined) => void;
}

/** A viewer that follows a window. */
export interface WindowBound<Data> {
  /** This function sets new data, and shows its rows in the window. */
  setData(data: Data): void;
  /** This function stops the bond. The viewer keeps the rows that it has. */
  stop(): void;
}

/** This function binds a viewer to a window of time: the viewer gets only the rows in the window. */
export function bindWindow<Data>(binding: WindowBinding<Data>): WindowBound<Data> {
  const { window, show } = binding;
  const times = binding.times ?? (binding.shape === undefined ? undefined : shapeTimes(binding.shape));
  let data = binding.data;
  const start = (): void => {
    const range = window.range();
    show(rowsInWindow(data, range, times), range);
  };
  start();
  const unlisten = window.listen(start);
  return {
    setData(next): void {
      data = next;
      start();
    },
    stop: unlisten,
  };
}

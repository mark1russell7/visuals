import type { Point, Rect } from "@mark1russell7/layout-contract";
import { axisPart, axisText, fixedAxis, niceAxis, valueText, type ChartAxis } from "./axis.ts";
import { X_TICK_SPACE, stepCount, ticksAcross, type ChartInset, type ChartTick } from "./frame.ts";
import { shapeLinkHref } from "./links.ts";
import { usedLimits, type AxisLimits, type ChartOmission, type UsedLimits } from "./parts.ts";
import { CHART_WORDS, type ChartWords } from "./words.ts";

/** One dot of a dot plot: one counted run, with its value. */
export interface DotsItem {
  readonly value: number;
  /** The index of the row of the dot in `rows`. The default is 0. */
  readonly row?: number | undefined;
  /** The name of the run, for example "Run 7". The readout and the table show it. */
  readonly label?: string | undefined;
  /** The line of the dot in a row with `tracks`, from 0 at the top. */
  readonly track?: number | undefined;
  /** With `true`, the dot is a ring. Use it for a run without the event of the chart, or for a run that does not count. */
  readonly open?: boolean | undefined;
  /** With `true`, the run is out of its band, and the dot is a larger disc with a cross. Thus a person sees it also without its color. */
  readonly out?: boolean | undefined;
  /** The address of the page of the run. The dot is then a link. An address that a page cannot open safely gives no link. */
  readonly href?: string | undefined;
}

/** One row of a dot plot. */
export interface DotsRow {
  /** The name of the row. A chart with one row can have no name. */
  readonly name?: string | undefined;
  /** A short text at the end of the name line, for example the count of the runs with the event. */
  readonly note?: string | undefined;
  /** The median of the row. The chart draws the value that it gets, and it does not calculate it. */
  readonly median?: number | undefined;
  /** A range behind the dots, for example the range that a model predicts. */
  readonly band?: { readonly low: number; readonly high: number } | undefined;
  /** One value with a line, for example the value that a formula gives. */
  readonly mark?: number | undefined;
  /** The count of the lines of the row. With it, each dot goes on its `track`. With no count, the chart moves the dots that touch each other. */
  readonly tracks?: number | undefined;
}

/** The data of a dot plot: rows of runs on one axis of the values. */
export interface Dots {
  /** The rows, from the top. The default is one row with no name. */
  readonly rows?: readonly DotsRow[] | undefined;
  readonly dots: readonly DotsItem[];
}

/** The largest count of the lines of one row. */
export const DOTS_TRACK_LIMIT = 64;

/**
 * These are the codes of the faults of a dot plot:
 *
 * - `number`: a value is not a finite number.
 * - `order`: the low value of a band is above its high value.
 * - `name`: a row of a chart with more than one row has no name, or the name of an earlier row.
 * - `row`: a dot names a row that the chart does not have.
 * - `track`: the count of the lines of a row is wrong, or a dot has no line of its row.
 */
export const DOTS_FAULT_CODES = ["number", "order", "name", "row", "track"] as const;

/** A code of a fault of a dot plot. */
export type DotsFaultCode = (typeof DOTS_FAULT_CODES)[number];

/** One fault of the data of a dot plot. */
export interface DotsFault {
  readonly code: DotsFaultCode;
  /** The part of the data with the fault, for example `dots[3].value`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** The rows of the data when it gives none: one row with no name. */
const ONE_ROW: readonly DotsRow[] = [{}];

/** This function gives the rows of a dot plot. Data with no rows has one row with no name. */
export const dotsRows = (data: Dots): readonly DotsRow[] => data.rows ?? ONE_ROW;

/** This function gives the faults of the data of a dot plot. An empty list tells that the chart can draw the data. */
export function checkDots(data: Dots): readonly DotsFault[] {
  const faults: DotsFault[] = [];
  const fault = (code: DotsFaultCode, part: string, message: string): void => void faults.push({ code, part, message: `${part} ${message}` });
  const finite = (part: string, value: number | undefined): boolean => {
    if (value === undefined || Number.isFinite(value)) return true;
    fault("number", part, `is not a finite number: ${String(value)}`);
    return false;
  };
  const rows = dotsRows(data);
  const names = new Set<string>();
  rows.forEach((row, at) => {
    const part = `rows[${String(at)}]`;
    const name = row.name?.trim() ?? "";
    if (name === "" && rows.length > 1) fault("name", `${part}.name`, "is empty");
    else if (names.has(name)) fault("name", `${part}.name`, `is the name of an earlier row: ${name}`);
    names.add(name);
    finite(`${part}.median`, row.median);
    finite(`${part}.mark`, row.mark);
    if (row.band !== undefined) {
      const { low, high } = row.band;
      const good = [finite(`${part}.band.low`, low), finite(`${part}.band.high`, high)].every(Boolean);
      if (good && low > high) fault("order", `${part}.band`, `has a low value above its high value: ${String(low)} is above ${String(high)}`);
    }
    if (row.tracks !== undefined && !(Number.isInteger(row.tracks) && row.tracks >= 1 && row.tracks <= DOTS_TRACK_LIMIT)) {
      fault("track", `${part}.tracks`, `is not a whole number from 1 to ${String(DOTS_TRACK_LIMIT)}: ${String(row.tracks)}`);
    }
  });
  data.dots.forEach((dot, at) => {
    const part = `dots[${String(at)}]`;
    finite(`${part}.value`, dot.value);
    const row = rows[dot.row ?? 0];
    if (row === undefined) {
      fault("row", `${part}.row`, `is not the index of a row: ${String(dot.row ?? 0)}`);
      return;
    }
    const { track } = dot;
    if (row.tracks !== undefined && !(track !== undefined && Number.isInteger(track) && track >= 0 && track < row.tracks)) {
      fault("track", `${part}.track`, `is not a line of its row, which has ${String(row.tracks)}: ${String(track)}`);
    }
  });
  return faults;
}

/** The options of the axis of a dot plot. */
export interface DotsAxisOptions {
  /** The ends of the axis. A limit makes the axis longer, and it does not cut a value. */
  readonly values?: AxisLimits | undefined;
  /** The lowest value that the quantity can have, for example 0 for a time. The axis does not start below it. */
  readonly floor?: number | undefined;
}

/** This function gives the lowest and the highest value of the data: the dots, the medians, the bands and the marks. */
function endsOf(data: Dots): { readonly low: number; readonly high: number } {
  let low = Infinity;
  let high = -Infinity;
  const take = (value: number | undefined): void => {
    if (value === undefined) return;
    low = Math.min(low, value);
    high = Math.max(high, value);
  };
  for (const dot of data.dots) take(dot.value);
  for (const row of dotsRows(data)) for (const value of [row.median, row.mark, row.band?.low, row.band?.high]) take(value);
  return { low, high };
}

/** This function gives the limits that the axis of a dot plot uses, and the ends of the data. */
function limitsOf(data: Dots, options: DotsAxisOptions): UsedLimits & { readonly low: number; readonly high: number } {
  const ends = endsOf(data);
  return { ...ends, ...usedLimits(options.values, ends.low, ends.high, "values", options.floor) };
}

/** This function gives the axis of a dot plot. The axis aims at `count` steps between its ticks. */
export function dotsAxis(data: Dots, count = 5, options: DotsAxisOptions = {}): ChartAxis {
  const { low, high, min, max } = limitsOf(data, options);
  return fixedAxis(niceAxis(Math.min(low, min ?? low), Math.max(high, max ?? high), count, { floor: options.floor }), min, max);
}

/** This function gives the address of the link of a dot, or `undefined` for a dot with no link. An address that a page cannot open safely gives no link. */
export const dotHref = (dot: Pick<DotsItem, "href">): string | undefined => shapeLinkHref(dot.href);

/**
 * This function gives the omissions of a dot plot: each limit that the axis does not use, and each address that is not a link.
 * Data with a fault gives none, because it has no picture.
 */
export function dotsOmissions(data: Dots, options: DotsAxisOptions = {}): readonly ChartOmission[] {
  if (checkDots(data).length > 0) return [];
  // The message does not have the address, because an address can have a secret.
  const links = data.dots.flatMap((dot, at) => (dot.href === undefined || dotHref(dot) !== undefined ? [] : [{ part: `dots[${String(at)}].href`, message: `dots[${String(at)}].href is not an address that a page can open safely` }]));
  return [...limitsOf(data, options).omissions, ...links];
}

/** The text of a value of a dot plot, for example with its unit. */
export type DotsFormat = (value: number) => string;

/** This function gives the texts of the values of a dot plot when the page gives none. A text has the decimals that its value needs, and at most two more than a tick. */
export function dotsFormat(data: Dots, options: DotsAxisOptions = {}): DotsFormat {
  const axis = dotsAxis(data, undefined, options);
  return (value) => valueText(axis, value);
}

/** The words of a dot plot. A page gives the words of its own runs, for example "Run with a failover". */
export interface DotsWords extends ChartWords {
  /** The name of a full dot in the legend and in the table. */
  readonly dot: string;
  /** The name of a ring in the legend and in the table. */
  readonly open: string;
  /** The name of a run out of its band in the legend and in the table. */
  readonly out: string;
  /** The word after the text of a dot that is a link, for a screen reader. It is also the text of a link of a run with no name. */
  readonly link: string;
  readonly median: string;
  readonly band: string;
  readonly mark: string;
  /** The name of the count of the runs of a row. */
  readonly runs: string;
  /** The name of the range of the values of a row. */
  readonly range: string;
  /** The heads of the columns of the table. */
  readonly row: string;
  readonly value: string;
  readonly label: string;
  readonly kind: string;
}

/** The English words of a dot plot. */
export const DOTS_WORDS: DotsWords = {
  ...CHART_WORDS,
  dot: "Run",
  open: "Open run",
  out: "Out of the band",
  link: "Link",
  median: "Median",
  band: "Band",
  mark: "Mark",
  runs: "Runs",
  range: "Range",
  row: "Row",
  value: "Value",
  label: "Name",
  kind: "Kind",
};

/**
 * This function gives the indexes of the dots in the order in which a person goes through them: by row, and then by value.
 * Two equal values keep the order of the data.
 */
export function dotsOrder(data: Dots): readonly number[] {
  const { dots } = data;
  return dots.map((_dot, index) => index).sort((a, b) => (dots[a]!.row ?? 0) - (dots[b]!.row ?? 0) || dots[a]!.value - dots[b]!.value || a - b);
}

/** The texts of one dot, for a readout, a table and a screen reader. */
export interface DotsItemTexts {
  /** The name of the row of the dot. A row with no name has no text. */
  readonly row: string | undefined;
  readonly value: string;
  readonly label: string | undefined;
  /** The name of the kind of the dot: a full dot, a ring or a run out of its band. An open run out of its band has the two names. */
  readonly kind: string;
}

/** This function gives the texts of each dot, in the order of the data. */
export function dotsItems(data: Dots, format: DotsFormat = dotsFormat(data), words: DotsWords = DOTS_WORDS): readonly DotsItemTexts[] {
  const rows = dotsRows(data);
  const kindOf = ({ open, out }: DotsItem): string => (out !== true ? (open === true ? words.open : words.dot) : open === true ? `${words.open}, ${words.out}` : words.out);
  return data.dots.map((dot) => ({ row: rows[dot.row ?? 0]?.name, value: format(dot.value), label: dot.label, kind: kindOf(dot) }));
}

/** This function gives one dot as one text, for a person who does not see the chart. */
export function dotsItemText(item: DotsItemTexts): string {
  return `${[item.row, item.value, item.label, item.kind].filter((part) => part !== undefined && part !== "").join(". ")}.`;
}

/** This function gives a dot plot as one text, for a person who does not see it. The text has the count, the range and the parameters of each row. */
export function dotsText(data: Dots, format: DotsFormat = dotsFormat(data), words: DotsWords = DOTS_WORDS): string {
  const values: number[][] = dotsRows(data).map(() => []);
  const open = values.map(() => 0);
  const out = values.map(() => 0);
  for (const dot of data.dots) {
    const row = dot.row ?? 0;
    values[row]?.push(dot.value);
    if (dot.open === true) open[row] = (open[row] ?? 0) + 1;
    if (dot.out === true) out[row] = (out[row] ?? 0) + 1;
  }
  const texts = dotsRows(data).map((row, at) => {
    const own = [...(values[at] ?? [])].sort((a, b) => a - b);
    const parts = [row.name, row.note, words.item(words.runs, String(own.length))];
    if (own.length > 0) parts.push(words.item(words.range, words.span(format(own[0]!), format(own[own.length - 1]!))));
    if (open[at]! > 0) parts.push(words.item(words.open, String(open[at])));
    if (out[at]! > 0) parts.push(words.item(words.out, String(out[at])));
    if (row.median !== undefined) parts.push(words.item(words.median, format(row.median)));
    if (row.band !== undefined) parts.push(words.item(words.band, words.span(format(row.band.low), format(row.band.high))));
    if (row.mark !== undefined) parts.push(words.item(words.mark, format(row.mark)));
    return `${parts.filter((part) => part !== undefined && part !== "").join(". ")}.`;
  });
  return data.dots.length === 0 ? `${words.empty}.` : texts.join(" ");
}

/** The table of a dot plot: the heads of its columns, and one row of texts for each dot. */
export interface DotsTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** This function gives a dot plot as a table, in the order of `dotsOrder`. A column that has no text goes. */
export function dotsTable(data: Dots, format: DotsFormat = dotsFormat(data), words: DotsWords = DOTS_WORDS): DotsTable {
  const items = dotsItems(data, format, words);
  const columns = (["row", "label", "value", "kind"] as const).filter((column) => column === "value" || column === "kind" || items.some((item) => (item[column] ?? "") !== ""));
  return { head: columns.map((column) => words[column]), rows: dotsOrder(data).map((index) => columns.map((column) => items[index]![column] ?? "")) };
}

/** The sizes of the picture of a dot plot, in CSS pixels. */
export const DOTS_SIZES: {
  /** The radius of a dot. */
  readonly dot: number;
  /** The radius of a run out of its band. Its cross needs the space. */
  readonly out: number;
  /** The height of the line above a row, with its name and its note. */
  readonly head: number;
  /** The height of a row with no tracks. */
  readonly row: number;
  /** The space below a row. */
  readonly after: number;
  /** The distance between two lanes of a row with no tracks. */
  readonly lane: number;
  /** The distance between two tracks. */
  readonly track: number;
  /** The largest distance from a pointer to the dot that it chooses. */
  readonly reach: number;
} = { dot: 4, out: 6, head: 18, row: 26, after: 8, lane: 7, track: 10, reach: 16 };

/** The space around the rows. The texts of the axis are at the bottom. */
export const DOTS_INSET: ChartInset = { top: 0, right: 12, bottom: 24, left: 12 };

/** The places of the lanes of a row with no tracks, from its middle: the first dot goes to the middle lane. */
const LANES = [0, -1, 1] as const;

/** The smallest distance between two dots of one lane, in CSS pixels. */
const LANE_GAP = 2 * DOTS_SIZES.dot + 2;

/**
 * This function gives the lane of each dot of one row, from the places of the dots on the axis. Each lane is -1, 0 or 1.
 * A dot takes the first lane where it does not touch the dot before it. When each lane has a dot there, it takes the lane with the most space.
 */
export function dotsLanes(xs: readonly number[]): readonly number[] {
  const last = LANES.map(() => -Infinity);
  const lanes = new Array<number>(xs.length).fill(0);
  const order = xs.map((_x, index) => index).sort((a, b) => xs[a]! - xs[b]! || a - b);
  for (const index of order) {
    const x = xs[index]!;
    const free = last.findIndex((at) => x - at >= LANE_GAP);
    const lane = free >= 0 ? free : last.indexOf(Math.min(...last));
    lanes[index] = LANES[lane]!;
    last[lane] = x;
  }
  return lanes;
}

/** One row of the picture of a dot plot. Each place is in CSS pixels. */
export interface DotsRowPicture {
  /** The box of the dots of the row. The name of the row is above it. */
  readonly box: Rect;
  readonly median: number | undefined;
  readonly band: { readonly from: number; readonly to: number } | undefined;
  readonly mark: number | undefined;
}

/** The picture of a dot plot for a width. Each place is in CSS pixels. */
export interface DotsPicture {
  readonly width: number;
  /** The height comes from the rows. */
  readonly height: number;
  /** The box of the rows. The axis is at its lower side. */
  readonly plot: Rect;
  readonly axis: ChartAxis;
  readonly ticks: readonly ChartTick[];
  readonly rows: readonly DotsRowPicture[];
  /** The center of each dot, in the order of the data. */
  readonly dots: readonly Point[];
}

/** This function gives the picture of a dot plot for a width. Use it only for data with no fault. */
export function dotsPicture(data: Dots, width: number, options: DotsAxisOptions & { readonly format?: DotsFormat | undefined } = {}): DotsPicture {
  const { head, row: rowHeight, after, lane, track } = DOTS_SIZES;
  const rows = dotsRows(data);
  const w = Math.max(0, width - DOTS_INSET.left - DOTS_INSET.right);
  const axis = dotsAxis(data, stepCount(w, X_TICK_SPACE, 8), options);
  const x = (value: number): number => DOTS_INSET.left + axisPart(axis, value) * w;
  let next = DOTS_INSET.top;
  const pictures = rows.map((row): DotsRowPicture => {
    const named = (row.name ?? "") !== "" || (row.note ?? "") !== "";
    const top = next + (named ? head : 0);
    const h = row.tracks === undefined ? rowHeight : Math.max(rowHeight, row.tracks * track);
    next = top + h + after;
    return {
      box: { x: DOTS_INSET.left, y: top, w, h },
      median: row.median === undefined ? undefined : x(row.median),
      band: row.band === undefined ? undefined : { from: x(row.band.low), to: x(row.band.high) },
      mark: row.mark === undefined ? undefined : x(row.mark),
    };
  });
  const members: number[][] = rows.map(() => []);
  data.dots.forEach((dot, index) => members[dot.row ?? 0]!.push(index));
  const dots = new Array<Point>(data.dots.length);
  members.forEach((indexes, at) => {
    const { box } = pictures[at]!;
    const middle = box.y + box.h / 2;
    const tracks = rows[at]!.tracks;
    const xs = indexes.map((index) => x(data.dots[index]!.value));
    const lanes = tracks === undefined ? dotsLanes(xs) : [];
    indexes.forEach((index, place) => {
      const y = tracks === undefined ? middle + lanes[place]! * lane : middle + (data.dots[index]!.track! - (tracks - 1) / 2) * track;
      dots[index] = { x: xs[place]!, y };
    });
  });
  const plot = { x: DOTS_INSET.left, y: DOTS_INSET.top, w, h: next - DOTS_INSET.top };
  return { width, height: next + DOTS_INSET.bottom, plot, axis, ticks: ticksAcross(axis, plot, options.format ?? ((value) => axisText(axis, value))), rows: pictures, dots };
}

/** This function gives the index of the dot that is nearest to a point of the picture, or `undefined` when no dot is near. */
export function dotAt(picture: DotsPicture, point: Point): number | undefined {
  let nearest: number | undefined;
  let distance = DOTS_SIZES.reach;
  picture.dots.forEach((dot, index) => {
    const d = Math.hypot(dot.x - point.x, dot.y - point.y);
    // The strict comparison keeps the first of two equal distances, and `reach` itself is near.
    if (d < distance || (nearest === undefined && d === distance)) {
      distance = d;
      nearest = index;
    }
  });
  return nearest;
}

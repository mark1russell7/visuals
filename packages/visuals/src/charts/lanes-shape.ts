/**
 * The map from the shape `lanes` of `@mark1russell7/splay/shapes` to the model of the lanes chart.
 *
 * The shape has one part, `spans`. Each row is a span of time in a lane, with an optional text. The map needs no browser.
 */
import type { LaneBar, Lanes } from "./lanes-model.ts";

/** One row of the part `spans` of the shape `lanes`, after its check. */
export interface SpanRow {
  /** The lane of the span. */
  readonly lane: string;
  /** The start of the span, in milliseconds after 1970-01-01, 00:00 UTC. */
  readonly start: number;
  /** The end of the span, in milliseconds. It is not before the start. */
  readonly end: number;
  /** The text of the span. */
  readonly label?: string | null | undefined;
}

/** The data of the shape `lanes`, after its check. */
export interface SpanRows {
  readonly spans: readonly SpanRow[];
}

/** The times of a chart of spans that do not come from its rows, in milliseconds. */
export interface SpanLanesOptions {
  /** The time of the present. The picture has a line there. */
  readonly now?: number | undefined;
  /** The first time that the picture shows. The default is the first start of the spans. */
  readonly from?: number | undefined;
  /** The last time that the picture shows. The default is the last end of the spans. */
  readonly to?: number | undefined;
}

/** The lanes of a list of spans, with the row of each bar. */
export interface SpanLanes {
  readonly lanes: Lanes;
  /** The index of the row of each bar, by the index of the bar in `lanesBars`. */
  readonly rows: readonly number[];
}

/** This function gives a value that is a finite number. Each other value gives `NaN`, so `checkLanes` tells the fault. */
const timeOf = (value: unknown): number => (Number.isFinite(value) ? (value as number) : Number.NaN);

/**
 * This function gives the lanes of the data of the shape `lanes`. Each row has one bar, in the lane that the row names.
 * The lanes are in the sequence of their first rows, and the bars of a lane are in the sequence of the rows.
 * A bar has the text of its row as its name, or "Span" and the number of its row. Its size is 1, so spans of one time are one above the other.
 *
 * The function does not throw for a row with a fault. It gives a bar for that row, and `checkLanes` tells the fault.
 * Give it data with an array `spans`.
 */
export function lanesOfSpans(data: SpanRows, options: SpanLanesOptions = {}): SpanLanes {
  const lanes = new Map<string, { readonly bars: LaneBar[]; readonly rows: number[] }>();
  Array.from(data.spans, (span: SpanRow | null | undefined, row) => {
    const name = typeof span?.lane === "string" ? span.lane : "";
    const label = span?.label;
    let lane = lanes.get(name);
    if (lane === undefined) {
      lane = { bars: [], rows: [] };
      lanes.set(name, lane);
    }
    lane.bars.push({ name: typeof label === "string" && label.trim() !== "" ? label : `Span ${String(row + 1)}`, start: timeOf(span?.start), end: timeOf(span?.end) });
    lane.rows.push(row);
  });
  return {
    lanes: { lanes: [...lanes].map(([name, { bars }]) => ({ name, bars })), utc: true, whole: true, now: options.now, from: options.from, to: options.to },
    rows: [...lanes.values()].flatMap((lane) => lane.rows),
  };
}

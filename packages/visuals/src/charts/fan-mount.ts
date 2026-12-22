import { fieldOf, numberOf, readTime, textOf } from "@mark1russell7/optional/read";
import { chartElements } from "./dom.ts";
import { fanTable, type Fan, type FanFormat, type FanLine, type FanStep } from "./fan-model.ts";
import { createFan, type FanLook } from "./fan-view.ts";
import { CHART_FAULT_MESSAGE, NO_CHART_LOGGER, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import { timeTexts, timeTicks } from "./time-axis.ts";

/**
 * The rows of the fan: data of the shape `time-series`.
 * A series with the name `p10`, `p50` or `p90` is the quantile of that level. Rows with no series are the quantile `p50`.
 * Each other series is a line on top of the fan, for example the path that the real system took.
 */
export interface FanRows {
  readonly points: readonly { readonly time: number | string; readonly value: number; readonly series?: string | undefined }[];
}

/** The props of the fan in a page document. Each prop is optional, and `FAN_RECORD` has their JSON Schema. */
export interface FanProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** With `true`, the axis of the values has the value 0. */
  readonly zero?: boolean | undefined;
  /** The lowest value that the quantity can have. The axis does not start below it. */
  readonly floor?: number | undefined;
  /** With `true`, each tick of the values is a whole number. */
  readonly whole?: boolean | undefined;
}

/** The payload of the event `pick` of a fan: the time of the chosen step in milliseconds, or `null` when a person leaves the chart. */
export interface FanPicked {
  readonly time: number | null;
}

/** The input of `mountFan`. */
export type FanMountInput = ChartMountInput<FanProps, FanRows, (event: "pick", payload: FanPicked) => void>;

/** A fan that a host of components put in its page. */
export type FanMount = ChartMount<FanRows, FanProps>;

/** The name of a series that is a quantile, from `p0` to `p100`. */
const QUANTILE = /^p(\d{1,3}(?:\.\d+)?)$/;

/** The units of the axis of the steps, from the largest unit, with the span from which the axis has the unit. */
const UNITS = [
  { unit: "day", length: 86_400_000, from: 2 * 86_400_000 },
  { unit: "hour", length: 3_600_000, from: 2 * 3_600_000 },
  { unit: "minute", length: 60_000, from: 2 * 60_000 },
  { unit: "second", length: 1000, from: 0 },
] as const;

/** The fan of a set of rows, with the time of each step and the texts of the times. */
interface FanOfRows {
  readonly fan: Fan;
  readonly times: readonly number[];
  readonly format: FanFormat;
  /** The function that gives the text of a step for the table. It has the date and the time. */
  readonly full: FanFormat;
  readonly faults: readonly ChartOmission[];
}

/**
 * This function reads the fan from the rows. The place of a step is its time after the first time, in the unit of the axis.
 * Thus the ticks of the axis are whole minutes, hours or days.
 */
function fanOf(rows: unknown): FanOfRows {
  const { list, faults } = partRows(rows, "points");
  const wrong: ChartOmission[] = [...faults];
  const levels = new Map<number, Map<number, number>>();
  const lines = new Map<string, Map<number, number>>();
  list.forEach((row, index) => {
    const time = numberOf(row, "time") ?? readTime(fieldOf(row, "time"));
    if (time === undefined) {
      wrong.push({ part: `points[${String(index)}].time`, message: `points[${String(index)}] has no time` });
      return;
    }
    const series = textOf(row, "series") ?? "p50";
    const level = Number(QUANTILE.exec(series)?.[1] ?? Number.NaN) / 100;
    const group = <K>(map: Map<K, Map<number, number>>, key: K): Map<number, number> => map.get(key) ?? map.set(key, new Map()).get(key)!;
    const points = level <= 1 ? group(levels, level) : group(lines, series);
    if (points.has(time)) wrong.push({ part: `points[${String(index)}]`, message: `the series ${series} has two values at one time` });
    points.set(time, numberOf(row, "value") ?? Number.NaN);
  });

  const order = [...levels.keys()].sort((a, b) => a - b);
  const all = [...levels.values(), ...lines.values()].flatMap((points) => [...points.keys()]);
  const times = [...new Set([...levels.values()].flatMap((points) => [...points.keys()]))].sort((a, b) => a - b);
  const start = times[0] ?? 0;
  const span = all.length === 0 ? 0 : Math.max(...all) - Math.min(...all);
  const { unit, length } = UNITS.find((item) => span >= item.from) ?? UNITS[3];
  const x = (time: number): number => (time - start) / length;
  const steps: FanStep[] = times.map((time) => ({ x: x(time), values: order.flatMap((level) => levels.get(level)?.get(time) ?? []) }));
  const paths: FanLine[] = [...lines].map(([name, points]) => ({ name, points: [...points].sort(([a], [b]) => a - b).map(([time, y]) => ({ x: x(time), y })) }));
  const at = (place: number): number => Math.round(start + place * length);
  const short = timeTicks(unit);
  const long = timeTexts(times);
  return {
    fan: { levels: times.length === 0 ? [] : order, steps, ...(paths.length > 0 ? { lines: paths } : {}) },
    times,
    format: { x: (place) => short(at(place)) },
    full: { x: (place) => long(at(place)) },
    faults: wrong,
  };
}

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: FanProps | null | undefined, format: FanFormat): FanLook & { readonly label: string } => ({
  label: props?.label ?? "The range of the possible values",
  zero: props?.zero,
  floor: props?.floor,
  whole: props?.whole,
  format,
});

/**
 * This function puts a fan in an element for a host of components. `FAN_RECORD` names this function as the live component.
 * The chart has a table of its values for a person who does not see it. The colors follow the property `color-scheme` of the page.
 */
export function mountFan(element: HTMLElement, input: FanMountInput): FanMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("fan", logger, CHART_FAULT_MESSAGE);
  let data = fanOf(input.rows);
  let look = lookOf(input.props, data.format);
  const view = createFan(element, {
    ...look,
    fan: data.fan,
    telemetry,
    // The mount logs the faults of the rows and of the chart together.
    logger: NO_CHART_LOGGER,
    onStep: (index) => emit?.("pick", { time: index === undefined ? null : (data.times[index] ?? null) }),
  });
  themed(view.element, theme);
  const { make } = chartElements(element.ownerDocument);
  // A table is not smaller than its cells, so a box hides it from the eye.
  const hidden = make("div", "visuals-fan-table");
  const table = make("table", "visuals-fan-table-grid");
  hidden.append(table);
  view.element.append(hidden);

  /** This function writes the table of the fan, and it logs the faults of the rows. */
  function tell(): void {
    const faults = view.faults();
    const told = faults.length > 0 || data.fan.steps.length === 0 ? undefined : fanTable(data.fan, data.full);
    const row = (cell: "th" | "td", texts: readonly string[]): HTMLTableRowElement => {
      const line = make("tr", "visuals-fan-table-row");
      for (const text of texts) {
        const box = make(cell, "visuals-fan-table-cell");
        box.textContent = text;
        line.append(box);
      }
      return line;
    };
    const caption = make("caption", "visuals-fan-table-title");
    caption.textContent = look.label;
    table.replaceChildren(...(told === undefined ? [] : [caption, row("th", told.head), ...told.rows.map((texts) => row("td", texts))]));
    void log(look.label, [...data.faults, ...faults]);
  }

  tell();
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      data = fanOf(rows);
      look = lookOf(props, data.format);
      view.setFan(data.fan, look);
      tell();
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

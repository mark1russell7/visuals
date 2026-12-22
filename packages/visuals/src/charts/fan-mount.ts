import { fieldOf, numberOf, readTime, textOf } from "@mark1russell7/optional/read";
import { chartElements } from "./dom.ts";
import { fanTable, type Fan, type FanLine, type FanStep } from "./fan-model.ts";
import { createFan, type FanLook } from "./fan-view.ts";
import { CHART_FAULT_MESSAGE, NO_CHART_LOGGER, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";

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

/** The fan of a set of rows, with the time of each step. */
interface FanOfRows {
  readonly fan: Fan;
  readonly times: readonly number[];
  readonly faults: readonly ChartOmission[];
}

/** This function reads the fan from the rows. The place of a step is its time, so the ticks are at full units of the time in UTC. */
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
  const times = [...new Set([...levels.values()].flatMap((points) => [...points.keys()]))].sort((a, b) => a - b);
  const steps: FanStep[] = times.map((time) => ({ x: time, values: order.flatMap((level) => levels.get(level)?.get(time) ?? []) }));
  const paths: FanLine[] = [...lines].map(([name, points]) => ({ name, points: [...points].sort(([a], [b]) => a - b).map(([x, y]) => ({ x, y })) }));
  return {
    fan: { levels: times.length === 0 ? [] : order, steps, ...(paths.length > 0 ? { lines: paths } : {}), utc: true },
    times,
    faults: wrong,
  };
}

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: FanProps | null | undefined): FanLook & { readonly label: string } => ({
  label: props?.label ?? "The range of the possible values",
  zero: props?.zero,
  floor: props?.floor,
  whole: props?.whole,
});

/**
 * This function puts a fan in an element for a host of components. `FAN_RECORD` names this function as the live component.
 * The chart has a table of its values for a person who does not see it. The colors follow the property `color-scheme` of the page.
 */
export function mountFan(element: HTMLElement, input: FanMountInput): FanMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("fan", logger, CHART_FAULT_MESSAGE);
  let data = fanOf(input.rows);
  let look = lookOf(input.props);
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
    const told = faults.length > 0 || data.fan.steps.length === 0 ? undefined : fanTable(data.fan);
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
      look = lookOf(props);
      view.setFan(data.fan, look);
      tell();
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

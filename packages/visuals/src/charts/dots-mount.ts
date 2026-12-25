import { fieldOf, numberOf, textOf } from "@mark1russell7/optional/read";
import { dotsFormat, type Dots, type DotsItem, type DotsRow, type DotsWords } from "./dots-model.ts";
import { createDots, type DotsLook } from "./dots-view.ts";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import type { ChartSelection } from "./selection.ts";

/** One run as a row of the shape `distribution`: its value, and optionally the name of its row in the picture. */
export interface DotsRunRow {
  readonly value: number;
  /** The name of the row of the picture that has the run. */
  readonly row?: string | undefined;
  /** The name of the run. */
  readonly label?: string | undefined;
  /** The line of the run in a row with `tracks`, from 0. */
  readonly track?: number | undefined;
  /** With `true`, the run is a ring. */
  readonly open?: boolean | undefined;
  /** With `true`, the run is out of its band, and its dot has a cross. */
  readonly out?: boolean | undefined;
  /** The address of the page of the run. The dot is then a link. */
  readonly href?: string | undefined;
}

/** The rows of the dot plot: data of the shape `distribution`. Each value is one run. */
export interface DotsRunRows {
  readonly values: readonly DotsRunRow[];
}

/** The parameters of one row of the picture, as a prop. */
export interface DotsRowProps {
  /** The name of the row. A run names it in its field `row`. */
  readonly name: string;
  readonly note?: string | undefined;
  readonly median?: number | undefined;
  /** The low end of the band. A band needs the two ends. */
  readonly low?: number | undefined;
  /** The high end of the band. */
  readonly high?: number | undefined;
  readonly mark?: number | undefined;
  readonly tracks?: number | undefined;
}

/** The props of the dot plot in a page document. Each prop is optional, and `DOTS_RECORD` has their JSON Schema. */
export interface DotsProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The unit of the values, for example "s". */
  readonly unit?: string | undefined;
  /** The start of the axis. A start above the lowest value is not used. */
  readonly min?: number | undefined;
  /** The end of the axis. An end below the highest value is not used. */
  readonly max?: number | undefined;
  /** The rows with a parameter, in the order of the picture. A row that only a run names comes after them. */
  readonly rows?: readonly DotsRowProps[] | undefined;
  /** The names of the parts in the legend. */
  readonly words?: Partial<Pick<DotsWords, "dot" | "open" | "out" | "median" | "band" | "mark">> | undefined;
}

/** The payload of the event `pick` of a dot plot: the place, the row and the value of the chosen run. Each is `null` when a person leaves the chart. */
export interface DotsPicked {
  readonly index: number | null;
  readonly row: string | null;
  readonly value: number | null;
}

/** The input of `mountDots`. */
export interface DotsMountInput extends ChartMountInput<DotsProps, DotsRunRows, (event: "pick", payload: DotsPicked) => void> {
  /** The selection that the chart shares with other viewers of the page. */
  readonly selection?: ChartSelection<DotsRunRow> | undefined;
}

/** A dot plot that a host of components put in its page. */
export type DotsMount = ChartMount<DotsRunRows, DotsProps>;

/** This function reads one row of the props. A band with one end is a fault of the row, so the other end is not a number. */
function rowOf(row: unknown): DotsRow {
  const low = numberOf(row, "low");
  const high = numberOf(row, "high");
  return {
    name: textOf(row, "name") ?? "",
    note: textOf(row, "note"),
    median: numberOf(row, "median"),
    mark: numberOf(row, "mark"),
    tracks: numberOf(row, "tracks"),
    ...(low === undefined && high === undefined ? {} : { band: { low: low ?? Number.NaN, high: high ?? Number.NaN } }),
  };
}

/** This function reads the dot plot from the rows and the props. A value that is not a number stays a fault of the chart, so the view tells it. */
function dotsOf(rows: unknown, props: DotsProps | null | undefined): { readonly data: Dots; readonly faults: readonly ChartOmission[] } {
  const { list, faults } = partRows(rows, "values");
  const given: DotsRow[] = (props?.rows ?? []).map(rowOf);
  const names = new Map(given.map((row, at) => [row.name, at]));
  const dots = list.map((run): DotsItem => {
    const name = textOf(run, "row") ?? "";
    let row = names.get(name);
    if (row === undefined) {
      row = given.length;
      names.set(name, row);
      given.push({ name });
    }
    return { value: numberOf(run, "value") ?? Number.NaN, row, label: textOf(run, "label"), track: numberOf(run, "track"), open: fieldOf(run, "open") === true, out: fieldOf(run, "out") === true, href: textOf(run, "href") };
  });
  return { data: { rows: given, dots }, faults };
}

/** This function gives the look of the chart from its props. Each part has a value, so a prop that the new props do not have gets its default again. */
function lookOf(props: DotsProps | null | undefined, data: Dots): DotsLook & { readonly label: string } {
  const values = { min: props?.min, max: props?.max };
  const unit = props?.unit;
  const plain = dotsFormat(data, { values });
  return { label: props?.label ?? "The value of each run", values, format: unit === undefined ? undefined : (value) => `${plain(value)} ${unit}`, words: props?.words ?? {} };
}

/**
 * This function puts a dot plot in an element for a host of components. `DOTS_RECORD` names this function as the live component.
 * The chart has a text of the runs for a screen reader. The colors follow the property `color-scheme` of the page.
 */
export function mountDots(element: HTMLElement, input: DotsMountInput): DotsMount {
  const { emit, theme, telemetry, logger, selection } = input;
  let runs = input.rows?.values;
  const log = omissionLog("dots", logger, CHART_FAULT_MESSAGE);
  const first = dotsOf(input.rows, input.props);
  const look = lookOf(input.props, first.data);
  const view = createDots(element, {
    ...look,
    data: first.data,
    telemetry,
    logger,
    // A dot has the index of its row, so the page gives the keys of its own row.
    selection: selection && {
      ...selection,
      keys: (_, index) => {
        const run = runs?.[index];
        return run === undefined ? [] : selection.keys(run, index);
      },
    },
    onDot: (index) => {
      const { dots, rows } = view.data();
      const dot = index === undefined ? undefined : dots[index];
      emit?.("pick", dot === undefined ? { index: null, row: null, value: null } : { index: index ?? null, row: rows?.[dot.row ?? 0]?.name || null, value: dot.value });
    },
  });
  themed(view.element, theme);
  void log(look.label, first.faults);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      runs = rows?.values;
      const next = dotsOf(rows, props);
      const nextLook = lookOf(props, next.data);
      view.setData(next.data, nextLook);
      void log(nextLook.label, next.faults);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

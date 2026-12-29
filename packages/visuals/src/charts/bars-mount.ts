import type { BarItem, BarsData, BarsDirection } from "./bars-model.ts";
import { createBars, type BarsLook, type BarsPick } from "./bars-view.ts";
import type { ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import type { AxisLimits, AxisTitles, ChartReference } from "./parts.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** The props of the bar chart in a page document. Each prop is optional, and `BARS_RECORD` has their JSON Schema. */
export interface BarsProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** With `true`, the bars of one category are one on top of the other. */
  readonly stacked?: boolean | undefined;
  /** The largest count of categories. The other names are in one last category. */
  readonly limit?: number | undefined;
  /** The sequence of the categories: the sequence of the data, or the largest value first. */
  readonly sort?: "data" | "value" | undefined;
  /** The direction of the bars. With `auto`, the bars are flat on a narrow chart, and where a name does not fit. */
  readonly direction?: BarsDirection | "auto" | undefined;
  /** With `true`, each tick of the values is a whole number. */
  readonly whole?: boolean | undefined;
  /** The reference lines across the bars, for example a target and a limit. */
  readonly references?: readonly ChartReference[] | undefined;
  /** The name of the marked bar. The other bars have less color. */
  readonly marked?: string | undefined;
  /** A note for each name. The readout, the table and the text for a screen reader show it. */
  readonly notes?: Readonly<Record<string, string>> | undefined;
  /** The start and the end of the axis of the values. A limit does not cut a bar. */
  readonly values?: AxisLimits | undefined;
  /** The titles of the axes, with their units. The title `x` is for the names, and the title `y` is for the values. */
  readonly titles?: AxisTitles | undefined;
}

/** The payload of the event `pick` of a bar chart: the names and the series of the chosen bar. The names are `null` when a person leaves the chart. */
export interface BarsPicked {
  readonly names: readonly string[] | null;
  /** The name of the series, or `null` when the data has no name of a series. */
  readonly series: string | null;
}

/** The payload of the event `select` of a bar chart: the names and the series of the selected bar. A select always has a bar, so its names are not `null`. */
export interface BarsSelected {
  /** The names of the bar: one name, or each name of the bar of the other names. */
  readonly names: readonly string[];
  /** The name of the series, or `null` when the data has no name of a series. */
  readonly series: string | null;
}

/** An event of a bar chart with its payload: `pick` with `BarsPicked`, or `select` with `BarsSelected`. */
export type BarsEvent = [event: "pick", payload: BarsPicked] | [event: "select", payload: BarsSelected];

/** The input of `mountBars`: the props and the rows of a block of a page, and the function that gets the events. */
export interface BarsMountInput {
  readonly props?: BarsProps | null | undefined;
  /** The rows: data of the shape `categories` after its check. */
  readonly rows?: BarsData | null | undefined;
  /**
   * This function gets each event of the chart. The event `pick` comes when a person chooses a bar or leaves the chart.
   * The event `select` comes after a click on a bar, or the key Enter or Space on the chosen bar.
   * With no function, the chart does not tell the keys of a select, and it does not show a pointer for a click.
   */
  readonly emit?: ((...event: BarsEvent) => void) | undefined;
  /** The logger of the warnings about the parts of the props that the chart does not draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The selection that the chart shares with other viewers of the page. */
  readonly selection?: ChartSelection<BarItem> | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** A bar chart that a host of components put in its page. */
export interface BarsMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: BarsData | null | undefined, props?: BarsProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

const NO_DATA: BarsData = { items: [] };
const NO_BAR: BarsPicked = { names: null, series: null };

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: BarsProps | null | undefined): BarsLook & { readonly label: string } => ({
  label: props?.label ?? "Values by name",
  stacked: props?.stacked,
  limit: props?.limit,
  sort: props?.sort,
  direction: props?.direction,
  whole: props?.whole,
  references: props?.references,
  marked: props?.marked,
  notes: props?.notes,
  values: props?.values,
  titles: props?.titles,
});

/**
 * This function puts a bar chart in an element for a host of components. `BARS_RECORD` names this function as the live component.
 * The host gives the data and the props, and it gets the events. The colors follow the property `color-scheme` of the page.
 */
export function mountBars(element: HTMLElement, input: BarsMountInput): BarsMount {
  const { emit } = input;
  const view = createBars(element, {
    ...lookOf(input.props),
    data: input.rows ?? NO_DATA,
    logger: input.logger,
    selection: input.selection,
    telemetry: input.telemetry,
    onBar: (bar: BarsPick | undefined) => {
      emit?.("pick", bar ?? NO_BAR);
    },
    // With no function emit, nothing gets a select. So the chart does not tell the keys of a select, and it does not show a pointer for a click.
    onSelect:
      emit === undefined
        ? undefined
        : (bar: BarsPick) => {
            const selected: BarsSelected = { names: bar.names, series: bar.series };
            emit("select", selected);
          },
  });
  return {
    update(rows, props): void {
      view.setData(rows ?? NO_DATA, lookOf(props));
    },
    destroy(): void {
      view.dispose();
    },
  };
}

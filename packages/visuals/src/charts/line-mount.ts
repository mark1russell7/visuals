import type { LineData, LinePair, LinePoint } from "./line-model.ts";
import type { AxisLimits, AxisTitles, ChartReference } from "./parts.ts";
import { createLine, type LineLook } from "./line-view.ts";
import type { ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** The props of the line chart in a page document. Each prop is optional, and `LINE_RECORD` has their JSON Schema. */
export interface LineProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** With `true`, the axis of the values has the value 0. */
  readonly zero?: boolean | undefined;
  /** The lowest value that the quantity can have, for example 0 for a count. */
  readonly floor?: number | undefined;
  /** With `true`, each tick of the values is a whole number. */
  readonly whole?: boolean | undefined;
  /** The names of two series. The chart shows the first series minus the second series below the lines. */
  readonly difference?: LinePair | undefined;
  /** The reference lines, for example a target and a limit. They are dashed, and they are not series. */
  readonly references?: readonly ChartReference[] | undefined;
  /** The names of the series, in the sequence of their colors. A series keeps its color when a filter removes a different series. */
  readonly series?: readonly string[] | undefined;
  /** The names of the series with a dashed line. */
  readonly dashed?: readonly string[] | undefined;
  /** The names of the series with a thin gray line and no color. A chart has eight series with a color or fewer, and any count of muted series. */
  readonly muted?: readonly string[] | undefined;
  /** The names of the series with steps, or `true` for each series. The value of a point holds until the next point. */
  readonly stepped?: boolean | readonly string[] | undefined;
  /** The titles of the axes, with their units. The title `x` is for the times, and the title `y` is for the values. */
  readonly titles?: AxisTitles | undefined;
  /** The start and the end of the axis of the time, in milliseconds. A limit does not cut a point. */
  readonly times?: AxisLimits | undefined;
  /** The start and the end of the axis of the values. A limit does not cut a value. */
  readonly values?: AxisLimits | undefined;
}

/** The input of `mountLine`: the props and the rows of a block of a page, and the function that gets the events. */
export interface LineMountInput {
  readonly props?: LineProps | null | undefined;
  /** The rows: data of the shape `time-series` after its check. */
  readonly rows?: LineData | null | undefined;
  /** This function gets each event of the chart. The event `pick` has the chosen time, or `null` when a person leaves the chart. */
  readonly emit?: ((event: "pick", payload: { readonly time: number | null }) => void) | undefined;
  /** The logger of the warnings about the parts of the props that the chart does not draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The selection that the chart shares with other viewers of the page. */
  readonly selection?: ChartSelection<LinePoint> | undefined;
}

/** A line chart that a host of components put in its page. */
export interface LineMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: LineData | null | undefined, props?: LineProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

const NO_DATA: LineData = { points: [] };

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: LineProps | null | undefined): LineLook & { readonly label: string } => ({
  label: props?.label ?? "Values over time",
  zero: props?.zero,
  floor: props?.floor,
  whole: props?.whole,
  difference: props?.difference,
  references: props?.references,
  series: props?.series,
  dashed: props?.dashed,
  muted: props?.muted,
  stepped: props?.stepped,
  titles: props?.titles,
  times: props?.times,
  values: props?.values,
});

/**
 * This function puts a line chart in an element for a host of components. `LINE_RECORD` names this function as the live component.
 * The host gives the data and the props, and it gets the events. The colors follow the property `color-scheme` of the page.
 */
export function mountLine(element: HTMLElement, input: LineMountInput): LineMount {
  const view = createLine(element, {
    ...lookOf(input.props),
    data: input.rows ?? NO_DATA,
    logger: input.logger,
    telemetry: input.telemetry,
    selection: input.selection,
    onTime: (time) => {
      input.emit?.("pick", { time: time ?? null });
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

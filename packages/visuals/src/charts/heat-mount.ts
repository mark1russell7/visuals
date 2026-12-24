import type { HeatData, HeatItem } from "./heat-model.ts";
import { createHeat, type HeatLook, type HeatPick } from "./heat-view.ts";
import type { ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** The props of the heat map in a page document. Each prop is optional, and `HEAT_RECORD` has their JSON Schema. */
export interface HeatProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The count of the steps of the color scale. The scale has this count or one more. */
  readonly steps?: number | undefined;
  /** With `true`, the end of each step is a whole number. */
  readonly whole?: boolean | undefined;
}

/** The payload of the event `pick` of a heat map: the row and the column of the chosen cell. They are `null` when a person leaves the chart. */
export interface HeatPicked {
  readonly row: string | null;
  readonly column: string | null;
}

/** An event of a heat map with its payload: `pick` with `HeatPicked`, or `select` with the row and the column of the selected cell. */
export type HeatEvent = [event: "pick", payload: HeatPicked] | [event: "select", payload: HeatPick];

/** The input of `mountHeat`: the props and the rows of a block of a page, and the function that gets the events. */
export interface HeatMountInput {
  readonly props?: HeatProps | null | undefined;
  /** The rows: data of the shape `matrix` after its check. */
  readonly rows?: HeatData | null | undefined;
  /**
   * This function gets each event of the chart. The event `pick` comes when a person chooses a cell or leaves the chart.
   * The event `select` comes after a click on a cell, or the key Enter or Space on a cell.
   */
  readonly emit?: ((...event: HeatEvent) => void) | undefined;
  /** The logger of the warnings about the parts of the props that the chart does not use. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The selection that the chart shares with other viewers of the page. */
  readonly selection?: ChartSelection<HeatItem> | undefined;
}

/** A heat map that a host of components put in its page. */
export interface HeatMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: HeatData | null | undefined, props?: HeatProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

const NO_DATA: HeatData = { cells: [] };
const NO_CELL: HeatPicked = { row: null, column: null };

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: HeatProps | null | undefined): HeatLook & { readonly label: string } => ({
  label: props?.label ?? "Values by row and column",
  steps: props?.steps,
  whole: props?.whole,
});

/**
 * This function puts a heat map in an element for a host of components. `HEAT_RECORD` names this function as the live component.
 * The host gives the data and the props, and it gets the events. The colors follow the property `color-scheme` of the page.
 */
export function mountHeat(element: HTMLElement, input: HeatMountInput): HeatMount {
  const { emit } = input;
  const view = createHeat(element, {
    ...lookOf(input.props),
    data: input.rows ?? NO_DATA,
    logger: input.logger,
    telemetry: input.telemetry,
    selection: input.selection,
    onCell: (cell: HeatPick | undefined) => {
      emit?.("pick", cell ?? NO_CELL);
    },
    // With no function emit, nothing gets a select. So the chart does not tell the keys of a select.
    onSelect:
      emit === undefined
        ? undefined
        : (cell: HeatPick) => {
            emit("select", { row: cell.row, column: cell.column });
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

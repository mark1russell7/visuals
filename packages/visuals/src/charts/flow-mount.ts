import type { FlowData, FlowLink } from "./flow-model.ts";
import { createFlow, type FlowLook } from "./flow-view.ts";
import type { ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** The props of the flow chart in a page document. Each prop is optional, and `FLOW_RECORD` has their JSON Schema. */
export interface FlowProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
}

/** The payload of the event `pick` of a flow chart: the source, the target and the amount of the chosen link. Each is `null` when a person leaves the chart. */
export interface FlowPicked {
  readonly source: string | null;
  readonly target: string | null;
  readonly amount: number | null;
}

/** The input of `mountFlow`: the props and the rows of a block of a page, and the function that gets the events. */
export interface FlowMountInput {
  readonly props?: FlowProps | null | undefined;
  /** The rows: data of the shape `flow` after its check. */
  readonly rows?: FlowData | null | undefined;
  /** This function gets each event of the chart. The event `pick` comes when a person chooses a band or leaves the chart. */
  readonly emit?: ((event: "pick", payload: FlowPicked) => void) | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The selection that the chart shares with other viewers of the page. */
  readonly selection?: ChartSelection<FlowLink> | undefined;
}

/** A flow chart that a host of components put in its page. */
export interface FlowMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: FlowData | null | undefined, props?: FlowProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

const NO_DATA: FlowData = { links: [] };
const NO_LINK: FlowPicked = { source: null, target: null, amount: null };

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: FlowProps | null | undefined): FlowLook & { readonly label: string } => ({ label: props?.label ?? "Amounts from sources to targets" });

/**
 * This function puts a flow chart in an element for a host of components. `FLOW_RECORD` names this function as the live component.
 * The host gives the data and the props, and it gets the events. The colors follow the property `color-scheme` of the page.
 */
export function mountFlow(element: HTMLElement, input: FlowMountInput): FlowMount {
  const { emit } = input;
  const view = createFlow(element, {
    ...lookOf(input.props),
    data: input.rows ?? NO_DATA,
    logger: input.logger,
    telemetry: input.telemetry,
    selection: input.selection,
    onLink: (index) => {
      const link = index === undefined ? undefined : view.data().links[index];
      emit?.("pick", link === undefined ? NO_LINK : { source: link.source, target: link.target, amount: link.amount });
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

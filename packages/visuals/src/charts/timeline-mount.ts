import type { LineData } from "./line-model.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import type { ChartTelemetry } from "./telemetry.ts";
import { createTimeWindow, sameRange, type TimeRange, type TimeWindow } from "./time-window.ts";
import type { TimelineData } from "./timeline-model.ts";
import { createTimeline } from "./timeline-view.ts";

/** The props of the timeline in a page document. Each prop is optional, and `TIMELINE_RECORD` has their JSON Schema. */
export interface TimelineProps {
  /** The name of the timeline for a person who does not see it. */
  readonly label?: string | undefined;
  /**
   * The window that the page sets, or `null` for no window. A new value moves the window.
   * A value that did not change does not move the window that a person chose.
   */
  readonly window?: TimeRange | null | undefined;
}

/** The payload of the event `window`: the two ends of the window in milliseconds, or `null` for each end when a person removes the window. */
export interface TimelineMoved {
  readonly from: number | null;
  readonly to: number | null;
}

/** The input of `mountTimeline`: the props and the rows of a block of a page, and the function that gets the events. */
export interface TimelineMountInput {
  readonly props?: TimelineProps | null | undefined;
  /** The rows: data of the shape `time-series` or of the shape `lanes`, after its check. */
  readonly rows?: TimelineData | null | undefined;
  /** This function gets each event of the timeline. The event `window` comes after a person changes the window. */
  readonly emit?: ((event: "window", payload: TimelineMoved) => void) | undefined;
  /** The window that the timeline shares with other viewers of the page. `bindWindow` binds a viewer to it. */
  readonly window?: TimeWindow | undefined;
  /** The logger of the warnings about data that the timeline cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** A timeline that a host of components put in its page. */
export interface TimelineMount {
  /** This function shows new rows and new props. The window stays, unless the prop `window` has a new value. */
  update(rows: TimelineData | null | undefined, props?: TimelineProps | null): void;
  /** This function removes the timeline from the page. */
  destroy(): void;
}

const NO_DATA: LineData = { points: [] };

/** This function puts a timeline in an element for a host of components. `TIMELINE_RECORD` names this function as the live component. */
export function mountTimeline(element: HTMLElement, input: TimelineMountInput): TimelineMount {
  const model = input.window ?? createTimeWindow();
  const log = omissionLog("timeline", input.logger, CHART_FAULT_MESSAGE);
  let asked: TimeRange | undefined;

  /** This function sets the window that the page asks for, when it is a new one. */
  function follow(props: TimelineProps | null | undefined): void {
    const next = props?.window ?? undefined;
    if (sameRange(next, asked)) return;
    asked = next;
    model.set(next);
  }
  const labelOf = (props: TimelineProps | null | undefined): string => props?.label ?? "All the time";

  follow(input.props);
  const view = createTimeline(element, {
    label: labelOf(input.props),
    data: input.rows ?? NO_DATA,
    window: model,
    telemetry: input.telemetry,
    onWindow: (range) => {
      input.emit?.("window", { from: range?.from ?? null, to: range?.to ?? null });
    },
  });
  void log(labelOf(input.props), view.faults());

  return {
    update(rows, props): void {
      view.setData(rows ?? NO_DATA, { label: labelOf(props) });
      follow(props);
      void log(labelOf(props), view.faults());
    },
    destroy(): void {
      view.dispose();
    },
  };
}

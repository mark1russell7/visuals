import type { LineData } from "./line-model.ts";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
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

/**
 * The input of `mountTimeline`: the rows are data of the shape `time-series` or of the shape `lanes`, after its check.
 * The event `window` comes after a person changes the window.
 */
export interface TimelineMountInput extends ChartMountInput<TimelineProps, TimelineData, (event: "window", payload: TimelineMoved) => void> {
  /** The window that the timeline shares with other viewers of the page. `bindWindow` binds a viewer to it. */
  readonly window?: TimeWindow | undefined;
}

/** A timeline that a host of components put in its page. New rows keep the window, unless the prop `window` has a new value. */
export type TimelineMount = ChartMount<TimelineData, TimelineProps>;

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
  themed(view.element, input.theme);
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

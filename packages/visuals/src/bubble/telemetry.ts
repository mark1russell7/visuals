/** The telemetry of the bubbles: one span and one count for each flight, and one error record for each bubble that has no scene. */
import { errorType, safe, type ChartAttributes, type ChartSpan } from "../charts/telemetry.ts";
import type { StageTelemetry } from "../stage/telemetry.ts";
import type { BubbleFault } from "./model.ts";

/** The name of the span of one flight into a bubble or back. */
export const BUBBLE_SPAN = "visuals.bubble.flight";

/** The names of the metrics of the bubbles. */
export const BUBBLE_METRICS = {
  /** The count of the flights, by kind, way and end. */
  flights: "visuals.bubble.flights",
  /** The count of the bubbles that have no scene, by kind, cause and type of error. */
  faults: "visuals.bubble.faults",
} as const;

/** The names of the attributes of the signals of the bubbles. No signal has the name of a bubble or of a document. */
export const BUBBLE_ATTRIBUTES = {
  /** The kind of the stage, as on each signal of a stage. */
  kind: "visuals.stage.kind",
  /** The way of a flight: `in`, `back` or `jump`. A jump goes to a different part of the scenes with no flight. */
  way: "visuals.bubble.way",
  /** The end of a flight: `arrived`, or `stopped` for a person who does something else on the way. */
  end: "visuals.bubble.end",
  /** The count of the open bubbles after the flight. Only the span has it. */
  depth: "visuals.bubble.depth",
  /** The code of the fault of a bubble, for example `no-scene`. */
  fault: "visuals.bubble.fault",
  error: "error.type",
} as const;

/** The body of the error record of a bubble that has no scene. */
export const BUBBLE_FAULT_MESSAGE = "The bubble has no scene.";

/** The largest count of the error records of one stage. A document that changes again and again does not fill the log. */
const FAULT_LOGS = 20;

export type BubbleWay = "in" | "back" | "jump";
export type BubbleEnd = "arrived" | "stopped";

/** The watch of the bubbles of one stage. */
export interface BubbleWatch {
  /** This function starts the record of a flight. The result ends it, with the count of the open bubbles. A second end has no effect. */
  flight(way: BubbleWay): (end: BubbleEnd, depth: number) => void;
  /** This function records a bubble that has no scene. */
  fault(fault: BubbleFault): void;
}

/** This function gives the watch of the bubbles of one stage. An error of the tracer, the meter or the logger does not stop the stage. */
export function watchBubbles(telemetry: StageTelemetry | undefined): BubbleWatch {
  if (telemetry === undefined) return { flight: () => () => undefined, fault: () => undefined };
  const { tracer, meter, logger } = telemetry;
  const start: Readonly<Record<string, string>> = { [BUBBLE_ATTRIBUTES.kind]: telemetry.kind ?? "stage" };
  const flights = safe(() => meter?.createCounter(BUBBLE_METRICS.flights, { unit: "{flight}", description: "The flights into a bubble and back, by kind, way and end" }));
  const faults = safe(() => meter?.createCounter(BUBBLE_METRICS.faults, { unit: "{fault}", description: "The bubbles that have no scene, by kind, cause and type of error" }));
  let logs = 0;
  return {
    flight(way) {
      const attributes: ChartAttributes = { ...start, [BUBBLE_ATTRIBUTES.way]: way };
      let span: ChartSpan | undefined = safe(() => tracer?.startSpan(BUBBLE_SPAN, { attributes }));
      let open = true;
      return (end, depth) => {
        if (!open) return;
        open = false;
        const last = { ...attributes, [BUBBLE_ATTRIBUTES.end]: end };
        safe(() => flights?.add(1, last));
        safe(() => span?.setAttributes({ ...last, [BUBBLE_ATTRIBUTES.depth]: depth }));
        safe(() => span?.end());
        span = undefined;
      };
    },
    fault({ code, message, error }) {
      const attributes = { ...start, [BUBBLE_ATTRIBUTES.fault]: code, [BUBBLE_ATTRIBUTES.error]: error === undefined ? code : errorType(error) };
      safe(() => faults?.add(1, attributes));
      logs += 1;
      if (logs <= FAULT_LOGS) safe(() => logger?.error(BUBBLE_FAULT_MESSAGE, error ?? new Error(message), attributes));
    },
  };
}

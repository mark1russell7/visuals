/**
 * The telemetry of a stage: the time of each picture, the long pictures, the faults and the start.
 *
 * It imports no package, as the telemetry of a chart: the page gives the tracer, the meter and the logger.
 * `stageTelemetry` of the entry `./charts/otel` gives them from the providers that otel-ts registers.
 * With no telemetry, a stage records nothing.
 */
import type { BudgetChange } from "./frame-budget.ts";
import { errorType, safe, type ChartAttributes, type ChartCounter, type ChartHistogram, type ChartMeter, type ChartSpan, type ChartTelemetry } from "../charts/telemetry.ts";

/** The scope of the tracer, the meter and the logger of a stage. */
export const STAGE_SCOPE = "@mark1russell7/visuals/stage";

/** The name of the span from the start of a stage to the end of its first picture. */
export const STAGE_START_SPAN = "visuals.stage.start";

/** The names of the metrics of a stage. */
export const STAGE_METRICS = {
  /** The time on the main thread of one picture in seconds, by kind and type of error. */
  frame: "visuals.stage.frame.duration",
  /** The count of the pictures that are a long task: they stop the page for `LONG_FRAME` or longer. */
  long: "visuals.stage.long_frames",
  /** The count of the faults, by kind and type of error. */
  faults: "visuals.stage.faults",
  /** The count of the changes of the count of pixels by the budget of the stage, by kind and change. */
  quality: "visuals.stage.quality_changes",
} as const;

/** The names of the attributes of the signals of a stage. */
export const STAGE_ATTRIBUTES = {
  /** The kind of the stage, for example `capacity`. */
  kind: "visuals.stage.kind",
  /** The type of the error of a picture that throws, or `WebGLContextLost`. */
  error: "error.type",
  /** The change of the count of pixels: `lower`, `higher` or `held`. */
  change: "visuals.stage.quality.change",
} as const;

/** The time of a long picture, in seconds. It is the limit of a long task of a browser. */
export const LONG_FRAME = 0.05;

/** The body of the error record of a picture that throws. */
export const STAGE_FAULT_MESSAGE = "The stage cannot make a picture.";

/** The body of the error record of a stage that the browser takes the graphics context from. */
export const STAGE_CONTEXT_MESSAGE = "The browser took the graphics context of the stage.";

/** The largest count of the error records of one stage. A content that throws in each picture does not fill the log. */
export const STAGE_FAULT_LOGS = 20;

/** The logger of a stage. The logger of `diagnostics` of `@mark1russell7/otel-ts/log` is such a logger. */
export interface StageLogger {
  /** This function records an error with its attributes. */
  error(message: string, error: unknown, attributes: Readonly<Record<string, string>>): unknown;
}

/** The telemetry of a stage: a tracer, a meter and a logger, and the kind of the stage. Each part is optional. */
export interface StageTelemetry extends ChartTelemetry {
  /** The kind of the stage on each signal. It is one of a small set of words of the page, for example `capacity`. The default is `stage`. */
  readonly kind?: string | undefined;
  readonly logger?: StageLogger | undefined;
}

/** The watch of one stage. */
export interface StageWatch {
  /** This function records one picture around `run`. An error of `run` goes to the caller after its record. */
  frame(run: () => boolean): boolean;
  /** This function records a change of the count of pixels by the budget of the stage. */
  quality(change: BudgetChange): void;
  /** This function records that the browser took the graphics context. */
  contextLost(): void;
  /** This function ends the telemetry of the stage. */
  end(): void;
}

/** The limits of the buckets of the time of a picture, in seconds. A picture of 60 Hz has 16.7 ms, and a picture of 120 Hz has 8.3 ms. */
const FRAME_BUCKETS = [0.0005, 0.001, 0.002, 0.004, 0.0083, 0.0167, 0.0333, LONG_FRAME, 0.1, 0.25, 0.5, 1];

/** The code of the status of a span with an error, as `SpanStatusCode.ERROR` of OpenTelemetry. */
const STATUS_ERROR = 2;

interface StageInstruments {
  readonly frame: ChartHistogram;
  readonly long: ChartCounter;
  readonly faults: ChartCounter;
  readonly quality: ChartCounter;
}

const instrumentsOf = (meter: ChartMeter): StageInstruments => ({
  frame: meter.createHistogram(STAGE_METRICS.frame, { unit: "s", description: "The time on the main thread of one picture of a stage, by kind and type of error", advice: { explicitBucketBoundaries: FRAME_BUCKETS } }),
  long: meter.createCounter(STAGE_METRICS.long, { unit: "{frame}", description: "The pictures of a stage that are a long task, by kind" }),
  faults: meter.createCounter(STAGE_METRICS.faults, { unit: "{fault}", description: "The faults of a stage, by kind and type of error" }),
  quality: meter.createCounter(STAGE_METRICS.quality, { unit: "{change}", description: "The changes of the count of pixels of a stage, by kind and change" }),
});

const NO_WATCH: StageWatch = { frame: (run) => run(), quality: () => undefined, contextLost: () => undefined, end: () => undefined };

/**
 * This function gives the watch of one stage. The span of the start begins with this call, and the first picture ends it.
 * An error of the tracer, the meter or the logger of the page does not stop the stage.
 */
export function watchStage(telemetry: StageTelemetry | undefined): StageWatch {
  if (telemetry === undefined) return NO_WATCH;
  const { tracer, meter, logger } = telemetry;
  const start: Readonly<Record<string, string>> = { [STAGE_ATTRIBUTES.kind]: telemetry.kind ?? "stage" };
  const instruments = meter === undefined ? undefined : safe(() => instrumentsOf(meter));
  let span: ChartSpan | undefined = safe(() => tracer?.startSpan(STAGE_START_SPAN, { attributes: start }));
  let logs = 0;
  const endSpan = (): void => {
    const open = span;
    span = undefined;
    safe(() => open?.end());
  };
  const fault = (message: string, error: unknown, type: string): void => {
    const attributes = { ...start, [STAGE_ATTRIBUTES.error]: type };
    safe(() => instruments?.faults.add(1, attributes));
    logs += 1;
    if (logs <= STAGE_FAULT_LOGS) safe(() => logger?.error(message, error, attributes));
  };
  return {
    frame(run) {
      const from = performance.now();
      let attributes: ChartAttributes = start;
      try {
        return run();
      } catch (error) {
        const type = errorType(error);
        attributes = { ...start, [STAGE_ATTRIBUTES.error]: type };
        safe(() => {
          span?.recordException(error instanceof Error ? error : String(error));
          span?.setStatus({ code: STATUS_ERROR, message: error instanceof Error ? error.message : String(error) });
          span?.setAttributes(attributes);
        });
        fault(STAGE_FAULT_MESSAGE, error, type);
        throw error;
      } finally {
        const seconds = (performance.now() - from) / 1000;
        safe(() => instruments?.frame.record(seconds, attributes));
        if (seconds >= LONG_FRAME) safe(() => instruments?.long.add(1, start));
        endSpan();
      }
    },
    quality: (change) => void safe(() => instruments?.quality.add(1, { ...start, [STAGE_ATTRIBUTES.change]: change })),
    contextLost: () => fault(STAGE_CONTEXT_MESSAGE, undefined, "WebGLContextLost"),
    end: endSpan,
  };
}

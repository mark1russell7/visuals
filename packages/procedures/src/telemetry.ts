/**
 * The telemetry of the procedures: for each call one span, one point of the count, one point of the duration and one log record.
 *
 * - The span and the metrics go through `@opentelemetry/api`, and the log records go through `@mark1russell7/otel-ts`. The host registers the providers.
 *   With no provider, each signal is a no-op.
 * - The rate and the errors come from the counter: a failed call has the attribute `error.type`. The histogram gives the duration.
 * - The attributes of a metric are the procedure and the type of the error. The counts of the call go to the span and the log record.
 * - No signal has a text of the data of a chart.
 */
import { diagnostics } from "@mark1russell7/otel-ts/log";
import { metrics, SpanStatusCode, trace, type Counter, type Histogram, type MeterProvider } from "@opentelemetry/api";

/** The name of the tracer, the meter and the logger of the procedures. */
export const CHARTS_SCOPE = "@procedures/visuals";

/** The names of the metrics of the procedures. */
export const CHARTS_METRICS: { readonly calls: string; readonly duration: string } = {
  calls: "visuals.charts.calls",
  duration: "visuals.charts.call.duration",
};

/** The attribute with the name of the procedure, on each signal. */
export const PROCEDURE_ATTRIBUTE = "visuals.charts.procedure";

/** The limits of the duration buckets, in seconds: from 0.1 ms for a small table to 1 s for a large one. */
const DURATION_BUCKETS = [0.0001, 0.0005, 0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1];

interface Instruments {
  readonly calls: Counter;
  readonly duration: Histogram;
}

let cache: { readonly provider: MeterProvider; readonly instruments: Instruments } | undefined;

/** This function gives the instruments of the global meter provider. A new provider gets new instruments. */
function instrumentsNow(): Instruments {
  const provider = metrics.getMeterProvider();
  if (cache?.provider === provider) return cache.instruments;
  const meter = provider.getMeter(CHARTS_SCOPE);
  const instruments = {
    calls: meter.createCounter(CHARTS_METRICS.calls, { unit: "{call}", description: "The calls of the chart procedures, by procedure and type of error" }),
    duration: meter.createHistogram(CHARTS_METRICS.duration, {
      unit: "s",
      description: "The time of one call of a chart procedure, by procedure and type of error",
      advice: { explicitBucketBoundaries: DURATION_BUCKETS },
    }),
  };
  cache = { provider, instruments };
  return instruments;
}

const records = diagnostics(CHARTS_SCOPE);

/** This function gives the low-cardinality type of an error: the name of an `Error`, or `_OTHER`. */
const errorType = (error: unknown): string => (error instanceof Error ? error.name : "_OTHER");

/** The counts of a call for the span and the log record. */
export type Counts = Readonly<Record<string, number>>;

/** The description of one observed call. */
export interface ObservedCall<T> {
  /** The path of the procedure. */
  readonly path: readonly string[];
  /** The counts of the input. */
  readonly input: Counts;
  /** This function gives the counts of the result. */
  readonly output: (result: T) => Counts;
}

/**
 * This function starts the plain function in an active span and records the metrics and the log record of the call. An error goes to the caller unchanged.
 *
 * This helper is a copy of the helper of `@procedures/scheduler`. Its home is `@procedures/client`: https://github.com/mark1russell7/client/issues/1014
 */
export function observed<T>(call: ObservedCall<T>, run: () => T): T {
  const procedure = call.path.join(".");
  const started = performance.now();
  return trace.getTracer(CHARTS_SCOPE).startActiveSpan(`${procedure} model`, { attributes: { [PROCEDURE_ATTRIBUTE]: procedure, ...call.input } }, (span) => {
    let point: Readonly<Record<string, string>> = { [PROCEDURE_ATTRIBUTE]: procedure };
    try {
      const result = run();
      const counts = call.output(result);
      span.setAttributes(counts);
      records.info(`${procedure} is complete`, { [PROCEDURE_ATTRIBUTE]: procedure, ...call.input, ...counts });
      return result;
    } catch (error) {
      const type = errorType(error);
      point = { ...point, "error.type": type };
      span.recordException(error instanceof Error ? error : String(error));
      span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
      span.setAttribute("error.type", type);
      records.error(`${procedure} failed`, error, { ...point, ...call.input });
      throw error;
    } finally {
      const { calls, duration } = instrumentsNow();
      calls.add(1, point);
      duration.record((performance.now() - started) / 1000, point);
      span.end();
    }
  });
}

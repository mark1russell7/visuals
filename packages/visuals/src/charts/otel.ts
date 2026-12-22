// The entry `./charts/otel`: the telemetry of the charts and of a stage from the providers of the page. It is not a view, so it can import a package.
import { diagnostics } from "@mark1russell7/otel-ts/log";
import { metrics, trace } from "@opentelemetry/api";
import { STAGE_SCOPE, type StageTelemetry } from "../stage/telemetry.ts";
import { CHART_SCOPE, type ChartTelemetry } from "./telemetry.ts";

/**
 * This function gives the tracer and the meter of the charts from the global providers of OpenTelemetry.
 * A page starts otel-ts first, and otel-ts registers the providers. Then a page gives the result as the option `telemetry` of each chart.
 * With no provider, the tracer and the meter record nothing.
 */
export function chartTelemetry(): ChartTelemetry {
  return { tracer: trace.getTracer(CHART_SCOPE), meter: metrics.getMeter(CHART_SCOPE) };
}

/**
 * This function gives the tracer, the meter and the logger of a stage from the global providers, for the option `telemetry` of `createStage`.
 * `kind` is the word of the stage on each signal, for example `capacity`. An error record has the trace of its active context.
 */
export function stageTelemetry(kind: string): StageTelemetry {
  return { kind, tracer: trace.getTracer(STAGE_SCOPE), meter: metrics.getMeter(STAGE_SCOPE), logger: diagnostics(STAGE_SCOPE) };
}

export { LONG_FRAME, STAGE_ATTRIBUTES, STAGE_METRICS, STAGE_SCOPE, STAGE_START_SPAN, type StageLogger, type StageTelemetry } from "../stage/telemetry.ts";
export { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_RENDER_SPAN, CHART_SCOPE, type ChartTelemetry } from "./telemetry.ts";

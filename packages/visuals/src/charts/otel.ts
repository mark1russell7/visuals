// The entry `./charts/otel`: the telemetry of the charts from the providers of the page. It is not a view, so it can import a package.
import { metrics, trace } from "@opentelemetry/api";
import { CHART_SCOPE, type ChartTelemetry } from "./telemetry.ts";

/**
 * This function gives the tracer and the meter of the charts from the global providers of OpenTelemetry.
 * A page starts otel-ts first, and otel-ts registers the providers. Then a page gives the result as the option `telemetry` of each chart.
 * With no provider, the tracer and the meter record nothing.
 */
export function chartTelemetry(): ChartTelemetry {
  return { tracer: trace.getTracer(CHART_SCOPE), meter: metrics.getMeter(CHART_SCOPE) };
}

export { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_RENDER_SPAN, CHART_SCOPE, type ChartTelemetry } from "./telemetry.ts";

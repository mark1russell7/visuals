/**
 * The telemetry of the render of a scene. It is the telemetry of a chart, and it also records the error of a scene that shows its fallback.
 * Only the scenes load this module, so a chart does not load the code of a fallback.
 */
import { CHART_RENDER_ATTRIBUTES, renderTelemetry, type ChartAttributes, type ChartRenderCause, type ChartRenderFacts, type ChartTelemetry } from "../charts/telemetry.ts";

/** The facts of a render of a scene. */
export interface SceneRenderFacts extends ChartRenderFacts {
  /** The error of a scene that shows its fallback in the place of its picture. The span and the metric points have its type, and no caller gets it. */
  readonly error?: Error | undefined;
}

/** The code of the status of a span with an error, as `SpanStatusCode.ERROR` of OpenTelemetry. */
const STATUS_ERROR = 2;

/**
 * This function gives the function that records each render of one scene. `kind` is the id of the record of the scene, for example `scene.globe`.
 * A render that ends with the fact `error` gives a span with the exception and the status of an error.
 * Its metric points have the type of the error.
 */
export function sceneTelemetry(kind: string, telemetry: ChartTelemetry | undefined): (cause: ChartRenderCause, run: () => SceneRenderFacts) => void {
  /** The error of the newest render. A render sets it before the shared code writes the signals of that render. */
  let error: Error | undefined;
  const typed = (attributes: ChartAttributes | undefined): ChartAttributes => ({ ...attributes, ...(error === undefined ? {} : { [CHART_RENDER_ATTRIBUTES.error]: error.name }) });
  const { tracer, meter } = telemetry ?? {};
  const render = renderTelemetry(kind, {
    tracer: tracer && {
      startSpan(name, options) {
        const span = tracer.startSpan(name, options);
        return {
          setAttributes: (attributes) => span.setAttributes(typed(attributes)),
          setStatus: (status) => span.setStatus(status),
          recordException: (exception) => span.recordException(exception),
          end() {
            try {
              if (error !== undefined) {
                span.recordException(error);
                span.setStatus({ code: STATUS_ERROR, message: error.message });
              }
            } finally {
              span.end();
            }
          },
        };
      },
    },
    meter: meter && {
      createCounter(name, options) {
        const counter = meter.createCounter(name, options);
        return { add: (value, attributes) => counter.add(value, typed(attributes)) };
      },
      createHistogram(name, options) {
        const histogram = meter.createHistogram(name, options);
        return { record: (value, attributes) => histogram.record(value, typed(attributes)) };
      },
    },
  });
  return (cause, run) => {
    error = undefined;
    render(cause, () => {
      const facts = run();
      error = facts.error;
      return facts;
    });
  };
}

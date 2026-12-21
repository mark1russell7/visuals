/**
 * The telemetry of the render of a chart: one span and two metric points for each render.
 *
 * A view imports no package, so a page with no bundler loads it. Thus the page gives the tracer and the meter to the view.
 * The entry `./charts/otel` gives them from the providers that otel-ts registers. An OpenTelemetry tracer and meter fit these types.
 * With no tracer and no meter, a render records nothing.
 */

/**
 * The scope of the tracer and the meter of the charts. It is the same scope as `CHART_LOGGER`, the scope of the logger of the charts.
 * This module does not import the logger, so the table view does not load the code of the logs.
 */
export const CHART_SCOPE = "@mark1russell7/visuals/charts";

/** The name of the span of one render of a chart. The kind of the chart is an attribute, so the name has a low cardinality. */
export const CHART_RENDER_SPAN = "visuals.chart.render";

/** The names of the metrics of the render of a chart. */
export const CHART_METRICS = {
  /** The count of the renders, by kind, cause, state and type of error. */
  renders: "visuals.chart.renders",
  /** The time of one render in seconds, by kind, cause, state and type of error. */
  duration: "visuals.chart.render.duration",
} as const;

/** The names of the attributes of the span and the metric points of a render. */
export const CHART_RENDER_ATTRIBUTES = {
  /** The kind of the chart, for example `line` or `table`. It is the same attribute as on the log records of the charts. */
  kind: "visuals.chart.kind",
  /** The cause of the render: `create`, `data` or `size`. A scene also has `theme` and `context`. */
  cause: "visuals.chart.cause",
  /** The state of the chart after the render: `ready`, `empty` or `fault`. A scene also has `fallback`. */
  state: "visuals.chart.state",
  /** The count of the marks of the data, for example the points of a line chart or the rows of a table. Only the span has it. */
  marks: "visuals.chart.marks",
  /** The type of the error of a render that throws. */
  error: "error.type",
} as const;

/**
 * The cause of a render: the first render, new data, or a new size of the container.
 * A scene also has a render for a new color scheme (`theme`), and for a WebGL context that goes or comes back (`context`).
 */
export type ChartRenderCause = "create" | "data" | "size" | "theme" | "context";

/** The attributes of a span or a metric point. */
export type ChartAttributes = Readonly<Record<string, string | number>>;

/** The part of an OpenTelemetry span that a chart uses. */
export interface ChartSpan {
  setAttributes(attributes: ChartAttributes): unknown;
  setStatus(status: { readonly code: number; readonly message?: string }): unknown;
  recordException(exception: Error | string): unknown;
  end(): void;
}

/** The part of an OpenTelemetry tracer that a chart uses. The span has the active context of the page as its parent. */
export interface ChartTracer {
  startSpan(name: string, options?: { readonly attributes?: ChartAttributes }): ChartSpan;
}

/** The part of an OpenTelemetry counter that a chart uses. */
export interface ChartCounter {
  add(value: number, attributes?: ChartAttributes): void;
}

/** The part of an OpenTelemetry histogram that a chart uses. */
export interface ChartHistogram {
  record(value: number, attributes?: ChartAttributes): void;
}

/** The description of a metric. */
export interface ChartMetricOptions {
  readonly unit?: string;
  readonly description?: string;
  readonly advice?: { readonly explicitBucketBoundaries?: number[] };
}

/** The part of an OpenTelemetry meter that a chart uses. */
export interface ChartMeter {
  createCounter(name: string, options?: ChartMetricOptions): ChartCounter;
  createHistogram(name: string, options?: ChartMetricOptions): ChartHistogram;
}

/** The tracer and the meter of a chart. The entry `./charts/otel` gives them from the providers of the page. */
export interface ChartTelemetry {
  readonly tracer?: ChartTracer | undefined;
  readonly meter?: ChartMeter | undefined;
}

/** The facts of a render that the view gives at its end: the state of the chart and the count of its marks. */
export interface ChartRenderFacts {
  readonly state: string;
  readonly marks: number;
  /** The error of a render that shows a different view in the place of its picture. The span and the metric points have its type, and no caller gets it. */
  readonly error?: unknown;
}

/** This function records one render of a chart around `run`. An error of `run` goes to the caller after its record. */
export type ChartRender = (cause: ChartRenderCause, run: () => ChartRenderFacts) => void;

/** The code of the status of a span with an error, as `SpanStatusCode.ERROR` of OpenTelemetry. */
const STATUS_ERROR = 2;

/** The limits of the buckets of the time of a render, in seconds: from 0.1 ms to 1 s. A frame of 60 Hz has 16.7 ms. */
const RENDER_BUCKETS = [0.0001, 0.0005, 0.001, 0.0025, 0.005, 0.01, 0.0167, 0.025, 0.05, 0.1, 0.25, 0.5, 1];

/** This function starts `step`, and an error of the telemetry does not stop the chart. */
function safe<T>(step: () => T): T | undefined {
  try {
    return step();
  } catch {
    return undefined;
  }
}

/** The instruments of a meter. A meter gets its instruments one time. */
const made = new WeakMap<ChartMeter, { readonly renders: ChartCounter; readonly duration: ChartHistogram }>();

function instrumentsOf(meter: ChartMeter): { readonly renders: ChartCounter; readonly duration: ChartHistogram } {
  let instruments = made.get(meter);
  if (instruments === undefined) {
    instruments = {
      renders: meter.createCounter(CHART_METRICS.renders, { unit: "{render}", description: "The renders of the charts, by kind, cause, state and type of error" }),
      duration: meter.createHistogram(CHART_METRICS.duration, {
        unit: "s",
        description: "The time of one render of a chart, by kind, cause, state and type of error",
        advice: { explicitBucketBoundaries: RENDER_BUCKETS },
      }),
    };
    made.set(meter, instruments);
  }
  return instruments;
}

/** This function gives the low-cardinality type of an error: the name of an `Error`, or `_OTHER`. */
const errorType = (error: unknown): string => (error instanceof Error ? error.name : "_OTHER");

/** This function records an error on the span of a render. */
const fail = (span: ChartSpan | undefined, error: unknown): void =>
  void safe(() => {
    span?.recordException(error instanceof Error ? error : String(error));
    span?.setStatus({ code: STATUS_ERROR, message: error instanceof Error ? error.message : String(error) });
    span?.setAttributes({ [CHART_RENDER_ATTRIBUTES.error]: errorType(error) });
  });

/**
 * This function gives the function that records each render of one chart. `kind` is the kind of the chart, for example `line`.
 * Each render gets one span and one point of each metric. The span has the count of the marks. No signal has the name of the chart or a value of its data.
 */
export function renderTelemetry(kind: string, telemetry: ChartTelemetry | undefined): ChartRender {
  const { tracer, meter } = telemetry ?? {};
  if (tracer === undefined && meter === undefined) return (_cause, run) => void run();
  const instruments = meter === undefined ? undefined : safe(() => instrumentsOf(meter));
  return (cause, run) => {
    const start: ChartAttributes = { [CHART_RENDER_ATTRIBUTES.kind]: kind, [CHART_RENDER_ATTRIBUTES.cause]: cause };
    const span = safe(() => tracer?.startSpan(CHART_RENDER_SPAN, { attributes: start }));
    const started = performance.now();
    let point: ChartAttributes = start;
    try {
      const facts = run();
      point = { ...start, [CHART_RENDER_ATTRIBUTES.state]: facts.state };
      if (facts.error !== undefined) {
        point = { ...point, [CHART_RENDER_ATTRIBUTES.error]: errorType(facts.error) };
        fail(span, facts.error);
      }
      safe(() => span?.setAttributes({ [CHART_RENDER_ATTRIBUTES.state]: facts.state, [CHART_RENDER_ATTRIBUTES.marks]: facts.marks }));
    } catch (error) {
      point = { ...start, [CHART_RENDER_ATTRIBUTES.error]: errorType(error) };
      fail(span, error);
      throw error;
    } finally {
      const seconds = (performance.now() - started) / 1000;
      safe(() => instruments?.renders.add(1, point));
      safe(() => instruments?.duration.record(seconds, point));
      safe(() => span?.end());
    }
  };
}

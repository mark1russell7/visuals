import type { ChartOmission } from "./parts.ts";

/** The name of the logger of the charts: the scope of each log record. */
export const CHART_LOGGER = "@mark1russell7/visuals/charts";

/** The names of the attributes of the log records of the charts. */
export const CHART_LOG_ATTRIBUTES = {
  /** The kind of the chart, for example `line` or `bars`. */
  kind: "visuals.chart.kind",
  /** The name of the chart for a person who does not see it. */
  label: "visuals.chart.label",
  /** The part of the options that the chart does not draw, for example `references[1]`. */
  part: "visuals.chart.part",
  /** The reason in plain words, with the values. */
  reason: "visuals.chart.reason",
} as const;

/** The body of the warning about a part that a chart does not draw. The attributes have the part and the reason. */
export const CHART_OMISSION_MESSAGE = "The chart does not draw a part of its options.";

/** The module of the logs of otel-ts. The type comes from the module, so the module loads only when a chart has a record. */
type LogModule = typeof import("@mark1russell7/otel-ts/log");

let loaded: Promise<LogModule | undefined> | undefined;

/**
 * This function loads the module of the logs of otel-ts one time, on the first record of a chart.
 * A static import puts the OpenTelemetry API in each page with a chart, also in a page with no record. A page with no such module logs nothing.
 */
const logModule = (): Promise<LogModule | undefined> =>
  (loaded ??= import("@mark1russell7/otel-ts/log").then(
    (log) => log,
    () => undefined,
  ));

/**
 * This function logs a warning through otel-ts for each part that a chart does not draw. The record has the trace context of the page.
 * The program chooses the SDK: with no SDK, the records go nowhere. The function does not throw, and it gives a promise that ends after the records.
 */
export async function logOmissions(kind: string, label: string, omissions: readonly ChartOmission[]): Promise<void> {
  if (omissions.length === 0) return;
  // Each call gets the logger again, so the records go to the provider that the program has now.
  const log = (await logModule())?.diagnostics(CHART_LOGGER);
  for (const { part, message } of omissions) {
    log?.warn(CHART_OMISSION_MESSAGE, { [CHART_LOG_ATTRIBUTES.kind]: kind, [CHART_LOG_ATTRIBUTES.label]: label, [CHART_LOG_ATTRIBUTES.part]: part, [CHART_LOG_ATTRIBUTES.reason]: message });
  }
}

/**
 * This function gives a function that logs the omissions of one chart only when they change. A chart that draws again with the same options logs nothing.
 * The function that it gives also gives the promise of `logOmissions`.
 */
export function omissionLog(kind: string): (label: string, omissions: readonly ChartOmission[]) => Promise<void> {
  let last = "";
  return (label, omissions) => {
    const key = JSON.stringify([label, omissions]);
    if (key === last) return Promise.resolve();
    last = key;
    return logOmissions(kind, label, omissions);
  };
}

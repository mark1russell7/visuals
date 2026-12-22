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

/** The body of the warning about data that a chart cannot draw. The chart then shows the table of the data. */
export const CHART_FALLBACK_MESSAGE = "The chart cannot draw its data, and it shows the table of the data.";

/** The body of the warning about data that a chart cannot draw, for example a flow with a loop. The attributes have the part and the reason. */
export const CHART_FAULT_MESSAGE = "The chart has no picture of its data.";

/**
 * The logger of the warnings of a chart. The logger of `diagnostics` of `@mark1russell7/otel-ts/log` is such a logger.
 * A page gives its logger to the chart, so the warnings go to the telemetry of the page.
 */
export interface ChartLogger {
  /** This function records one warning with its attributes. It does not throw. */
  warn(message: string, attributes: Readonly<Record<string, string>>): void;
}

/** A logger with no record. A mount gives it to its view, because the mount logs the faults of the view with the faults of the rows. */
export const NO_CHART_LOGGER: ChartLogger = { warn: () => undefined };

/** The module of the logs of otel-ts. The type comes from the module, so the module loads only when a chart has a record. */
type LogModule = typeof import("@mark1russell7/otel-ts/log");

/**
 * The name of the module of the logs of otel-ts, for the logger of Node.
 * The name is in a variable, so the build does not keep the bare name of a package in a view.
 * A page with no bundler cannot load a package by its bare name.
 * The comments in the import tell Vite and webpack not to resolve the import, so a page that bundles a view builds with no warning.
 */
const OTEL_LOG: string = "@mark1russell7/otel-ts/log";

let loaded: Promise<LogModule | undefined> | undefined;

/** This function tells if the code operates in Node. A page in a browser has no `process.versions.node`. */
const inNode = (): boolean => typeof (globalThis as { process?: { versions?: { node?: unknown } } }).process?.versions?.node === "string";

/**
 * This function loads the module of the logs of otel-ts one time, on the first record of a chart with no logger.
 * It loads the module only in Node, where Node finds the package by its name. In a browser, it gives `undefined`.
 */
const logModule = (): Promise<LogModule | undefined> =>
  (loaded ??= inNode()
    ? (import(/* @vite-ignore */ /* webpackIgnore: true */ OTEL_LOG) as Promise<LogModule>).then(
        (log) => log,
        () => undefined,
      )
    : Promise.resolve(undefined));

/**
 * This function logs a warning for each part that a chart does not draw. With a `logger`, the warnings go to it.
 * With no `logger`, the warnings go to `diagnostics` of `@mark1russell7/otel-ts/log` in Node, and nowhere in a browser.
 * The record of otel-ts has the trace context. The program chooses the SDK: with no SDK, the records go nowhere.
 * The function does not throw, and it gives a promise that ends after the records.
 *
 * `message` is the body of each record. The default is `CHART_OMISSION_MESSAGE`.
 */
export async function logOmissions(kind: string, label: string, omissions: readonly ChartOmission[], logger?: ChartLogger, message: string = CHART_OMISSION_MESSAGE): Promise<void> {
  if (omissions.length === 0) return;
  // Each call gets the logger of otel-ts again, so the records go to the provider that the program has now.
  const log = logger ?? (await logModule())?.diagnostics(CHART_LOGGER);
  for (const { part, message: reason } of omissions) {
    try {
      log?.warn(message, { [CHART_LOG_ATTRIBUTES.kind]: kind, [CHART_LOG_ATTRIBUTES.label]: label, [CHART_LOG_ATTRIBUTES.part]: part, [CHART_LOG_ATTRIBUTES.reason]: reason });
    } catch {
      // A logger of a page that throws does not stop the chart.
    }
  }
}

/**
 * This function gives a function that logs the omissions of one chart only when they change. A chart that draws again with the same options logs nothing.
 * The function that it gives also gives the promise of `logOmissions`. `logger` is the logger of the page, if it has one.
 * `message` is the body of each record. The default is `CHART_OMISSION_MESSAGE`.
 */
export function omissionLog(kind: string, logger?: ChartLogger, message: string = CHART_OMISSION_MESSAGE): (label: string, omissions: readonly ChartOmission[]) => Promise<void> {
  let last = "";
  return (label, omissions) => {
    const key = JSON.stringify([label, omissions]);
    if (key === last) return Promise.resolve();
    last = key;
    return logOmissions(kind, label, omissions, logger, message);
  };
}

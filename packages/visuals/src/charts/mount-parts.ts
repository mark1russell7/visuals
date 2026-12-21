/**
 * The shared parts of the mount functions: the input of a mount, the mounted chart, the theme and the read of the rows.
 *
 * A host gives the rows of a block to a mount function. The rows are data of a shape after its check.
 * A mount function reads each row all the same, so a wrong row gives a log record and no error.
 */
import { fieldOf } from "@mark1russell7/optional/read";
import type { ChartLogger } from "./log.ts";
import type { ChartOmission } from "./parts.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** The theme that a host of components gives to a chart. */
export type ChartTheme = "light" | "dark";

/**
 * The input of a mount function: the props and the rows of a block of a page, and the parts of the host.
 * `emit` gets each event of the chart. The record of the chart names each event and the schema of its payload.
 */
export interface ChartMountInput<Props, Rows, Emit = (event: never, payload: never) => void> {
  readonly props?: Props | null | undefined;
  readonly rows?: Rows | null | undefined;
  readonly emit?: Emit | undefined;
  /** The theme of the chart. With no theme, the colors follow the property `color-scheme` of the page. */
  readonly theme?: ChartTheme | undefined;
  /** The logger of the warnings about rows that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** A chart that a host of components put in its page. */
export interface ChartMount<Rows, Props> {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: Rows | null | undefined, props?: Props | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

/** This function gives the element of a chart the theme of the host. The style sheet of the charts reads the attribute. */
export function themed(element: Element, theme: ChartTheme | undefined): void {
  if (theme === "light" || theme === "dark") element.setAttribute("data-theme", theme);
}

/** The rows of one part of the data, and the fault of a part that is not a list. */
export interface MountRows {
  readonly list: readonly unknown[];
  readonly faults: readonly ChartOmission[];
}

/** This function gives the rows of a part of the data of a shape. Data that is absent gives no row and no fault. */
export function partRows(rows: unknown, part: string): MountRows {
  if (rows === undefined || rows === null) return { list: [], faults: [] };
  const list = fieldOf(rows, part);
  if (Array.isArray(list)) return { list, faults: [] };
  return { list: [], faults: [{ part, message: `${part} is not a list of rows` }] };
}

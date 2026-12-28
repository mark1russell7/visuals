/** The telemetry of a tower that a person opens or closes: one span, one count, and one error record for a change that fails. */
import { errorType, safe, type ChartAttributes, type ChartTelemetry } from "../charts/telemetry.ts";

/** The name of the span of one change of a tower. */
export const TOWER_SPAN = "visuals.tower.toggle";

/** The name of the count of the changes, by kind, state and type of error. */
export const TOWER_TOGGLES = "visuals.tower.toggles";

/** The body of the error record of a change that fails. */
export const TOWER_TOGGLE_MESSAGE = "The tower cannot open or close.";

/** The names of the attributes of a change of a tower. */
export const TOWER_ATTRIBUTES = {
  /** The id of the record of the scene, as on each signal of a scene. */
  kind: "visuals.chart.kind",
  /** The new state of the tower: `open` or `closed`. */
  state: "visuals.tower.state",
  /** The count of the edges of the run. Only the span has it. */
  edges: "visuals.tower.edges",
  error: "error.type",
} as const;

/** The logger of the towers. The logger of a scene fits. */
export interface TowerLogger {
  warn(message: string, attributes: Readonly<Record<string, string>>): void;
  error?(message: string, attributes: Readonly<Record<string, string>>): void;
}

/** The code of the status of a span with an error, as `SpanStatusCode.ERROR` of OpenTelemetry. */
const STATUS_ERROR = 2;

/**
 * This function gives the function that records each change of a tower around `run`. An error of `run` goes to the caller after its records.
 * With no telemetry and no logger, a change records nothing. No signal has the id of a run or of an edge.
 */
export function towerTelemetry(kind: string, telemetry: ChartTelemetry | undefined, logger: TowerLogger | undefined): (open: boolean, edges: number, run: () => void) => void {
  return (open, edges, run) => {
    const start: ChartAttributes = { [TOWER_ATTRIBUTES.kind]: kind, [TOWER_ATTRIBUTES.state]: open ? "open" : "closed" };
    const span = safe(() => telemetry?.tracer?.startSpan(TOWER_SPAN, { attributes: { ...start, [TOWER_ATTRIBUTES.edges]: edges } }));
    let point = start;
    try {
      run();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      point = { ...start, [TOWER_ATTRIBUTES.error]: errorType(error) };
      safe(() => {
        span?.recordException(error instanceof Error ? error : message);
        span?.setStatus({ code: STATUS_ERROR, message });
        span?.setAttributes(point);
      });
      const attributes = { [TOWER_ATTRIBUTES.kind]: kind, [TOWER_ATTRIBUTES.error]: errorType(error), "exception.message": message };
      safe(() => (logger?.error === undefined ? logger?.warn(TOWER_TOGGLE_MESSAGE, attributes) : logger.error(TOWER_TOGGLE_MESSAGE, attributes)));
      throw error;
    } finally {
      safe(() => telemetry?.meter?.createCounter(TOWER_TOGGLES, { unit: "{toggle}", description: "The changes of a tower of edges, by kind, state and type of error" }).add(1, point));
      safe(() => span?.end());
    }
  };
}

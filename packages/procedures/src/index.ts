/**
 * The data of the charts of `@mark1russell7/visuals` as procedures: `charts.table`, `charts.line`, `charts.lanes`, `charts.rollout`, `charts.dag` and `charts.dagSpread`. Each call has a span, metrics and a log record.
 * The import registers nothing: a host gives `chartsModule` to its registry.
 */
export { chartsModule, registerChartsProcedures } from "./module.ts";
export { chartsDag, chartsDagSpread, chartsLanes, chartsLine, chartsProcedures, chartsRollout, chartsTable } from "./procedures.ts";
export type { DagInput, DagOutput, DagSpreadInput, DagSpreadOutput, LanesInput, LanesOutput, LanesOutputBar, LineInput, LineOutput, RolloutInput, RolloutOutput, TableInput } from "./schemas.ts";
export { CHARTS_METRICS, CHARTS_SCOPE, PROCEDURE_ATTRIBUTE } from "./telemetry.ts";

/**
 * The data of the charts of `@mark1russell7/visuals` as procedures: `charts.table`, `charts.line`, `charts.lanes`, `charts.heat`, `charts.rollout`, `charts.dag`, `charts.dagSpread` and `charts.flow`. Each call has a span, metrics and a log record.
 * The import registers nothing: a host gives `chartsModule` to its registry.
 */
export { chartsModule, registerChartsProcedures } from "./module.ts";
export { chartsDag, chartsDagSpread, chartsFlow, chartsHeat, chartsLanes, chartsLine, chartsProcedures, chartsRollout, chartsTable } from "./procedures.ts";
export type { DagInput, DagOutput, DagSpreadInput, DagSpreadOutput, FlowInput, FlowOutput, HeatInput, HeatOutput, HeatOutputCell, LanesInput, LanesOutput, LanesOutputBar, LineInput, LineOutput, RolloutInput, RolloutOutput, TableInput } from "./schemas.ts";
export { FLOW_MAX_LINKS } from "./schemas.ts";
export { CHARTS_METRICS, CHARTS_SCOPE, PROCEDURE_ATTRIBUTE } from "./telemetry.ts";

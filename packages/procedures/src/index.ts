/**
 * The data of the charts of `@mark1russell7/visuals` as procedures: `charts.table`, `charts.line`, `charts.lanes`, `charts.fan`, `charts.queue`, `charts.heat`, `charts.rollout`, `charts.dag`, `charts.dagSpread`, `charts.flow`, `charts.held`, `charts.fit` and `charts.window`. Each call has a span, metrics and a log record.
 * The import registers nothing: a host gives `chartsModule` to its registry.
 */
export { chartsModule, registerChartsProcedures } from "./module.ts";
export { chartsDag, chartsDagSpread, chartsFan, chartsFit, chartsFlow, chartsHeat, chartsHeld, chartsLanes, chartsLine, chartsProcedures, chartsQueue, chartsRollout, chartsTable, chartsWindow } from "./procedures.ts";
export type { FitFault, FitInput, FitOutput, HeldInput, HeldOutput, DagInput, DagOutput, DagSpreadInput, DagSpreadOutput, FanInput, FanOutput, FlowInput, FlowOutput, HeatInput, HeatOutput, HeatOutputCell, LanesInput, LanesOutput, LanesOutputBar, LineInput, LineOutput, PictureSize, QueueInput, QueueOutput, RolloutInput, RolloutOutput, TableInput, WindowFault, WindowInput, WindowOutput } from "./schemas.ts";
export { FLOW_MAX_LINKS } from "./schemas.ts";
export { CHARTS_METRICS, CHARTS_SCOPE, PROCEDURE_ATTRIBUTE } from "./telemetry.ts";

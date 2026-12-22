/**
 * The data of the charts of `@mark1russell7/visuals` as procedures: `charts.table`, `charts.line`, `charts.lanes`, `charts.workLanes`, `charts.fan`, `charts.queue`, `charts.heat`, `charts.rollout`, `charts.dag`, `charts.dagSpread`, `charts.dots`, `charts.flow`, `charts.held`, `charts.fit` and `charts.window`. Each call has a span, metrics and a log record.
 * The procedures `capacity.check`, `capacity.picture` and `capacity.text` do the same for the capacity marks.
 * The import registers nothing: a host gives `chartsModule` to its registry.
 */
export { chartsModule, registerChartsProcedures } from "./module.ts";
export { capacityCheck, capacityPicture, capacityProcedures, capacityTexts } from "./capacity.ts";
export {
  CAPACITY_MAX_MARKS,
  CAPACITY_MAX_PICTURES,
  type CapacityCheckInput,
  type CapacityCheckOutput,
  type CapacityMarkPicture,
  type CapacityMarkText,
  type CapacityPictureInput,
  type CapacityPictureOutput,
  type CapacityTextInput,
  type CapacityTextOutput,
} from "./capacity-schemas.ts";
export { chartsDag, chartsDagSpread, chartsDots, chartsFan, chartsFit, chartsFlow, chartsHeat, chartsHeld, chartsLanes, chartsLine, chartsProcedures, chartsQueue, chartsRollout, chartsTable, chartsWindow, chartsWorkLanes } from "./procedures.ts";
export type { FitFault, FitInput, FitOutput, HeldInput, HeldOutput, DagInput, DagOutput, DagSpreadInput, DagSpreadOutput, DotsInput, DotsOutput, FanInput, FanOutput, FlowInput, FlowOutput, HeatInput, HeatOutput, HeatOutputCell, LanesInput, LanesOutput, LanesOutputBar, LineInput, LineOutput, PictureSize, QueueInput, QueueOutput, RolloutInput, RolloutOutput, TableInput, WindowFault, WindowInput, WindowOutput, WorkLanesInput, WorkLanesOutput, WorkLanesOutputLane } from "./schemas.ts";
export { FLOW_MAX_LINKS } from "./schemas.ts";
export { CHARTS_METRICS, CHARTS_SCOPE, PROCEDURE_ATTRIBUTE } from "./telemetry.ts";

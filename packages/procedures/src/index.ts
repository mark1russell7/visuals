/**
 * The data of the charts of `@mark1russell7/visuals` as procedures: `charts.table` and `charts.line`. Each call has a span, metrics and a log record.
 * The import registers nothing: a host gives `chartsModule` to its registry.
 */
export { chartsModule, registerChartsProcedures } from "./module.ts";
export { chartsLine, chartsProcedures, chartsTable } from "./procedures.ts";
export type { LineInput, LineOutput, TableInput } from "./schemas.ts";
export { CHARTS_METRICS, CHARTS_SCOPE, PROCEDURE_ATTRIBUTE } from "./telemetry.ts";

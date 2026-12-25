// The entry `./charts/table`: the data of each shape as a table, and no chart. A page shows it as the table view of a chart, or in the place of a chart that cannot draw.
export {
  SHAPE_TABLES,
  SHAPE_TABLE_FAULT_CODES,
  isShapeLink,
  shapeCellText,
  shapeLinkHref,
  shapeLinkOf,
  shapeTableGaps,
  tableOf,
  type ShapeCell,
  type ShapeLink,
  type ShapePoint,
  type ShapeRecord,
  type ShapeTable,
  type ShapeTableColumn,
  type ShapeTableFault,
  type ShapeTableFaultCode,
  type ShapeTableField,
  type ShapeTableKind,
  type ShapeTablePart,
  type ShapeTablePartSpec,
  type ShapeTableSpec,
} from "./shape-table-model.ts";
export { nextShapeTableSort, shapeTableRows, type ShapeTableOrder, type ShapeTableSort } from "./shape-table-order.ts";
export { SHAPE_TABLE_WORDS, createShapeTable, type ShapeTableCell, type ShapeTableLook, type ShapeTableNarrow, type ShapeTableOptions, type ShapeTableRow, type ShapeTableView, type ShapeTableWords } from "./shape-table-view.ts";
export { SELECTION_WORDS, createSelection, type ChartSelection, type Selection, type SelectionWords } from "./selection.ts";
export { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_RENDER_SPAN, CHART_SCOPE, type ChartAttributes, type ChartCounter, type ChartHistogram, type ChartMeter, type ChartMetricOptions, type ChartRenderCause, type ChartSpan, type ChartTelemetry, type ChartTracer } from "./telemetry.ts";
export { mountTable, type TableMount, type TableMountInput, type TableProps, type TableRows } from "./table-mount.ts";

import { omissionLog } from "./log.ts";
import { themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import { createShapeTable } from "./shape-table-view.ts";

/** The rows of the table: data of the shape `table`. Each row is a record with any fields. */
export interface TableRows {
  readonly rows: readonly Readonly<Record<string, unknown>>[];
}

/** The props of the table in a page document. Each prop is optional, and `TABLE_RECORD` has their JSON Schema. */
export interface TableProps {
  /** The name of the table for a person who does not see it. */
  readonly label?: string | undefined;
}

/** The input of `mountTable`. The table has no event. */
export type TableMountInput = ChartMountInput<TableProps, TableRows>;

/** A table that a host of components put in its page. */
export type TableMount = ChartMount<TableRows, TableProps>;

const NO_DATA: TableRows = { rows: [] };

/**
 * This function puts the table of records in an element for a host of components. `TABLE_RECORD` names this function as the live component.
 * The colors follow the property `color-scheme` of the page.
 */
export function mountTable(element: HTMLElement, input: TableMountInput): TableMount {
  const { theme, telemetry, logger } = input;
  const log = omissionLog("table", logger);
  const labelOf = (props: TableProps | null | undefined): string => props?.label ?? "The records";
  const view = createShapeTable(element, { shape: "table", data: input.rows ?? NO_DATA, label: labelOf(input.props), telemetry });
  themed(view.element, theme);
  void log(labelOf(input.props), view.table().faults);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      view.setData(rows ?? NO_DATA, { label: labelOf(props) });
      void log(labelOf(props), view.table().faults);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

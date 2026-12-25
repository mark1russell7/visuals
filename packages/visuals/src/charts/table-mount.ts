import { omissionLog } from "./log.ts";
import { themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import { createShapeTable, type ShapeTableNarrow, type ShapeTableView } from "./shape-table-view.ts";

/** The rows of the table: data of the shape `table`. Each row is a record with any fields. */
export interface TableRows {
  readonly rows: readonly Readonly<Record<string, unknown>>[];
}

/** The props of the table in a page document. Each prop is optional, and `TABLE_RECORD` has their JSON Schema. */
export interface TableProps {
  /** The name of the table for a person who does not see it. */
  readonly label?: string | undefined;
  /** With `true`, the head of each column is a button that sorts the rows. */
  readonly sortable?: boolean | undefined;
  /** With `true`, a field above the table keeps only the rows with each word of the field. */
  readonly filterable?: boolean | undefined;
  /** The layout in a narrow box. With `cards`, each row is a card with the name of each column. The default is `scroll`. */
  readonly narrow?: ShapeTableNarrow | undefined;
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
  const toolsOf = (props: TableProps | null | undefined) => ({ sortable: props?.sortable === true, filterable: props?.filterable === true, narrow: props?.narrow ?? "scroll" });
  const make = (rows: TableRows, props: TableProps | null | undefined): ShapeTableView => {
    const made = createShapeTable(element, { shape: "table", data: rows, label: labelOf(props), telemetry, ...toolsOf(props) });
    themed(made.element, theme);
    return made;
  };
  let tools = toolsOf(input.props);
  let view = make(input.rows ?? NO_DATA, input.props);
  void log(labelOf(input.props), view.table().faults);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      const next = toolsOf(props);
      if (next.sortable === tools.sortable && next.filterable === tools.filterable && next.narrow === tools.narrow) view.setData(rows ?? NO_DATA, { label: labelOf(props) });
      else {
        // The buttons, the field and the layout are parts of the view from its start, so a change of these props makes a new view.
        tools = next;
        view.dispose();
        view = make(rows ?? NO_DATA, props);
      }
      void log(labelOf(props), view.table().faults);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

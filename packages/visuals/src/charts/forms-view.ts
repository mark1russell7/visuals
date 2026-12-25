import { chartElements, setAttribute as set } from "./dom.ts";
import { tableSelection } from "./linked-marks.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import { SHAPE_TABLES } from "./shape-table-model.ts";
import { createShapeTable, type ShapeTableOptions, type ShapeTableView } from "./shape-table-view.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** A form of the data of a chart: its picture, or its table. */
export type ChartForm = "chart" | "table";

/** The words of the switch between the chart and its table. A page in a different language gives its own words. */
export interface FormsWords {
  readonly chart: string;
  readonly table: string;
  /** The name of the switch for a person who does not see it. */
  readonly group: (label: string) => string;
}

/** The English words of the switch. */
export const FORMS_WORDS: FormsWords = { chart: "Chart", table: "Table", group: (label) => `The form of ${label}` };

/** The part of the input of a mount function that the table also uses. */
export interface ChartFormsInput<Rows, Props> {
  readonly rows?: Rows | null | undefined;
  readonly props?: Props | null | undefined;
  readonly logger?: ChartLogger | undefined;
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The options of a chart with its table. */
export interface ChartFormsOptions<Rows, Props, Input extends ChartFormsInput<Rows, Props>> {
  /** The mount function of the chart, for example `mountHeat` of `./charts/heat`. */
  readonly mount: (element: HTMLElement, input: Input) => { update(rows: Rows | null | undefined, props?: Props | null): void; destroy(): void };
  /** The input of the mount function. The table gets its rows, its logger, its telemetry and its selection. */
  readonly input: Input;
  /** The id of the shape of the rows: a key of `SHAPE_TABLES`, or a shape that `read` knows. */
  readonly shape: string;
  /** The first form. The default is `chart`. */
  readonly form?: ChartForm | undefined;
  /** The name of the table for a person who does not see it. The default is the prop `label` of the chart, or the title of the shape. */
  readonly label?: string | undefined;
  /** The text of a cell of the table, as `cell` of `createShapeTable`. */
  readonly cell?: ShapeTableOptions["cell"];
  /** The content of a cell of the table, as `content` of `createShapeTable`. */
  readonly content?: ShapeTableOptions["content"];
  /** The layout of the table in a narrow box, as `narrow` of `createShapeTable`. */
  readonly narrow?: ShapeTableOptions["narrow"];
  /** The tables of a shape that is not in the registry of splay, as `read` of `createShapeTable`. The table of such a shape has no selection. */
  readonly read?: ShapeTableOptions["read"];
  readonly words?: Partial<FormsWords> | undefined;
  /** This function starts after a person changes the form. A page can keep the choice of the person. */
  readonly onForm?: ((form: ChartForm) => void) | undefined;
}

/** A chart and its table in a page. */
export interface ChartForms<Rows, Props> {
  /** The element with the switch, the chart and the table. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the form that the page shows. */
  form(): ChartForm;
  /** This function sets the form from the page. It does not start `onForm`. */
  setForm(form: ChartForm): void;
  /** This function shows new rows and new props in the chart and in the table. */
  update(rows: Rows | null | undefined, props?: Props | null): void;
  /** This function removes the two forms from the page. */
  destroy(): void;
}

/** This function gives the prop `label` of a chart. */
const labelOf = (props: unknown): string | undefined => {
  const label = (props as { readonly label?: unknown } | null | undefined)?.label;
  return typeof label === "string" && label !== "" ? label : undefined;
};

/**
 * This function puts a chart in a container of a page, with a switch to the table of the same rows. The table sorts by each column and filters its rows.
 * It works with the mount function of each chart, so each chart has the same form for a person who does not see the picture.
 *
 * The chart and the table share the selection of the input. The table gets its rows when a person first asks for it. It keeps its sort and its filter after a change of the form.
 * The style sheet `@mark1russell7/visuals/charts.css` draws the switch. The view writes no inline style and no HTML from the data.
 */
export function mountForms<Rows, Props, Input extends ChartFormsInput<Rows, Props>>(container: HTMLElement, options: ChartFormsOptions<Rows, Props, Input>): ChartForms<Rows, Props> {
  const { make } = chartElements(container.ownerDocument);
  const { input, shape } = options;
  const words: FormsWords = { ...FORMS_WORDS, ...options.words };
  const log = omissionLog("forms", input.logger, CHART_FAULT_MESSAGE);
  // Each chart names the type of its rows, and the table reads the rows by their index. So only the function of the page knows the type.
  const selection = (input as { readonly selection?: ChartSelection<unknown> | undefined }).selection;
  let { rows, props } = input;
  let form: ChartForm = options.form ?? "chart";
  let table: ShapeTableView | undefined;
  let on = true;

  const element = make("div", "visuals-chart visuals-forms");
  const bar = make("div", "visuals-forms-switch");
  bar.setAttribute("role", "group");
  const boxes: Readonly<Record<ChartForm, HTMLElement>> = { chart: make("div", "visuals-forms-chart"), table: make("div", "visuals-forms-table") };
  const buttonOf = (one: ChartForm): HTMLButtonElement => {
    const button = make("button", "visuals-forms-button");
    button.type = "button";
    button.textContent = words[one];
    button.addEventListener("click", () => {
      if (one === form) return;
      show(one);
      options.onForm?.(one);
    });
    return button;
  };
  const buttons: Readonly<Record<ChartForm, HTMLButtonElement>> = { chart: buttonOf("chart"), table: buttonOf("table") };
  bar.append(buttons.chart, buttons.table);
  element.append(bar, boxes.chart, boxes.table);

  const label = (): string => options.label ?? labelOf(props) ?? SHAPE_TABLES[shape]?.title ?? shape;
  /** The part of the table with the rows of the chart. A graph also has a part with its edges, and an edge is no row of the chart. */
  const main = SHAPE_TABLES[shape]?.parts[0]?.name;
  const mainRows = (): readonly unknown[] => {
    const list = main === undefined ? undefined : (rows as Readonly<Record<string, unknown>> | null | undefined)?.[main];
    return Array.isArray(list) ? list : [];
  };

  /** This function gives the table the last rows. A chart with no rows has an empty table, not a fault. */
  function fill(): void {
    const data: unknown = rows ?? (main === undefined ? {} : { [main]: [] });
    if (table === undefined) {
      table = createShapeTable(boxes.table, {
        shape,
        data,
        label: label(),
        cell: options.cell,
        content: options.content,
        narrow: options.narrow,
        read: options.read,
        sortable: true,
        filterable: true,
        telemetry: input.telemetry,
        selection: tableSelection(selection, mainRows, main),
      });
    } else table.setData(data, { label: label() });
    void log(label(), table.table().faults.map(({ part, message }) => ({ part, message })));
  }

  /** This function shows one of the two forms. */
  function show(next: ChartForm): void {
    form = next;
    if (form === "table") fill();
    set(element, "data-form", form);
    set(bar, "aria-label", words.group(label()));
    for (const one of ["chart", "table"] as const) {
      boxes[one].hidden = one !== form;
      set(buttons[one], "aria-pressed", String(one === form));
    }
  }

  // The elements are in the page before the chart starts, so the chart gets its size.
  container.append(element);
  const chart = options.mount(boxes.chart, input);
  show(form);

  return {
    element,
    form: () => form,
    setForm(next): void {
      if (on && next !== form) show(next);
    },
    update(nextRows, nextProps): void {
      if (!on) return;
      rows = nextRows;
      props = nextProps;
      chart.update(rows, props);
      show(form);
    },
    destroy(): void {
      if (!on) return;
      on = false;
      chart.destroy();
      table?.dispose();
      element.remove();
    },
  };
}

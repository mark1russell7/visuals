import type { Lanes } from "./lanes-model.ts";
import { lanesOfSpans, type SpanLanes, type SpanRow, type SpanLanesOptions, type SpanRows } from "./lanes-shape.ts";
import { createLanes } from "./lanes-view.ts";
import { tableSelection } from "./linked-marks.ts";
import { CHART_FALLBACK_MESSAGE, NO_CHART_LOGGER, omissionLog, type ChartLogger } from "./log.ts";
import type { ChartOmission } from "./parts.ts";
import type { ChartSelection } from "./selection.ts";
import type { ShapeTableView } from "./shape-table-view.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/**
 * The largest count of lanes that `mountLanes` draws. A picture with more lanes has lanes that are too low to read.
 * Then the mount shows the table of the spans.
 */
export const LANES_MOUNT_LIMIT = 24;

/** The props of the lanes chart in a page document. Each prop is optional, and `LANES_RECORD` has their JSON Schema. */
export interface LanesProps extends SpanLanesOptions {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
}

/** The payload of the event `pick` of a lanes chart. */
export interface LanesPicked {
  /** The index of the row of the chosen span in `spans`, or `null` when a person leaves the chart. */
  readonly row: number | null;
  /** The lane of the chosen span, or `null` when a person leaves the chart. */
  readonly lane: string | null;
}

/** The input of `mountLanes`: the props and the rows of a block of a page, and the function that gets the events. */
export interface LanesMountInput {
  readonly props?: LanesProps | null | undefined;
  /** The rows: data of the shape `lanes` after its check. */
  readonly rows?: SpanRows | null | undefined;
  /** This function gets each event of the chart. The event `pick` comes when a person chooses a bar or leaves the chart. */
  readonly emit?: ((event: "pick", payload: LanesPicked) => void) | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page, for a span and the metrics of each render of the chart and of its table. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The selection that the chart shares with other viewers of the page. */
  readonly selection?: ChartSelection<SpanRow> | undefined;
}

/** A lanes chart that a host of components put in its page. */
export interface LanesMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: SpanRows | null | undefined, props?: LanesProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

const NO_DATA: SpanRows = { spans: [] };
const NO_LANES: Lanes = { lanes: [] };
const NO_CHART: SpanLanes = { lanes: NO_LANES, rows: [] };
const NO_BAR: LanesPicked = { row: null, lane: null };

/**
 * This function puts the lanes of the data of the shape `lanes` in an element for a host of components.
 * `LANES_RECORD` names this function as the live component. The times are in UTC.
 *
 * A chart that cannot draw its data shows the table of the shape, so a person still gets each row.
 * That occurs for a row with a fault and for more lanes than `LANES_MOUNT_LIMIT`. The logger gets one warning.
 */
export function mountLanes(element: HTMLElement, input: LanesMountInput): LanesMount {
  const { emit, telemetry, selection } = input;
  const log = omissionLog("lanes", input.logger, CHART_FALLBACK_MESSAGE);
  let data = NO_DATA;
  let shown = NO_CHART;
  let table: ShapeTableView | undefined;
  /** The number of the last data. A table that loads for older data does not show. */
  let turn = 0;
  let gone = false;

  const view = createLanes(element, {
    label: "Spans of time",
    lanes: NO_LANES,
    telemetry,
    // The mount logs the faults of the rows and of the chart together.
    logger: NO_CHART_LOGGER,
    // Each bar has the size 1, so the readout and the text of the slider tell only its name.
    words: { item: (name) => name },
    // The bars go by lane, and the rows have the sequence of the page. So the index of a bar gives its row.
    selection: selection && {
      ...selection,
      keys: (_, index) => {
        const row = shown.rows[index] ?? -1;
        const span = data.spans[row];
        return span === undefined ? [] : selection.keys(span, row);
      },
    },
    onBar: (index) => {
      const row = index === undefined ? undefined : shown.rows[index];
      const span = row === undefined ? undefined : data.spans[row];
      emit?.("pick", row === undefined || span === undefined ? NO_BAR : { row, lane: span.lane });
    },
  });

  /** This function shows the table of the spans after the chart, or removes it. */
  async function fallBack(label: string, faults: readonly ChartOmission[]): Promise<void> {
    const at = ++turn;
    if (faults.length === 0) {
      table?.dispose();
      table = undefined;
      return;
    }
    // A page loads the code of the table only for a chart that cannot draw.
    const { createShapeTable } = await import("./shape-table-view.ts");
    if (at !== turn || gone) return;
    if (table === undefined) table = createShapeTable(element, { shape: "lanes", data, label, telemetry, selection: tableSelection(selection, () => data.spans) });
    else table.setData(data, { label });
  }

  function show(rows: SpanRows | null | undefined, props: LanesProps | null | undefined): void {
    data = rows ?? NO_DATA;
    const label = props?.label ?? "Spans of time";
    const listed = Array.isArray(data.spans);
    const next = listed ? lanesOfSpans(data, props ?? {}) : NO_CHART;
    const count = next.lanes.lanes.length;
    const crowded = count > LANES_MOUNT_LIMIT;
    shown = crowded ? NO_CHART : next;
    view.setLanes(shown.lanes, { label });
    // With no picture, the chart has only its text "no data", and that text is not correct for data that has rows.
    view.element.hidden = !listed || crowded;
    const faults: readonly ChartOmission[] = !listed
      ? [{ part: "spans", message: "spans is not an array of rows" }]
      : crowded
        ? [{ part: "spans", message: `the data has ${String(count)} lanes, and the chart draws ${String(LANES_MOUNT_LIMIT)} or fewer` }]
        : view.faults();
    void log(label, faults);
    fallBack(label, faults).catch((error: unknown) => {
      // The load of the code of the table did not end. The chart keeps the text of its fault.
      view.element.hidden = false;
      void log(label, [{ part: "table", message: String(error) }]);
    });
  }

  show(input.rows, input.props);

  return {
    update(rows, props): void {
      show(rows, props);
    },
    destroy(): void {
      if (gone) return;
      gone = true;
      table?.dispose();
      view.dispose();
    },
  };
}

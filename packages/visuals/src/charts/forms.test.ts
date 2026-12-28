import { checkShape, SHAPES } from "@mark1russell7/splay/shapes";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterAll, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import {
  DAG_RECORD,
  DOTS_RECORD,
  FAN_RECORD,
  FLOW_RECORD,
  GRAPH_RECORD,
  HEAT_RECORD,
  LANES_RECORD,
  LENSES_RECORD,
  QUEUE_RECORD,
  RANGES_RECORD,
  ROLLOUT_RECORD,
  STEPPER_RECORD,
  TREE_RECORD,
} from "./catalog.ts";
import { mountDag } from "./dag.ts";
import { mountDots } from "./dots.ts";
import { mountFan } from "./fan.ts";
import { mountFlow } from "./flow.ts";
import { mountForms, type ChartForm, type ChartFormsOptions } from "./forms.ts";
import { mountGraph, mountTree } from "./graph.ts";
import { mountHeat } from "./heat.ts";
import { mountLanes } from "./lanes.ts";
import { mountLensBar } from "./lenses.ts";
import { CHART_LOG_ATTRIBUTES } from "./log.ts";
import { chartTelemetry } from "./otel.ts";
import { mountQueue } from "./queue.ts";
import { mountRanges } from "./ranges.ts";
import { mountRollout } from "./rollout.ts";
import { createSelection } from "./selection.ts";
import { mountStepper } from "./stepper.ts";
import { CHART_RENDER_SPAN } from "./telemetry.ts";
import { SHAPE_TABLES } from "./table.ts";

const capture = captureTelemetry();
const unregister = capture.register();
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

const CELLS = [
  { row: "Red", column: "m1", value: 30 },
  { row: "Blue", column: "m2", value: 12 },
  { row: "Red", column: "m2", value: 48 },
];
type HeatInput = Parameters<typeof mountHeat>[1];
type HeatOptions = ChartFormsOptions<NonNullable<HeatInput["rows"]>, NonNullable<HeatInput["props"]>, HeatInput>;

/** This function puts a heat map with its table in a new page. */
function start(input: HeatInput = {}, options: Partial<HeatOptions> = {}) {
  const host = fakeHost(640);
  const forms = mountForms(host as unknown as HTMLElement, { mount: mountHeat, shape: "matrix", input: { rows: { cells: CELLS }, props: { label: "Minutes" }, ...input }, ...options });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  const rows = (): readonly string[] => host.all("visuals-table-row").map((row) => row.children.map((cell) => (cell as FakeElement).textContent).join("|"));
  return { host, forms, one, rows, buttons: () => host.all("visuals-forms-button"), press: (form: ChartForm) => host.all("visuals-forms-button")[form === "chart" ? 0 : 1]!.dispatchEvent(new Event("click")) };
}

describe("mountForms", () => {
  it("shows the chart first, and the table of the same rows after a click", () => {
    const seen: ChartForm[] = [];
    const page = start({}, { onForm: (form) => void seen.push(form) });
    expect([page.forms.form(), page.one("visuals-forms-chart").hidden, page.one("visuals-forms-table").hidden]).toEqual(["chart", false, true]);
    expect(page.one("visuals-forms-switch").getAttribute("aria-label")).toBe("The form of Minutes");
    // A person who does not ask for the table does not pay for it.
    expect(page.host.all("visuals-table")).toEqual([]);
    page.press("table");
    expect([page.forms.form(), page.one("visuals-forms-chart").hidden, page.one("visuals-forms-table").hidden]).toEqual(["table", true, false]);
    expect(page.buttons().map((button) => [button.textContent, button.getAttribute("aria-pressed")])).toEqual([["Chart", "false"], ["Table", "true"]]);
    expect(page.rows()).toEqual(["Red|m1|30", "Blue|m2|12", "Red|m2|48"]);
    page.press("table");
    page.press("chart");
    expect(seen).toEqual(["table", "chart"]);
  });

  it("gives the content of the cells and the narrow layout to the table", () => {
    const made = fakeHost();
    made.className = "own";
    const { host, one, rows } = start({}, { form: "table", narrow: "cards", content: ({ value }) => (value === 30 ? (made as unknown as Node) : undefined) });
    expect(one("visuals-table").getAttribute("data-narrow")).toBe("cards");
    expect(host.all("own")).toEqual([made]);
    expect(rows()).toEqual(["Red|m1|", "Blue|m2|12", "Red|m2|48"]);
  });

  it("sorts and filters the table, and keeps both after a change of the form and of the rows", () => {
    const page = start({}, { form: "table" });
    page.host.all("visuals-table-sort")[2]!.dispatchEvent(new Event("click"));
    expect(page.rows()).toEqual(["Blue|m2|12", "Red|m1|30", "Red|m2|48"]);
    const field = page.one("visuals-table-filter");
    field.value = "red";
    field.dispatchEvent(new Event("input"));
    expect(page.rows()).toEqual(["Red|m1|30", "Red|m2|48"]);
    page.press("chart");
    page.forms.update({ cells: [...CELLS, { row: "Red", column: "m3", value: 5 }] }, { label: "New" });
    page.press("table");
    expect(page.rows()).toEqual(["Red|m3|5", "Red|m1|30", "Red|m2|48"]);
    expect(page.one("visuals-table").getAttribute("aria-label")).toBe("New");
  });

  it("does not start `onForm` for a change of the page, and does nothing after its end", () => {
    const onForm = vi.fn();
    const page = start({}, { onForm });
    page.forms.setForm("table");
    expect(page.rows()).toHaveLength(3);
    page.forms.destroy();
    page.forms.destroy();
    page.forms.setForm("chart");
    page.forms.update({ cells: [] });
    expect([page.forms.form(), page.host.children.length, onForm.mock.calls.length]).toEqual(["table", 0, 0]);
  });

  it("has one selection for the chart and the table, by the rows of the page", () => {
    const model = createSelection();
    const page = start({ selection: { model, keys: (cell) => [cell.row] } });
    page.press("table");
    const picked = (name: string): readonly (string | null)[] => page.host.all(name).map((mark) => mark.getAttribute("data-selected"));
    page.host.all("visuals-table-row")[1]!.dispatchEvent(Object.assign(new Event("click"), { shiftKey: false }));
    expect([...model.keys()]).toEqual(["Blue"]);
    // The cells go by row and by column: Red m1, Red m2, Blue m1 (no item) and Blue m2.
    expect(picked("visuals-heat-cell")).toEqual([null, null, null, "all"]);
    model.set(["Red"]);
    expect(picked("visuals-table-row")).toEqual(["all", null, "all"]);
  });

  it("shows an empty table for a chart with no rows", () => {
    const warn = vi.fn();
    const page = start({ rows: null, logger: { warn } }, { form: "table" });
    expect(page.rows()).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("records a render of the table, and a warning for a row that the table cannot read", async () => {
    const warn = vi.fn();
    const host = fakeHost(640);
    // The dot plot draws no picture of a row that is no record. The table shows each row that it can read.
    const rows = { values: [{ value: 4 }, null] } as never;
    const forms = mountForms(host as unknown as HTMLElement, { mount: mountDots, shape: "distribution", input: { rows, telemetry: chartTelemetry(), logger: { warn } } });
    const tables = async (): Promise<number> => (await capture.spans()).filter((span) => span.name === CHART_RENDER_SPAN && span.attributes["visuals.chart.kind"] === "table").length;
    expect(await tables()).toBe(0);
    forms.setForm("table");
    expect(await tables()).toBe(1);
    const told = (): readonly unknown[] => warn.mock.calls.map(([, attributes]) => [CHART_LOG_ATTRIBUTES.kind, CHART_LOG_ATTRIBUTES.part].map((name) => (attributes as Readonly<Record<string, unknown>>)[name]));
    expect(told()).toContainEqual(["forms", "values[1]"]);
  });
});

// The contract of the viewers of the data shapes: each viewer reads its rows from the registry of the shapes, and each has a table of the same rows.
const VIEWERS = [
  { record: DAG_RECORD, mount: mountDag },
  { record: DOTS_RECORD, mount: mountDots },
  { record: FAN_RECORD, mount: mountFan },
  { record: FLOW_RECORD, mount: mountFlow },
  { record: GRAPH_RECORD, mount: mountGraph },
  { record: HEAT_RECORD, mount: mountHeat },
  { record: LANES_RECORD, mount: mountLanes },
  { record: LENSES_RECORD, mount: mountLensBar },
  { record: QUEUE_RECORD, mount: mountQueue },
  { record: RANGES_RECORD, mount: mountRanges },
  { record: ROLLOUT_RECORD, mount: mountRollout },
  { record: STEPPER_RECORD, mount: mountStepper },
  { record: TREE_RECORD, mount: mountTree },
] as const;

describe.each(VIEWERS.map(({ record, mount }) => [record.id, record, mount] as const))("the viewer %s", (_id, record, mount) => {
  it("has a table with a row for each row of its data", () => {
    const { shape } = record.accepts[0]!;
    const main = SHAPE_TABLES[shape]!.parts[0]!.name;
    const host = fakeHost(640);
    const forms = mountForms(host as unknown as HTMLElement, { mount: mount as never, shape, form: "table", input: { rows: record.preview.rows, props: record.preview.props } as never });
    const count = (record.preview.rows as unknown as Readonly<Record<string, readonly unknown[]>>)[main]!.length;
    expect(count).toBeGreaterThan(0);
    expect(host.all("visuals-table-grid")[0]!.all("visuals-table-row")).toHaveLength(count);
    forms.destroy();
    expect(host.children).toEqual([]);
  });

  it("refuses rows of a form that only one page knows", () => {
    const { shape } = record.accepts[0]!;
    const known = SHAPES.find(({ id }) => id === shape)!;
    expect(checkShape(known, record.preview.rows).tag).toBe("ok");
    expect(checkShape(known, { snapshot: { runs: [1, 2, 3] } }).tag).toBe("err");
  });
});

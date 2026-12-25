/**
 * The mount functions of the charts of `catalog.ts` that came with the component records of the views: events, updates, texts, wrong rows and telemetry.
 */
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { CHIPS_RECORD, DAG_RECORD, DOTS_RECORD, FAN_RECORD, HELD_RECORD, QUEUE_RECORD, RANGES_RECORD, RHYTHM_RECORD, STEPPER_RECORD, TABLE_RECORD, WAVES_RECORD } from "./catalog.ts";
import { mountChips } from "./chips-mount.ts";
import { mountDag } from "./dag-mount.ts";
import { mountDots } from "./dots-mount.ts";
import { mountFan } from "./fan-mount.ts";
import { mountHeld } from "./held-mount.ts";
import { CHART_LOG_ATTRIBUTES, type ChartLogger } from "./log.ts";
import type { ChartMount, ChartMountInput } from "./mount-parts.ts";
import { chartTelemetry } from "./otel.ts";
import { mountQueue } from "./queue-mount.ts";
import { mountRanges } from "./ranges-mount.ts";
import { mountRhythm } from "./rhythm-mount.ts";
import { mountStepper } from "./stepper-mount.ts";
import { mountTable } from "./table-mount.ts";
import { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_RENDER_SPAN, CHART_SCOPE } from "./telemetry.ts";
import { mountWaves } from "./waves-mount.ts";

/** This function mounts a chart in a new page, and gives its parts, its events and its warnings. */
function mounted<Props, Rows, Emit>(
  mount: (element: HTMLElement, input: ChartMountInput<Props, Rows, Emit>) => ChartMount<Rows, Props>,
  input: { readonly props?: unknown; readonly rows?: unknown; readonly theme?: "light" | "dark"; readonly telemetry?: ChartMountInput<Props, Rows>["telemetry"] },
) {
  const host = fakeHost(390);
  const events: unknown[] = [];
  const warnings: string[] = [];
  const logger: ChartLogger = { warn: (_message, attributes) => void warnings.push(`${attributes[CHART_LOG_ATTRIBUTES.kind]!} ${attributes[CHART_LOG_ATTRIBUTES.part]!}`) };
  const emit = ((event: string, payload: unknown) => void events.push([event, payload])) as Emit;
  const chart = mount(host as unknown as HTMLElement, { ...(input as ChartMountInput<Props, Rows, Emit>), emit, logger });
  const all = (name: string): FakeElement[] => host.all(name);
  const one = (name: string): FakeElement => all(name)[0]!;
  const texts = (name: string): string[] => all(name).map((element) => element.textContent);
  /** This function moves a slider as an arrow key does. */
  const slide = (name: string, stop: number): void => {
    one(name).value = String(stop);
    one(name).dispatchEvent(new Event("input"));
  };
  return { host, chart, events, warnings, all, one, texts, slide };
}

// The player of the rhythms uses the pictures of the browser. These tests make no picture.
beforeAll(() => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterAll(() => void vi.unstubAllGlobals());

const click = (element: FakeElement): void => void element.dispatchEvent(new Event("click"));

describe("mountStepper", () => {
  it("lists each step, marks the step of the player, and emits each step after the first", () => {
    const { one, all, texts, events, chart } = mounted(mountStepper, { props: STEPPER_RECORD.preview.props, rows: STEPPER_RECORD.preview.rows, theme: "dark" });
    expect(texts("visuals-steps-title")).toEqual(["Merge the change", "Build the packages", "Publish to the registry"]);
    expect([one("visuals-steps").getAttribute("data-theme"), one("visuals-stepper-status").textContent, events]).toEqual(["dark", "Step 1 of 3", []]);
    click(one("visuals-stepper-step"));
    expect(all("visuals-steps-item").map((item) => item.getAttribute("aria-current"))).toEqual([null, "step", null]);
    expect(events).toEqual([["step", { index: 1, title: "Build the packages" }]]);
    // The same data keeps the place of the player.
    chart.update(STEPPER_RECORD.preview.rows, STEPPER_RECORD.preview.props);
    expect(one("visuals-stepper-status").textContent).toBe("Step 2 of 3");
    chart.update({ items: [{ title: "Only" }] });
    expect([texts("visuals-steps-title"), one("visuals-stepper-status").textContent]).toEqual([["Only"], "Step 1 of 1"]);
    expect(all("visuals-stepper")).toHaveLength(1);
  });
});

describe("mountDag", () => {
  it("shows the finish of each count of workers, and emits the count and the task that a person chooses", () => {
    const { texts, all, events, one } = mounted(mountDag, { props: DAG_RECORD.preview.props, rows: DAG_RECORD.preview.rows });
    expect(texts("visuals-dag-workers")).toEqual(["1 worker", "2 workers"]);
    expect(one("visuals-dag-path").textContent).toBe("Critical path: Build → Test");
    click(all("visuals-dag-row")[1]!);
    click(all("visuals-dag-task-name")[0]!);
    expect(events).toEqual([["workers", { workers: 2 }], ["task", { id: "build" }]]);
  });

  it("tells a loop of the tasks, and a page with no result has no data", () => {
    const { one, warnings, chart } = mounted(mountDag, { rows: DAG_RECORD.preview.rows });
    expect(one("visuals-dag").getAttribute("data-state")).toBe("empty");
    chart.update({ nodes: [{ id: "a" }], edges: [{ source: "a", target: "a" }] });
    expect(one("visuals-dag").getAttribute("data-state")).toBe("fault");
    expect(warnings).toEqual(["dag tasks"]);
  });
});

describe("mountQueue", () => {
  it("has a text of the queue, and emits the item that a person chooses", () => {
    const { one, slide, events, chart } = mounted(mountQueue, { props: QUEUE_RECORD.preview.props, rows: QUEUE_RECORD.preview.rows });
    expect(one("visuals-queue").getAttribute("aria-label")).toBe("The jobs that wait for memory");
    expect(one("visuals-queue-summary").textContent).toContain("3 waiting");
    slide("visuals-queue-range", 1);
    // The slider gives each item as a text to a screen reader.
    expect(one("visuals-queue-range").getAttribute("aria-valuetext")).toContain("Build the site");
    expect(events).toEqual([["pick", { index: 1, name: "Build the site" }]]);
    chart.update(null);
    expect([one("visuals-queue").getAttribute("data-state"), one("visuals-queue").getAttribute("aria-label")]).toEqual(["empty", "The items that wait"]);
  });
});

describe("mountFan", () => {
  it("makes the quantiles and the lines from the series, with a table of the values", () => {
    const { one, all, slide, events } = mounted(mountFan, { props: FAN_RECORD.preview.props, rows: FAN_RECORD.preview.rows });
    expect(one("visuals-fan").getAttribute("data-state")).toBe("ready");
    const rows = all("visuals-fan-table-row").map((row) => row.all("visuals-fan-table-cell").map((cell) => cell.textContent));
    expect(rows[0]).toEqual(["Step", "p10", "Median", "p90", "Real"]);
    expect(rows[2]).toEqual(["Dec 5, 2026, 09:05 UTC", "2", "5", "8", "6"]);
    slide("visuals-fan-range", 1);
    expect(events).toEqual([["pick", { time: Date.parse("2026-12-05T09:05:00Z") }]]);
  });

  it("tells a fan that lacks a quantile at one time, with no table", () => {
    const { one, all, warnings } = mounted(mountFan, {
      rows: { points: [{ time: 0, value: 1, series: "p10" }, { time: 0, value: 2, series: "p50" }, { time: 0, value: 3, series: "p90" }, { time: 1, value: 2, series: "p50" }] },
    });
    expect(one("visuals-fan").getAttribute("data-state")).toBe("fault");
    expect(all("visuals-fan-table-row")).toEqual([]);
    expect(warnings).toEqual(["fan steps[1].values"]);
  });
});

describe("mountHeld", () => {
  it("gives one bar for each figure, with its name and a text of its values", () => {
    const { texts, chart } = mounted(mountHeld, { props: HELD_RECORD.preview.props, rows: HELD_RECORD.preview.rows });
    expect(texts("visuals-helds-name")).toEqual(["Water", "Food"]);
    expect(texts("visuals-held-text")).toEqual(["9 days of 14 days, up to 12 days, 5 days short", "20 days of 14 days, 6 days spare"]);
    // A prop that the new props do not have gets its default again: the rows have no need.
    chart.update(HELD_RECORD.preview.rows, {});
    expect(texts("visuals-held-text")[0]).toMatch(/^The bar has no picture: need/);
  });
});

describe("mountRanges", () => {
  it("gives one card for each option, with a text of the cards, and emits the id of the chosen card", () => {
    const { texts, one, slide, events } = mounted(mountRanges, { props: RANGES_RECORD.preview.props, rows: RANGES_RECORD.preview.rows });
    expect(texts("visuals-ranges-name")).toEqual(["High", "Low"]);
    expect(one("visuals-ranges-summary").textContent).toContain("22 min");
    // The slider gives each card as a text to a screen reader, with the recommended choice.
    expect(one("visuals-ranges-range").getAttribute("aria-valuetext")).toContain("Recommended");
    slide("visuals-ranges-range", 1);
    expect(one("visuals-ranges-range").getAttribute("aria-valuetext")).toContain("61 min");
    expect(events).toEqual([["pick", { id: "low" }]]);
  });

  it("gives a log axis to each measure that the prop log names, and new props set it again", () => {
    const { rows } = RANGES_RECORD.preview;
    const { texts, chart } = mounted(mountRanges, { props: { log: ["Wait"] }, rows });
    expect(texts("visuals-ranges-measure").slice(0, 2)).toEqual(["Wait (log)", "Run"]);
    chart.update(rows, { log: ["Run"] });
    expect(texts("visuals-ranges-measure").slice(0, 2)).toEqual(["Wait", "Run (log)"]);
  });
});

describe("mountTable", () => {
  it("shows the records as a table, and new rows", () => {
    const { texts, chart, one } = mounted(mountTable, { props: TABLE_RECORD.preview.props, rows: TABLE_RECORD.preview.rows });
    expect(texts("visuals-table-cell")).toEqual(["3", "true", "7", "false"]);
    chart.update(null);
    expect(one("visuals-table").getAttribute("data-state")).toBe("empty");
  });

  it("has the buttons of the sort and the field of the filter only with their props", () => {
    const { rows } = TABLE_RECORD.preview;
    const { all, texts, chart, one } = mounted(mountTable, { props: { sortable: true, filterable: true }, rows, theme: "dark" });
    expect([all("visuals-table-sort"), all("visuals-table-filter")].map((parts) => parts.length)).toEqual([3, 1]);
    // The second use of the button puts the largest value first, and new rows keep that sort.
    click(all("visuals-table-sort")[1]!);
    click(all("visuals-table-sort")[1]!);
    expect(texts("visuals-table-cell")).toEqual(["7", "false", "3", "true"]);
    chart.update({ rows: [...rows.rows, { job: "Lint", minutes: 9, passed: true }] }, { sortable: true, filterable: true });
    expect(texts("visuals-table-cell")).toEqual(["9", "true", "7", "false", "3", "true"]);
    // Props with no sort and no filter make the plain table again, with the same theme.
    chart.update(rows, { label: "The builds" });
    expect([all("visuals-table-sort"), all("visuals-table-filter"), all("visuals-table")].map((parts) => parts.length)).toEqual([0, 0, 1]);
    expect([one("visuals-table").getAttribute("aria-label"), one("visuals-table").getAttribute("data-theme")]).toEqual(["The builds", "dark"]);
    expect(texts("visuals-table-cell")).toEqual(["3", "true", "7", "false"]);
    chart.destroy();
    expect(all("visuals-table")).toEqual([]);
  });
});

describe("mountChips", () => {
  it("gives one chip for each row, with the word and the tone", () => {
    const { texts, all, chart, one } = mounted(mountChips, { props: CHIPS_RECORD.preview.props, rows: CHIPS_RECORD.preview.rows });
    expect(texts("visuals-chip-word")).toEqual(["fits at idle", "fits with care", "does not fit"]);
    expect(all("visuals-chip").map((chip) => chip.getAttribute("data-tone"))).toEqual(["good", "warning", "critical"]);
    chart.update({ items: [] });
    expect(one("visuals-chips-message").textContent).toBe("No data");
  });
});

describe("mountRhythm", () => {
  it("emits the rhythm and the exact place of a chosen mark, and shows new rows", () => {
    const { one, all, slide, events, chart } = mounted(mountRhythm, { props: RHYTHM_RECORD.preview.props, rows: RHYTHM_RECORD.preview.rows, theme: "dark" });
    expect([one("visuals-rhythm").getAttribute("data-theme"), one("visuals-rhythm").getAttribute("aria-label")]).toEqual(["dark", "Three beats against four"]);
    slide("visuals-rhythm-range", 4);
    expect(events).toEqual([["pick", { name: "Left hand", place: "1/4" }]]);
    chart.update({ items: [{ name: "Bell", value: 5 }] }, { label: "Five" });
    expect([all("visuals-rhythm-beat").filter((dot) => dot.getAttribute("r") === "6").length, one("visuals-rhythm").getAttribute("aria-label")]).toEqual([5, "Five"]);
    chart.destroy();
    chart.update({ items: [] }, {});
    expect(all("visuals-rhythm")).toEqual([]);
  });

  it("emits a beat with the names of its rhythms when the player starts", () => {
    const { one, events, chart } = mounted(mountRhythm, { rows: RHYTHM_RECORD.preview.rows });
    click(one("visuals-rhythm-play"));
    expect(events).toEqual([["beat", { names: ["Right hand", "Left hand"], place: "0" }]]);
    chart.destroy();
  });
});

describe("mountWaves", () => {
  it("gives one card for each series, with the limits of the props, and emits the chosen time", () => {
    const { texts, all, one, slide, events, chart } = mounted(mountWaves, { props: WAVES_RECORD.preview.props, rows: WAVES_RECORD.preview.rows, theme: "dark" });
    expect(texts("visuals-waves-name")).toEqual(["Processor", "Temperature"]);
    expect(texts("visuals-waves-value")).toEqual(["74%", "66°C"]);
    expect(all("visuals-waves-card").map((card) => card.getAttribute("data-level"))).toEqual(["near", "ok"]);
    expect([one("visuals-waves").getAttribute("aria-label"), one("visuals-waves").getAttribute("data-theme")]).toEqual(["The state of the machine", "dark"]);
    slide("visuals-waves-range", 2);
    expect([texts("visuals-waves-value"), events]).toEqual([["93%", "63°C"], [["pick", { time: Date.parse("2026-12-05T09:02:00Z") }]]]);
    chart.destroy();
    chart.update({ points: [] });
    expect(all("visuals-waves")).toEqual([]);
  });

  it("sorts the rows of a series, gives the shared unit, and shows a signal of the props that has no row", () => {
    const { texts, chart } = mounted(mountWaves, { props: { unit: "W", signals: [{ name: "Spare", over: 5 }] }, rows: { points: [{ time: 60_000, value: 9 }, { time: 0, value: 4 }] } });
    expect([texts("visuals-waves-name"), texts("visuals-waves-value"), texts("visuals-waves-state")]).toEqual([["Spare", "Value"], ["", "9 W"], ["No reading", "No limit"]]);
    // A prop that the new props do not have gets its default again.
    chart.update({ points: [{ time: 0, value: 4 }] });
    expect([texts("visuals-waves-name"), texts("visuals-waves-value")]).toEqual([["Value"], ["4"]]);
  });

  it("goes over the limit with no step near it, when the props have only the value of the limit", () => {
    const { all, chart } = mounted(mountWaves, { props: { signals: [{ name: "A", over: 5 }] }, rows: { points: [{ time: 0, value: 5, series: "A" }] } });
    const level = (): string | null => all("visuals-waves-card")[0]!.getAttribute("data-level");
    expect(level()).toBe("over");
    chart.update({ points: [{ time: 0, value: 4.9, series: "A" }] }, { signals: [{ name: "A", over: 5 }] });
    expect(level()).toBe("ok");
  });
});

/** Each of the mounts, with its record and its kind in the logs and the telemetry. */
const MOUNTS = [
  { kind: "stepper", mount: mountStepper, record: STEPPER_RECORD, wrong: { items: [null, { title: 3 }] } },
  { kind: "dag", mount: mountDag, record: DAG_RECORD, wrong: { nodes: [null, 7], edges: [{ source: "x", target: "y" }] } },
  { kind: "dots", mount: mountDots, record: DOTS_RECORD, wrong: { values: [null, { value: "slow" }] } },
  { kind: "queue", mount: mountQueue, record: QUEUE_RECORD, wrong: { items: [null, { name: "A", value: "long" }] } },
  { kind: "fan", mount: mountFan, record: FAN_RECORD, wrong: { points: [null, { time: "soon", value: 1 }] } },
  { kind: "held", mount: mountHeld, record: HELD_RECORD, wrong: { figures: [null, { label: "A", value: "much" }] } },
  { kind: "ranges", mount: mountRanges, record: RANGES_RECORD, wrong: { options: [null], measures: [{ option: "x", name: "A", value: 1 }] } },
  { kind: "rhythm", mount: mountRhythm, record: RHYTHM_RECORD, wrong: { items: [null, { name: "A", value: "three" }] } },
  { kind: "table", mount: mountTable, record: TABLE_RECORD, wrong: { rows: [null, 4] } },
  { kind: "chip", mount: mountChips, record: CHIPS_RECORD, wrong: { items: [null, { title: "A", state: "great" }] } },
  { kind: "waves", mount: mountWaves, record: WAVES_RECORD, wrong: { points: [null, { time: "soon", value: 1 }] } },
] as const;

describe.each(MOUNTS)("the mount of the $kind chart with wrong rows", ({ kind, mount, record, wrong }) => {
  it("logs a warning and does not throw, for wrong rows, for a part that is not a list and for data that is not a record", () => {
    for (const rows of [wrong, { items: 1, nodes: 1, points: 1, figures: 1, options: 1, rows: 1 }, "text"]) {
      const { chart, warnings } = mounted(mount as never, { rows: record.preview.rows, props: record.preview.props });
      expect(warnings).toEqual([]);
      chart.update(rows as never, record.preview.props as never);
      expect(warnings.length).toBeGreaterThan(0);
      expect(warnings.every((warning) => warning.startsWith(`${kind} `))).toBe(true);
      chart.destroy();
    }
  });
});

const capture = captureTelemetry();
let unregister: () => void = () => undefined;

beforeAll(() => {
  unregister = capture.register();
});

beforeEach(() => capture.reset());

afterAll(async () => {
  unregister();
  await capture.shutdown();
});

describe.each(MOUNTS)("the telemetry of the mount of the $kind chart", ({ kind, mount, record }) => {
  it("has a span and the metrics of the first render and of the render of new data", async () => {
    const { chart } = mounted(mount as never, { rows: record.preview.rows, props: record.preview.props, telemetry: chartTelemetry() });
    chart.update(null as never, record.preview.props as never);
    const spans = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHART_SCOPE);
    expect(spans.map((span) => [span.name, span.attributes[CHART_RENDER_ATTRIBUTES.kind], span.attributes[CHART_RENDER_ATTRIBUTES.cause]])).toEqual([
      [CHART_RENDER_SPAN, kind, "create"],
      [CHART_RENDER_SPAN, kind, "data"],
    ]);
    const names = (await capture.metricPoints()).map((point) => point.name);
    expect(names).toContain(CHART_METRICS.renders);
    expect(names).toContain(CHART_METRICS.duration);
    chart.destroy();
  });
});

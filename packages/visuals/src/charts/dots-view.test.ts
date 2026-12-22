import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { checkCatalog, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import * as catalog from "./catalog.ts";
import { dotsPicture, type Dots } from "./dots-model.ts";
import { mountDots, type DotsMountInput } from "./dots-mount.ts";
import { DOTS_RECORD } from "./dots-record.ts";
import { createDots, type DotsOptions } from "./dots-view.ts";
import { CHART_FAULT_MESSAGE, CHART_LOG_ATTRIBUTES, CHART_OMISSION_MESSAGE } from "./log.ts";
import { chartTelemetry } from "./otel.ts";
import { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_SCOPE } from "./telemetry.ts";

/** A name that no span and no metric has. */
const PRIVATE = "Private name 91c4";
const RUNS: Dots = {
  rows: [{ name: "Short", note: "1 of 2", median: 2, band: { low: 1, high: 3 } }, { name: PRIVATE, mark: 9 }],
  dots: [{ row: 1, value: 8, label: "Run 1" }, { row: 0, value: 3, open: true }, { row: 0, value: 1 }],
};
const WRONG: Dots = { dots: [{ value: Number.NaN }] };

function shown(options: Partial<DotsOptions> = {}, width = 480) {
  const host = fakeHost(width);
  const warnings: string[] = [];
  const chosen: (number | undefined)[] = [];
  const view = createDots(host as unknown as HTMLElement, {
    label: "The runs",
    data: RUNS,
    logger: { warn: (message, attributes) => void warnings.push(`${message} ${attributes[CHART_LOG_ATTRIBUTES.kind]!} ${attributes[CHART_LOG_ATTRIBUTES.part]!}`) },
    onDot: (index) => void chosen.push(index),
    ...options,
  });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  const send = (target: string, type: string, fields: object = {}): void => void one(target).dispatchEvent(Object.assign(new Event(type), fields));
  const slide = (stop: number): void => {
    one("visuals-dots-range").value = String(stop);
    send("visuals-dots-range", "input");
  };
  return { host, view, warnings, chosen, one, send, slide, texts: (name: string) => host.all(name).map((element) => element.textContent) };
}

describe("createDots", () => {
  it("has a legend of the parts of the data, one dot for each run, and the height of its rows", () => {
    const { host, one, texts } = shown();
    expect(one("visuals-dots").getAttribute("data-state")).toBe("ready");
    expect(texts("visuals-chart-entry")).toEqual(["Run", "Open run", "Median", "Band", "Mark"]);
    const svg = one("visuals-dots-picture");
    const picture = dotsPicture(RUNS, 480);
    expect(svg.getAttribute("height")).toBe(String(picture.height));
    const dots = svg.all("visuals-dots-dot");
    expect(dots.map((dot) => dot.getAttribute("data-open"))).toEqual([null, "", null]);
    expect(dots.map((dot) => Number(dot.getAttribute("cx")))).toEqual(picture.dots.map(({ x }) => Math.round(x * 10) / 10));
    expect(["band", "median", "mark"].map((part) => svg.all(`visuals-dots-${part}`).length)).toEqual([1, 1, 1]);
    expect([texts("visuals-dots-name"), texts("visuals-dots-note")]).toEqual([["Short", PRIVATE], ["1 of 2", ""]]);
    expect(one("visuals-dots-summary").textContent).toContain("Short. 1 of 2. Runs: 2.");
    // A page with a content security policy permits no inline style.
    const all = (element: FakeElement): FakeElement[] => [element, ...element.children.filter((child): child is FakeElement => typeof child !== "string").flatMap(all)];
    expect(all(host).every((element) => element.getAttribute("style") === null)).toBe(true);
  });

  it("has only the parts of its data in the legend", () => {
    expect(shown({ data: { dots: [{ value: 1 }] }, words: { dot: "Trial" } }).texts("visuals-chart-entry")).toEqual(["Trial"]);
  });

  it("goes through the runs by row and value with the slider, and tells each run", () => {
    const { one, slide, send, chosen, texts, view } = shown({ format: (value) => `${String(value)} s` });
    expect([one("visuals-dots-range").max, one("visuals-dots-range").getAttribute("aria-valuetext")]).toEqual(["2", "Short. 1 s. Run."]);
    slide(1);
    expect([view.dot(), one("visuals-dots-range").getAttribute("aria-valuetext"), one("visuals-dots-value").textContent, texts("visuals-dots-fact")]).toEqual([1, "Short. 3 s. Open run.", "3 s", ["Short", "Open run"]]);
    expect(one("visuals-dots-ring").getAttribute("data-on")).toBe("");
    send("visuals-dots-range", "keydown", { key: "Escape" });
    expect([chosen, one("visuals-dots-readout").textContent, one("visuals-dots-ring").getAttribute("data-on")]).toEqual([[1, undefined], "", null]);
  });

  it("chooses the dot near the pointer, and no dot far from it", () => {
    const { send, view, chosen, one } = shown();
    const { x, y } = dotsPicture(RUNS, 480).dots[0]!;
    send("visuals-dots-plot", "pointermove", { clientX: x + 3, clientY: y - 3 });
    expect([view.dot(), one("visuals-dots-range").value]).toEqual([0, "2"]);
    send("visuals-dots-plot", "pointermove", { clientX: x, clientY: y + 100 });
    expect(chosen).toEqual([0, undefined]);
  });

  it("keeps the chosen dot after new data, and leaves a dot that the data does not have", () => {
    const { view, chosen, one } = shown();
    view.setDot(2);
    expect(one("visuals-dots-range").value).toBe("0");
    view.setData({ ...RUNS, dots: [...RUNS.dots.slice(0, 2), { row: 0, value: 7 }] });
    expect([view.dot(), one("visuals-dots-range").value]).toEqual([2, "1"]);
    view.setData({ dots: [{ value: 1 }] }, { label: "Others" });
    expect([view.dot(), one("visuals-dots").getAttribute("aria-label"), chosen]).toEqual([undefined, "Others", []]);
    view.setDot(4);
    expect(view.dot()).toBeUndefined();
  });

  it("shows no picture for a fault and for no run, and tells the reason", () => {
    const { view, one, warnings } = shown();
    view.setData(WRONG);
    expect([one("visuals-dots").getAttribute("data-state"), one("visuals-dots-message").textContent, view.faults().length]).toEqual(["fault", "The chart has no picture: dots[0].value is not a finite number: NaN.", 1]);
    expect([one("visuals-dots-picture").children, one("visuals-dots-picture").getAttribute("height"), one("visuals-dots-range").disabled]).toEqual([[], "0", true]);
    view.setData({ dots: [] });
    expect([one("visuals-dots").getAttribute("data-state"), one("visuals-dots-message").textContent]).toEqual(["empty", "No data"]);
    expect(warnings).toEqual([`${CHART_FAULT_MESSAGE} dots dots[0].value`]);
    view.setData(RUNS);
    expect([one("visuals-dots").getAttribute("data-state"), one("visuals-dots-message").hidden]).toEqual(["ready", true]);
  });

  it("logs a limit that cuts a run one time", () => {
    const { view, warnings } = shown({ values: { max: 5 } });
    view.setData(RUNS);
    expect(warnings).toEqual([`${CHART_OMISSION_MESSAGE} dots values.max`]);
  });

  it("has no picture with no width, and leaves the page at its end", () => {
    const { host, view, one, chosen, send } = shown({}, 0);
    expect(one("visuals-dots-picture").children).toEqual([]);
    send("visuals-dots-plot", "pointermove", { clientX: 1, clientY: 1 });
    expect(chosen).toEqual([]);
    view.dispose();
    view.dispose();
    expect(host.children).toEqual([]);
  });
});

function mounted(input: DotsMountInput) {
  const host = fakeHost(480);
  const events: unknown[] = [];
  const chart = mountDots(host as unknown as HTMLElement, { ...input, emit: (event, payload) => void events.push([event, payload]), logger: { warn: () => undefined } });
  const slide = (stop: number): void => {
    host.all("visuals-dots-range")[0]!.value = String(stop);
    host.all("visuals-dots-range")[0]!.dispatchEvent(new Event("input"));
  };
  return { host, chart, events, slide, texts: (name: string) => host.all(name).map((element) => element.textContent) };
}

describe("mountDots", () => {
  const { props, rows } = DOTS_RECORD.preview;

  it("reads the rows of the props and of the runs, the unit and the words", () => {
    const { texts, slide, events, host, chart } = mounted({ props, rows, theme: "dark" });
    expect(texts("visuals-dots-name")).toEqual(["Short time-out", "Long time-out"]);
    expect(texts("visuals-chart-entry")).toEqual(["Found", "Not found", "Median", "Predicted", "Mark"]);
    expect(host.all("visuals-dots")[0]!.getAttribute("data-theme")).toBe("dark");
    slide(4);
    expect([texts("visuals-dots-value"), texts("visuals-dots-fact")]).toEqual([["3.4 s"], ["Short time-out", "Run 5", "Not found"]]);
    host.all("visuals-dots-range")[0]!.dispatchEvent(new Event("blur"));
    expect(events).toEqual([["pick", { index: 4, row: "Short time-out", value: 3.4 }], ["pick", { index: null, row: null, value: null }]]);
    // A prop that the new props do not have gets its default again, and a run can name a new row.
    chart.update({ values: [{ value: 1, row: "B" }, { value: 2 }] }, { rows: [{ name: "A", low: 1 }] });
    expect(host.all("visuals-dots")[0]!.getAttribute("data-state")).toBe("fault");
    chart.update({ values: [{ value: 1, row: "B" }, { value: 2, row: "A" }] }, { rows: [{ name: "A" }] });
    expect([texts("visuals-dots-name"), texts("visuals-chart-entry"), host.all("visuals-dots")[0]!.getAttribute("aria-label")]).toEqual([["A", "B"], ["Run"], "The value of each run"]);
    slide(0);
    expect(texts("visuals-dots-value")).toEqual(["2"]);
    chart.destroy();
    expect(host.children).toEqual([]);
  });

  it("emits no name for a run of a row with no name", () => {
    const { slide, events } = mounted({ rows: { values: [{ value: 1 }, { value: 2 }] } });
    slide(1);
    expect(events).toEqual([["pick", { index: 1, row: null, value: 2 }]]);
  });
});

describe("DOTS_RECORD", () => {
  it("is in a correct catalog, and comes for a distribution", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(checkCatalog(records)).toMatchObject({ tag: "ok" });
    expect(checkRecordTests(DOTS_RECORD)).toEqual([]);
    expect(rank(records, { rows: DOTS_RECORD.preview.rows, words: ["runs"] })[0]?.id).toBe("chart.dots");
    expect(rank([DOTS_RECORD], { shapes: ["graph"] })).toEqual([]);
  });
});

describe("the telemetry of the dot plot", () => {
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

  it("has a span and the metrics of each render, with the state and the count of the runs, and no name of the data", async () => {
    const { view } = shown({ telemetry: chartTelemetry() });
    view.setData(WRONG);
    view.setData({ dots: [] });
    const spans = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHART_SCOPE);
    expect(spans.map(({ attributes: a }) => [a[CHART_RENDER_ATTRIBUTES.kind], a[CHART_RENDER_ATTRIBUTES.cause], a[CHART_RENDER_ATTRIBUTES.state], a[CHART_RENDER_ATTRIBUTES.marks]])).toEqual([
      ["dots", "create", "ready", 3],
      ["dots", "data", "fault", 1],
      ["dots", "data", "empty", 0],
    ]);
    const points = await capture.metricPoints();
    expect(points.map((point) => point.name)).toEqual(expect.arrayContaining([CHART_METRICS.renders, CHART_METRICS.duration]));
    expect(JSON.stringify([spans.map((span) => [span.name, span.attributes]), points])).not.toContain(PRIVATE);
  });
});

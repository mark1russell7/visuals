import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import type { BarsData } from "./bars-model.ts";
import { mountBars } from "./bars-mount.ts";
import { createBars } from "./bars-view.ts";
import { chartTelemetry } from "./otel.ts";
import { CHART_METRICS, CHART_RENDER_SPAN, CHART_SCOPE } from "./telemetry.ts";

/** A name that no signal has: the telemetry has no name of a chart and no text of its data. */
const PRIVATE = "Private name 5c27";
const STEPS: BarsData = { items: [{ name: PRIVATE, value: 4 }, { name: "Test", value: 9 }, { name: "Lint", value: 1 }] };

const capture = captureTelemetry();
let unregister: () => void = () => undefined;

beforeAll(() => {
  unregister = capture.register();
});

beforeEach(async () => {
  await capture.reset();
});

afterAll(async () => {
  unregister();
  await capture.shutdown();
});

const page = (): HTMLElement => fakeHost(640) as unknown as HTMLElement;
const renderSpans = async () => (await capture.spans()).filter((span) => span.instrumentationScope.name === CHART_SCOPE);
/** This function gives the kind, the cause, the state and the count of the marks of each render span. */
const renderFacts = async () => (await renderSpans()).map((span) => [span.attributes["visuals.chart.kind"], span.attributes["visuals.chart.cause"], span.attributes["visuals.chart.state"], span.attributes["visuals.chart.marks"]]);
const renderPoints = async () => {
  const names: readonly string[] = Object.values(CHART_METRICS);
  return (await capture.metricPoints()).filter((point) => names.includes(point.name)).sort((a, b) => a.name.localeCompare(b.name));
};

describe("the telemetry of the render of the bars", () => {
  it("gives one span and one point of each metric for the first render, with the count of the bars", async () => {
    createBars(page(), { label: PRIVATE, data: STEPS, telemetry: chartTelemetry() });
    expect((await renderSpans()).map((span) => span.name)).toEqual([CHART_RENDER_SPAN]);
    expect(await renderFacts()).toEqual([["bars", "create", "ready", 3]]);
    const attributes = { "visuals.chart.kind": "bars", "visuals.chart.cause": "create", "visuals.chart.state": "ready" };
    expect(await renderPoints()).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
  });

  it("gives a span with its cause for new data, and for a new measure after the fonts load", async () => {
    const host = fakeHost(640);
    let load: () => void = () => undefined;
    Object.assign(host.ownerDocument, { fonts: { ready: new Promise<void>((done) => (load = done)) } });
    const view = createBars(host as unknown as HTMLElement, { label: PRIVATE, data: STEPS, telemetry: chartTelemetry() });
    view.setData({ items: [{ name: "Test", value: Number.NaN }] });
    view.setData({ items: [] });
    view.setData(STEPS);
    load();
    await new Promise((done) => setTimeout(done));
    expect(await renderFacts()).toEqual([
      ["bars", "create", "ready", 3],
      ["bars", "data", "fault", 0],
      ["bars", "data", "empty", 0],
      ["bars", "data", "ready", 3],
      ["bars", "size", "ready", 3],
    ]);
  });

  it("comes from the bars that a host mounts, with no name of a chart and no text of its data", async () => {
    const mount = mountBars(page(), { props: { label: PRIVATE }, rows: STEPS, telemetry: chartTelemetry() });
    mount.update(STEPS, { label: PRIVATE, stacked: true });
    expect(await renderFacts()).toEqual([["bars", "create", "ready", 3], ["bars", "data", "ready", 3]]);
    for (const { name, attributes, events, status } of await capture.spans()) expect(JSON.stringify({ name, attributes, events, status })).not.toContain(PRIVATE);
    expect(JSON.stringify(await capture.metricPoints())).not.toContain(PRIVATE);
  });

  it("records nothing with no telemetry", async () => {
    mountBars(page(), { props: { label: PRIVATE }, rows: STEPS });
    expect(await renderSpans()).toEqual([]);
    expect(await renderPoints()).toEqual([]);
  });

  it("does not stop the chart when the tracer and the meter of the page throw", () => {
    const fault = (): never => {
      throw new Error("broken telemetry");
    };
    const view = createBars(page(), { label: PRIVATE, data: STEPS, telemetry: { tracer: { startSpan: fault }, meter: { createCounter: fault, createHistogram: fault } } });
    expect(view.element.getAttribute("data-state")).toBe("ready");
  });
});

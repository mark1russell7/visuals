import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import { mountLanes } from "./lanes-mount.ts";
import { lanesOfSpans, type SpanRows } from "./lanes-shape.ts";
import { createLanes } from "./lanes-view.ts";
import { chartTelemetry } from "./otel.ts";
import { CHART_METRICS, CHART_RENDER_SPAN, CHART_SCOPE } from "./telemetry.ts";

/** A name that no signal has: the telemetry has no name of a chart and no text of its data. */
const PRIVATE = "Private name 9b1e";
const HOUR = 3_600_000;
const SPANS: SpanRows = {
  spans: [
    { lane: PRIVATE, start: 0, end: HOUR, label: PRIVATE },
    { lane: "Small room", start: HOUR / 2, end: 2 * HOUR },
    { lane: PRIVATE, start: 2 * HOUR, end: 3 * HOUR },
  ],
};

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

const renderSpans = async () => (await capture.spans()).filter((span) => span.instrumentationScope.name === CHART_SCOPE);
/** This function gives the kind, the cause, the state and the count of the marks of each render span. */
const renderFacts = async () => (await renderSpans()).map((span) => [span.attributes["visuals.chart.kind"], span.attributes["visuals.chart.cause"], span.attributes["visuals.chart.state"], span.attributes["visuals.chart.marks"]]);
const renderPoints = async () => {
  const names: readonly string[] = Object.values(CHART_METRICS);
  return (await capture.metricPoints()).filter((point) => names.includes(point.name)).sort((a, b) => a.name.localeCompare(b.name));
};

describe("the telemetry of the render of the lanes", () => {
  it("gives one span for the first render, with the count of the bars", async () => {
    createLanes(fakeHost(640) as unknown as HTMLElement, { label: PRIVATE, lanes: lanesOfSpans(SPANS).lanes, telemetry: chartTelemetry() });
    const spans = await renderSpans();
    expect(spans.map((span) => span.name)).toEqual([CHART_RENDER_SPAN]);
    expect(await renderFacts()).toEqual([["lanes", "create", "ready", 3]]);
  });

  it("gives one point of the count and one of the time of each render", async () => {
    createLanes(fakeHost(640) as unknown as HTMLElement, { label: PRIVATE, lanes: lanesOfSpans(SPANS).lanes, telemetry: chartTelemetry() });
    const attributes = { "visuals.chart.kind": "lanes", "visuals.chart.cause": "create", "visuals.chart.state": "ready" };
    expect(await renderPoints()).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
  });

  it("gives a span with the cause data for new data, and the state fault for a span that ends before it starts", async () => {
    const view = createLanes(fakeHost(640) as unknown as HTMLElement, { label: PRIVATE, lanes: lanesOfSpans(SPANS).lanes, telemetry: chartTelemetry() });
    view.setLanes(lanesOfSpans({ spans: [{ lane: "A", start: 2, end: 1 }] }).lanes);
    view.setLanes({ lanes: [] });
    expect(await renderFacts()).toEqual([
      ["lanes", "create", "ready", 3],
      ["lanes", "data", "fault", 0],
      ["lanes", "data", "empty", 0],
    ]);
  });

  it("comes from the lanes that a host mounts, and from their table for data that the chart cannot draw", async () => {
    const mount = mountLanes(fakeHost(640) as unknown as HTMLElement, { props: { label: PRIVATE }, rows: SPANS, telemetry: chartTelemetry(), logger: { warn: () => undefined } });
    expect((await renderFacts()).at(-1)).toEqual(["lanes", "data", "ready", 3]);
    await capture.reset();
    mount.update({ spans: [{ lane: "A", start: 0, end: "soon" as unknown as number }] });
    // The table loads after the chart. It shows the one row, with the text of its fault in a cell.
    await vi.waitFor(async () => {
      expect(await renderFacts()).toEqual([
        ["lanes", "data", "fault", 0],
        ["table", "create", "ready", 1],
      ]);
    });
  });

  it("has no name of a chart and no text of its data", async () => {
    mountLanes(fakeHost(640) as unknown as HTMLElement, { props: { label: PRIVATE }, rows: SPANS, telemetry: chartTelemetry() });
    expect((await renderSpans()).length).toBeGreaterThan(0);
    for (const { name, attributes, events, status } of await capture.spans()) expect(JSON.stringify({ name, attributes, events, status })).not.toContain(PRIVATE);
    expect(JSON.stringify(await capture.metricPoints())).not.toContain(PRIVATE);
  });

  it("records nothing with no telemetry", async () => {
    mountLanes(fakeHost(640) as unknown as HTMLElement, { props: { label: PRIVATE }, rows: SPANS });
    expect(await renderSpans()).toEqual([]);
    expect(await renderPoints()).toEqual([]);
  });
});

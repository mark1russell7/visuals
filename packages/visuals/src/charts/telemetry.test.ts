import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { SpanStatusCode } from "@opentelemetry/api";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import { mountFlow } from "./flow-mount.ts";
import { createFlow } from "./flow-view.ts";
import { mountTree } from "./graph-mount.ts";
import { createGraph } from "./graph-view.ts";
import { mountHeat } from "./heat-mount.ts";
import { createHeat } from "./heat-view.ts";
import { mountLine } from "./line-mount.ts";
import { createLine } from "./line-view.ts";
import { chartTelemetry } from "./otel.ts";
import { CHART_LOGGER, CHART_LOG_ATTRIBUTES } from "./log.ts";
import { createShapeTable } from "./shape-table-view.ts";
import { CHART_METRICS, CHART_RENDER_ATTRIBUTES, CHART_RENDER_SPAN, CHART_SCOPE, renderTelemetry, type ChartTelemetry } from "./telemetry.ts";

const DAY = 86_400_000;
/** A name that no signal has: the telemetry has no name of a chart and no text of its data. */
const PRIVATE = "Private name 7f3c";
const POINTS = { points: [{ series: PRIVATE, time: 0, value: 3 }, { series: PRIVATE, time: DAY, value: 5 }, { series: PRIVATE, time: 2 * DAY, value: 4 }] };
const FLOW = { links: [{ source: PRIVATE, target: "Budget", amount: 70 }, { source: "Fees", target: "Budget", amount: 30 }, { source: "Budget", target: "Schools", amount: 100 }] };
/** A heat map with two rows and two columns. One pair has no item, and the names of the rows are private. */
const MATRIX = { cells: [{ row: PRIVATE, column: "Linux", value: 4 }, { row: PRIVATE, column: "Windows", value: 9 }, { row: "Test", column: "Linux", value: 7 }] };
const GRAPH = { nodes: [{ id: "web", label: PRIVATE }, { id: "db" }], edges: [{ source: "web", target: "db", weight: 3 }] };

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

const renderSpans = async () => (await capture.spans()).filter((span) => span.instrumentationScope.name === CHART_SCOPE);
/** This function gives the points of the metrics of a render, in the order of their names. */
const renderPoints = async () => {
  const names: readonly string[] = Object.values(CHART_METRICS);
  return (await capture.metricPoints()).filter((point) => names.includes(point.name)).sort((a, b) => a.name.localeCompare(b.name));
};

describe("the telemetry of the render of a line chart", () => {
  it("gives one span for the first render, with the kind, the cause, the state and the count of the points", async () => {
    createLine(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: POINTS, telemetry: chartTelemetry() });
    const spans = await renderSpans();
    expect(spans.map((span) => span.name)).toEqual([CHART_RENDER_SPAN]);
    expect(spans[0]?.attributes).toEqual({ "visuals.chart.kind": "line", "visuals.chart.cause": "create", "visuals.chart.state": "ready", "visuals.chart.marks": 3 });
    expect(spans[0]?.status.code).toBe(SpanStatusCode.UNSET);
  });

  it("gives one point of the count and one of the time of each render", async () => {
    createLine(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: POINTS, telemetry: chartTelemetry() });
    const attributes = { "visuals.chart.kind": "line", "visuals.chart.cause": "create", "visuals.chart.state": "ready" };
    expect(await renderPoints()).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
  });

  it("gives a span with the cause data for new data, with the state of the new data", async () => {
    const view = createLine(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: POINTS, telemetry: chartTelemetry() });
    view.setData({ points: [] });
    const spans = await renderSpans();
    expect(spans.map((span) => [span.attributes["visuals.chart.cause"], span.attributes["visuals.chart.state"], span.attributes["visuals.chart.marks"]])).toEqual([
      ["create", "ready", 3],
      ["data", "empty", 0],
    ]);
  });

  it("comes from a line chart that a host mounts with the telemetry of the page", async () => {
    mountLine(fakeHost() as unknown as HTMLElement, { props: { label: PRIVATE }, rows: POINTS, telemetry: chartTelemetry() });
    expect((await renderSpans()).map((span) => span.attributes["visuals.chart.kind"])).toEqual(["line"]);
  });

  it("records nothing with no telemetry", async () => {
    createLine(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: POINTS });
    expect(await renderSpans()).toEqual([]);
    expect(await renderPoints()).toEqual([]);
  });
});

describe("the telemetry of the render of a flow chart", () => {
  it("gives one span for the first render, with the count of the links, and no name of a node", async () => {
    createFlow(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: FLOW, telemetry: chartTelemetry() });
    const spans = await renderSpans();
    expect(spans.map((span) => span.name)).toEqual([CHART_RENDER_SPAN]);
    expect(spans[0]?.attributes).toEqual({ "visuals.chart.kind": "flow", "visuals.chart.cause": "create", "visuals.chart.state": "ready", "visuals.chart.marks": 3 });
    const attributes = { "visuals.chart.kind": "flow", "visuals.chart.cause": "create", "visuals.chart.state": "ready" };
    expect(await renderPoints()).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
    for (const { name, attributes: all, events, status } of await capture.spans()) expect(JSON.stringify({ name, all, events, status })).not.toContain(PRIVATE);
    expect(JSON.stringify(await capture.metricPoints())).not.toContain(PRIVATE);
  });

  it("gives a span with the cause data and the state fault for data with a loop", async () => {
    const view = createFlow(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: FLOW, telemetry: chartTelemetry() });
    view.setData({ links: [{ source: "A", target: "B", amount: 1 }, { source: "B", target: "A", amount: 2 }] });
    const facts = (await renderSpans())
      .filter((span) => span.attributes["visuals.chart.kind"] === "flow")
      .map((span) => [span.attributes["visuals.chart.cause"], span.attributes["visuals.chart.state"], span.attributes["visuals.chart.marks"]]);
    expect(facts).toEqual([
      ["create", "ready", 3],
      ["data", "fault", 2],
    ]);
  });

  it("comes from a flow chart that a host mounts with the telemetry of the page", async () => {
    mountFlow(fakeHost() as unknown as HTMLElement, { props: { label: PRIVATE }, rows: FLOW, telemetry: chartTelemetry() });
    expect((await renderSpans()).map((span) => span.attributes["visuals.chart.kind"])).toEqual(["flow"]);
  });

  it("records nothing with no telemetry", async () => {
    createFlow(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: FLOW });
    expect(await renderSpans()).toEqual([]);
    expect(await renderPoints()).toEqual([]);
  });
});

describe("the telemetry of the render of a graph view", () => {
  it("gives one span for the first render, with the count of the boxes and the routes, and no label of the data", async () => {
    createGraph(fakeHost() as unknown as HTMLElement, { label: PRIVATE, input: { shape: "graph", data: GRAPH }, telemetry: chartTelemetry() });
    const spans = await renderSpans();
    expect(spans[0]?.attributes).toEqual({ "visuals.chart.kind": "graph", "visuals.chart.cause": "create", "visuals.chart.state": "ready", "visuals.chart.marks": 3 });
    expect(JSON.stringify(spans.map((span) => span.attributes))).not.toContain(PRIVATE);
    expect((await renderPoints()).map((point) => point.attributes["visuals.chart.kind"])).toEqual(["graph", "graph"]);
  });

  it("gives a span with the cause data and the state fault for data that it cannot draw", async () => {
    const view = createGraph(fakeHost() as unknown as HTMLElement, { label: PRIVATE, input: { shape: "graph", data: GRAPH }, telemetry: chartTelemetry() });
    view.setInput({ shape: "graph", data: { nodes: [{ id: "a" }], edges: [{ source: "a", target: "z" }] } });
    const spans = await renderSpans();
    const facts = spans.filter((span) => span.attributes["visuals.chart.kind"] === "graph").map((span) => [span.attributes["visuals.chart.cause"], span.attributes["visuals.chart.state"], span.attributes["visuals.chart.marks"]]);
    expect(facts).toEqual([
      ["create", "ready", 3],
      ["data", "fault", 0],
    ]);
  });

  it("comes from a tree view that a host mounts with the telemetry of the page", async () => {
    mountTree(fakeHost() as unknown as HTMLElement, { rows: { nodes: [{ id: "a" }, { id: "b", parent: "a" }] }, telemetry: chartTelemetry() });
    expect((await renderSpans()).map((span) => span.attributes["visuals.chart.kind"])).toEqual(["graph"]);
  });
});

describe("the telemetry of the render of a heat map", () => {
  it("gives one span for the first render, with the count of the items, and no name of a row", async () => {
    createHeat(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: MATRIX, telemetry: chartTelemetry() });
    const spans = await renderSpans();
    expect(spans.map((span) => span.name)).toEqual([CHART_RENDER_SPAN]);
    expect(spans[0]?.attributes).toEqual({ "visuals.chart.kind": "heat", "visuals.chart.cause": "create", "visuals.chart.state": "ready", "visuals.chart.marks": 3 });
    expect(JSON.stringify(spans.map((span) => span.attributes))).not.toContain(PRIVATE);
    const attributes = { "visuals.chart.kind": "heat", "visuals.chart.cause": "create", "visuals.chart.state": "ready" };
    expect(await renderPoints()).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
  });

  it("gives a span with the cause data and the state fault for two items of one pair", async () => {
    const view = createHeat(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: MATRIX, telemetry: chartTelemetry() });
    view.setData({ cells: [...MATRIX.cells, { row: "Test", column: "Linux", value: 1 }] });
    const spans = await renderSpans();
    expect(spans.map((span) => [span.attributes["visuals.chart.cause"], span.attributes["visuals.chart.state"], span.attributes["visuals.chart.marks"]])).toEqual([
      ["create", "ready", 3],
      ["data", "fault", 4],
    ]);
  });

  it("comes from a heat map that a host mounts with the telemetry of the page", async () => {
    mountHeat(fakeHost() as unknown as HTMLElement, { props: { label: PRIVATE }, rows: MATRIX, telemetry: chartTelemetry() });
    expect((await renderSpans()).map((span) => span.attributes["visuals.chart.kind"])).toEqual(["heat"]);
  });

  it("records nothing with no telemetry", async () => {
    createHeat(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: MATRIX });
    expect(await renderSpans()).toEqual([]);
    expect(await renderPoints()).toEqual([]);
  });
});

describe("the telemetry of the render of the table of a shape", () => {
  it("gives one span with the count of the rows of each part", async () => {
    createShapeTable(fakeHost() as unknown as HTMLElement, { label: PRIVATE, shape: "graph", data: GRAPH, telemetry: chartTelemetry() });
    const spans = await renderSpans();
    expect(spans.map((span) => span.name)).toEqual([CHART_RENDER_SPAN]);
    expect(spans[0]?.attributes).toEqual({ "visuals.chart.kind": "table", "visuals.chart.cause": "create", "visuals.chart.state": "ready", "visuals.chart.marks": 3 });
  });

  it("tells the state fault for new data with a fault", async () => {
    const view = createShapeTable(fakeHost() as unknown as HTMLElement, { label: PRIVATE, shape: "graph", data: GRAPH, telemetry: chartTelemetry() });
    view.setData("not a record");
    const attributes = { "visuals.chart.kind": "table", "visuals.chart.cause": "data", "visuals.chart.state": "fault" };
    expect((await renderPoints()).filter((point) => point.attributes["visuals.chart.cause"] === "data")).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
  });
});

describe("the signals of a render", () => {
  it("have the scope and the attribute of the kind of the log records of the charts", () => {
    expect(CHART_SCOPE).toBe(CHART_LOGGER);
    expect(CHART_RENDER_ATTRIBUTES.kind).toBe(CHART_LOG_ATTRIBUTES.kind);
  });

  it("have no name of a chart and no text of its data", async () => {
    createLine(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: POINTS, telemetry: chartTelemetry() });
    createShapeTable(fakeHost() as unknown as HTMLElement, { label: PRIVATE, shape: "graph", data: GRAPH, telemetry: chartTelemetry() });
    expect(await renderSpans()).toHaveLength(2);
    for (const { name, attributes, events, status } of await capture.spans()) expect(JSON.stringify({ name, attributes, events, status })).not.toContain(PRIVATE);
    expect(JSON.stringify(await capture.metricPoints())).not.toContain(PRIVATE);
  });

  it("mark a render that throws on the span and the metrics, and the error goes to the caller", async () => {
    const render = renderTelemetry("line", chartTelemetry());
    expect(() => {
      render("size", () => {
        throw new RangeError("no size");
      });
    }).toThrow("no size");
    const [span] = await renderSpans();
    expect(span?.status).toEqual({ code: SpanStatusCode.ERROR, message: "no size" });
    expect(span?.attributes["error.type"]).toBe("RangeError");
    expect(span?.events.map((event) => event.name)).toEqual(["exception"]);
    const attributes = { "visuals.chart.kind": "line", "visuals.chart.cause": "size", "error.type": "RangeError" };
    expect(await renderPoints()).toEqual([
      { name: CHART_METRICS.duration, attributes },
      { name: CHART_METRICS.renders, attributes },
    ]);
  });

  it("do not stop the chart when the tracer and the meter of the page throw", () => {
    const fault = (): never => {
      throw new Error("broken telemetry");
    };
    const broken: ChartTelemetry = { tracer: { startSpan: fault }, meter: { createCounter: fault, createHistogram: fault } };
    const view = createLine(fakeHost() as unknown as HTMLElement, { label: PRIVATE, data: POINTS, telemetry: broken });
    expect(view.element.getAttribute("data-state")).toBe("ready");
  });
});

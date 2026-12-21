import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { SpanStatusCode } from "@opentelemetry/api";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { chartTelemetry } from "../charts/otel.ts";
import { CHART_METRICS, CHART_RENDER_SPAN } from "../charts/telemetry.ts";
import { sceneTelemetry } from "./telemetry.ts";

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

const FAILED = { state: "fallback", marks: 2, error: new TypeError("The browser gives no WebGL 2.") };
const START = { "visuals.chart.kind": "scene.globe", "visuals.chart.cause": "create" };

describe("sceneTelemetry", () => {
  it("gives the error of a fallback to the span and to the metric points, and the caller gets no error", async () => {
    sceneTelemetry("scene.globe", chartTelemetry())("create", () => FAILED);
    const [span, ...more] = await capture.spans();
    expect(more).toEqual([]);
    expect(span?.name).toBe(CHART_RENDER_SPAN);
    expect(span?.status).toEqual({ code: SpanStatusCode.ERROR, message: "The browser gives no WebGL 2." });
    expect(span?.events.map(({ name }) => name)).toEqual(["exception"]);
    const attributes = { ...START, "visuals.chart.state": "fallback", "error.type": "TypeError" };
    expect(span?.attributes).toEqual({ ...attributes, "visuals.chart.marks": 2 });
    const points = [...(await capture.metricPoints())].sort((a, b) => a.name.localeCompare(b.name));
    expect(points).toEqual([{ name: CHART_METRICS.duration, attributes }, { name: CHART_METRICS.renders, attributes }]);
  });

  it("does not give the error of a render to the next render", async () => {
    const render = sceneTelemetry("scene.globe", chartTelemetry());
    render("create", () => FAILED);
    render("context", () => ({ state: "ready", marks: 2 }));
    const next = (await capture.spans())[1];
    expect(next?.attributes).toEqual({ "visuals.chart.kind": "scene.globe", "visuals.chart.cause": "context", "visuals.chart.state": "ready", "visuals.chart.marks": 2 });
    expect([next?.status.code, next?.events]).toEqual([SpanStatusCode.UNSET, []]);
  });

  it("records a render that throws one time, and the error goes to the caller", async () => {
    const render = sceneTelemetry("scene.globe", chartTelemetry());
    expect(() => render("data", () => { throw new RangeError("no size"); })).toThrow("no size");
    const [span] = await capture.spans();
    expect([span?.attributes["error.type"], span?.status.message, span?.events.length]).toEqual(["RangeError", "no size", 1]);
  });

  it("starts the render one time with no telemetry", async () => {
    const run = vi.fn(() => FAILED);
    sceneTelemetry("scene.globe", undefined)("create", run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(await capture.spans()).toEqual([]);
  });

  it("does not stop the scene when the tracer and the meter throw, and it ends the span", () => {
    const fault = (): never => {
      throw new Error("broken telemetry");
    };
    const run = vi.fn(() => FAILED);
    sceneTelemetry("scene.globe", { tracer: { startSpan: fault }, meter: { createCounter: fault, createHistogram: fault } })("create", run);
    const end = vi.fn();
    sceneTelemetry("scene.globe", { tracer: { startSpan: () => ({ setAttributes: fault, setStatus: fault, recordException: fault, end }) } })("create", run);
    expect([run.mock.calls.length, end.mock.calls.length]).toEqual([2, 1]);
  });
});

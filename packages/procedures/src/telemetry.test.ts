/** The tests of the telemetry: each call gives one span, the metrics and one log record. No signal has a text of the data. */
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { context, SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CASES, PRIVATE_TEXT } from "../test/support.ts";
import { CHARTS_METRICS, CHARTS_SCOPE, chartsModule } from "./index.ts";
import { observed } from "./telemetry.ts";

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;

const call = (name: string, input: object): Promise<unknown> => client.call(pathToMethod(["charts", name]), input);
const modelSpans = async () => (await capture.spans()).filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
const modelRecords = async () => (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
/** This function gives the points of the metrics of the package, in the order of their names. */
const modelPoints = async () => {
  const names = Object.values(CHARTS_METRICS);
  return (await capture.metricPoints()).filter((point) => names.includes(point.name)).sort((a, b) => a.name.localeCompare(b.name));
};

beforeAll(() => {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  unregister = capture.register();
});

beforeEach(() => capture.reset());

afterAll(async () => {
  unregister();
  await capture.shutdown();
  context.disable();
});

describe("the telemetry of a call", () => {
  it.each(CASES)("gives one span inside the span of the call, with the counts: charts.$name", async ({ name, input, counts }) => {
    await call(name, input);
    const spans = await modelSpans();
    expect(spans.map((span) => span.name)).toEqual([`charts.${name} model`]);
    const [span] = spans;
    expect(span?.kind).toBe(SpanKind.INTERNAL);
    expect(span?.attributes).toEqual({ "visuals.charts.procedure": `charts.${name}`, ...counts });
    const parent = (await capture.spans()).find((each) => each.name === `charts.${name}` && each.kind === SpanKind.CLIENT);
    expect(parent).toBeDefined();
    expect(span?.parentSpanContext?.spanId).toBe(parent?.spanContext().spanId);
    expect(span?.spanContext().traceId).toBe(parent?.spanContext().traceId);
  });

  it.each(CASES)("gives one point of the count and one of the duration: charts.$name", async ({ name, input }) => {
    await call(name, input);
    const attributes = { "visuals.charts.procedure": `charts.${name}` };
    expect(await modelPoints()).toEqual([
      { name: CHARTS_METRICS.duration, attributes },
      { name: CHARTS_METRICS.calls, attributes },
    ]);
  });

  it.each(CASES)("gives one log record in the trace of the span: charts.$name", async ({ name, input, counts }) => {
    await call(name, input);
    const records = await modelRecords();
    expect(records.map((record) => [record.severityText, record.body])).toEqual([["INFO", `charts.${name} is complete`]]);
    expect(records[0]?.attributes).toEqual({ "visuals.charts.procedure": `charts.${name}`, ...counts });
    const [span] = await modelSpans();
    expect(records[0]?.spanContext).toMatchObject({ traceId: span?.spanContext().traceId, spanId: span?.spanContext().spanId });
  });

  it.each(CASES)("writes no text of the data: charts.$name", async ({ name, input }) => {
    expect(JSON.stringify(input)).toContain(PRIVATE_TEXT);
    await call(name, input);
    for (const { name: spanName, attributes, events, status } of await capture.spans()) {
      expect(JSON.stringify({ spanName, attributes, events, status })).not.toContain(PRIVATE_TEXT);
    }
    for (const { body, attributes } of await capture.logRecords()) expect(JSON.stringify({ body, attributes })).not.toContain(PRIVATE_TEXT);
    expect(JSON.stringify(await capture.metricPoints())).not.toContain(PRIVATE_TEXT);
  });

  it("marks a failed call on the span, the metrics and an error record, and the error goes to the caller", async () => {
    expect(() =>
      observed({ path: ["charts", "line"], input: { "visuals.charts.points": 1 }, output: () => ({}) }, () => {
        throw new TypeError("no rows");
      }),
    ).toThrow("no rows");
    const [span] = await modelSpans();
    expect(span?.status).toEqual({ code: SpanStatusCode.ERROR, message: "no rows" });
    expect(span?.attributes["error.type"]).toBe("TypeError");
    const attributes = { "visuals.charts.procedure": "charts.line", "error.type": "TypeError" };
    expect(await modelPoints()).toEqual([
      { name: CHARTS_METRICS.duration, attributes },
      { name: CHARTS_METRICS.calls, attributes },
    ]);
    expect((await modelRecords()).map((record) => [record.severityText, record.body])).toEqual([["ERROR", "charts.line failed"]]);
  });
});

/**
 * The propagation gate of rigor-testkit on calls of the procedures over a port, for example from a page to its worker.
 * One context id goes from the caller to the call on the server side, and from there to the spans, the log records and the metrics.
 * The gate also sends a call on a broken copy of each transport, and that call must fail.
 */
import { MessageChannel } from "node:worker_threads";
import { contextValue, defineContextKeys, withContext } from "@mark1russell7/otel-ts/context";
import { startNodeContext, type NodeContext } from "@mark1russell7/otel-ts/node/context";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { propagationGate, type PropagationTransport } from "@mark1russell7/rigor-testkit/propagation";
import { LoggerProvider, SimpleLogRecordProcessor } from "@opentelemetry/sdk-logs";
import { createDenyListAttributesProcessor, MeterProvider } from "@opentelemetry/sdk-metrics";
import { SimpleSpanProcessor } from "@opentelemetry/sdk-trace";
import { Client, createRegistry, pathToMethod, PortTransport, ProcedureServer, tracingInterceptor } from "@procedures/client";
import { afterAll, beforeAll, expect, it } from "vitest";
import { chartsModule } from "./index.ts";

const KEY = "request.id";
const capture = captureTelemetry({ sdk: "external" });

/** The handler of the gate for the call in progress. The interceptor of the server starts it one time. */
let handler: (() => Promise<void>) | undefined;
const server = new ProcedureServer({
  registry: createRegistry(chartsModule),
  interceptors: [
    tracingInterceptor({ onSpan: () => undefined }),
    async (_invocation, next) => {
      const run = handler;
      handler = undefined;
      await run?.();
      return next();
    },
  ],
});
const channel = new MessageChannel();
const worker = new PortTransport(channel.port1, { serve: server });
const client = new Client({ transport: new PortTransport(channel.port2) });
let telemetry: NodeContext | undefined;

beforeAll(async () => {
  defineContextKeys({ [KEY]: { cardinality: "high", propagate: "internal" } });
  // The context of otel-ts, as in a service. Its spans, metrics and log records go to the capture.
  // The view removes the key from the metrics, as the meter provider of the entry `/node/export` of otel-ts does for each key of high cardinality.
  telemetry = startNodeContext({
    env: {},
    spanProcessors: [new SimpleSpanProcessor({ exporter: capture.spanExporter })],
    meterProvider: (resource) => new MeterProvider({ resource, readers: [capture.metricReader], views: [{ instrumentName: "*", attributesProcessors: [createDenyListAttributesProcessor([KEY])] }] }),
    loggerProvider: (resource) => new LoggerProvider({ resource, processors: [new SimpleLogRecordProcessor({ exporter: capture.logExporter })] }),
  });
  server.registerFromRegistry();
  await server.start();
});

afterAll(async () => {
  await worker.close();
  await server.stop();
  channel.port1.close();
  channel.port2.close();
  await telemetry?.shutdown();
});

/** This function makes a transport of the gate: one call of a procedure over the port. The call must reach the gate. */
const overPort = (path: readonly [string, string], input: object): PropagationTransport => ({
  name: `port ${path.join(".")}`,
  call: async (run) => {
    handler = run;
    await client.call(pathToMethod([...path]), input);
    if (handler !== undefined) throw new Error(`the call of ${path.join(".")} did not reach the gate`);
  },
});

it("takes the context id over a port to the procedures, and into each span, log record and metric", async () => {
  const report = await propagationGate({
    key: KEY,
    transports: [overPort(["capacity", "text"], { marks: [] }), overPort(["charts", "held"], { bars: [] })],
    capture,
    withValue: (key, value, fn) => withContext({ [key]: value }, fn),
    readValue: (key) => contextValue(key),
  });
  expect(report.lines).toEqual([
    { transport: "port capacity.text", verdict: "pass", faults: [] },
    { transport: "port charts.held", verdict: "pass", faults: [] },
  ]);
});

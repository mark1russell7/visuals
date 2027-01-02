/**
 * The propagation gate of rigor-testkit on each transport of the procedures `charts.dots`, `charts.fan`, `charts.lanes`, `charts.workLanes`, `charts.queue`, `charts.rhythm`, `charts.terrain`, `charts.waves`, `charts.workGraph`, `charts.edgeTower`, `charts.held`, `bubble.trail`, `camera.fill`, `camera.move`, `capacity.text`, `colors.sheet`, `colors.mix`, `graph.rhythm`, `lens.coverage`, `marks.cubes`, `scene.compare`, `tokens.place`, `tour.check` and `zoom.boxes`.
 * One context id goes from the caller to the spans, the log records and the metrics. The context is the one of otel-ts, as in a service.
 * The gate also sends a call on a broken copy of each transport, and that call must fail.
 *
 * The procedures are pure and call no host function, so an interceptor reaches the gate in the context of their call.
 * For each procedure, the gate also reads the span that the procedure makes: it must be in the trace of the caller, with the context id.
 *
 * The transports are HTTP, WebSocket, a port, a local call and MCP. The CLI is not here: the gate of `@procedures/mark` has it, because the CLI calls each procedure through one path.
 * In CI, the report goes to the summary of the job.
 */
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { MessageChannel } from "node:worker_threads";
import { contextValue, defineContextKeys, withContext, withInternalCall } from "@mark1russell7/otel-ts/context";
import { startNodeContext, type NodeContext } from "@mark1russell7/otel-ts/node/context";
import { exportMeterProvider } from "@mark1russell7/otel-ts/node/export";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { formatPropagationReport, localTransport, propagationGate, type PropagationTransport } from "@mark1russell7/rigor-testkit/propagation";
import { Client as McpClient } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { context, metrics, propagation, ROOT_CONTEXT, trace, type MeterProvider } from "@opentelemetry/api";
import { LoggerProvider, SimpleLogRecordProcessor } from "@opentelemetry/sdk-logs";
import { AggregationTemporality, InMemoryMetricExporter } from "@opentelemetry/sdk-metrics";
import { SimpleSpanProcessor } from "@opentelemetry/sdk-trace";
import { Client, createRegistry, invokePath, outputValue, pathToMethod, PortTransport, ProcedureServer, tracingInterceptor, type Transport } from "@procedures/client";
import { HttpTransport, WebSocketTransport } from "@procedures/client/client";
import { procedureHandler, upgradeHandler } from "@procedures/client/node";
import { createMcpHost } from "@procedures/mcp-server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CASES } from "../test/support.ts";
import { CHARTS_SCOPE, chartsModule } from "./index.ts";

const KEY = "request.id";
const TOKEN = "gate-token";
const inputOf = (name: string): object => CASES.find((each) => each.name === name)!.input;

/** One procedure of the gate: its path, an input with no fault, and a part of its answer. */
interface GateCall {
  readonly path: readonly [string, string];
  readonly input: object;
  readonly answer: object;
}
const CALLS: readonly GateCall[] = [
  ...["dots", "fan", "lanes", "workLanes", "queue", "rhythm", "terrain", "waves", "workGraph"].map((name): GateCall => ({ path: ["charts", name], input: inputOf(name), answer: { faults: [] } })),
  { path: ["charts", "edgeTower"], input: inputOf("edgeTower"), answer: { head: ["Edge", "From", "To", "Run", "Floor", "Window"] } },
  { path: ["charts", "held"], input: { bars: [] }, answer: { faults: 0 } },
  { path: ["bubble", "trail"], input: { root: { kind: "graph", id: "a" }, scenes: [{ kind: "graph", id: "a" }] }, answer: { path: "", fault: null } },
  { path: ["camera", "fill"], input: { keep: { x: 0, y: 0, w: 10, h: 10 }, cards: [], area: { x: 0, y: 0, w: 58, h: 58 }, least: 1, most: 1 }, answer: { transform: "translate(24px, 24px) scale(1)" } },
  { path: ["camera", "move"], input: { steps: [{ kind: "pan", dx: 1, dy: 2 }] }, answer: { transform: "translate(1px, 2px) scale(1)" } },
  { path: ["capacity", "text"], input: { marks: [] }, answer: { faults: [] } },
  { path: ["colors", "sheet"], input: { css: ":root{--a:red}", values: ["var(--a)"] }, answer: { missing: [] } },
  { path: ["colors", "mix"], input: { from: "#000000", to: "#ffffff", part: 0 }, answer: { color: "#000000" } },
  { path: ["graph", "rhythm"], input: { boxes: ["a"], routes: [], beats: { a: 2 } }, answer: { text: "a: 2 beats.", faults: [] } },
  { path: ["zoom", "boxes"], input: { root: { record: "a", size: 1 }, place: { x: 0, z: 0, w: 1, d: 1, h: 1 }, zoom: 1 }, answer: { boxes: [{ record: "a", open: false }] } },
  { path: ["lens", "coverage"], input: { catalog: { levels: [], parts: [] }, lenses: [] }, answer: { faults: [] } },
  { path: ["tour", "check"], input: { stops: [{ id: "a", title: "A", text: "One." }] }, answer: { faults: [] } },
  { path: ["marks", "cubes"], input: { marks: [] }, answer: { forms: [] } },
  { path: ["scene", "compare"], input: { before: [], after: [] }, answer: { differences: [] } },
  { path: ["tokens", "place"], input: { tokens: [], time: 0 }, answer: { faults: [] } },
];
const nameOf = ({ path }: GateCall): string => path.join(".");

/** The exporter of the metrics of the service. A delta export has only the points after the export before it. */
const metricExporter = new InMemoryMetricExporter(AggregationTemporality.DELTA);
/** The meter provider of otel-ts exports each point with `forceFlush`. Its views remove each key of high cardinality, as in a service. */
const flushMetrics = async (): Promise<void> => {
  await (metrics.getMeterProvider() as MeterProvider & { forceFlush?: () => Promise<void> }).forceFlush?.();
};

/** The capture of rigor-testkit, with the metric points of the meter provider of otel-ts. The providers of the service export to it. */
const records = captureTelemetry({ sdk: "external" });
const capture = {
  spanExporter: records.spanExporter,
  logExporter: records.logExporter,
  spans: () => records.spans(),
  logRecords: () => records.logRecords(),
  metricPoints: async () => {
    await flushMetrics();
    const points = metricExporter.getMetrics().flatMap((each) => each.scopeMetrics.flatMap((scope) => scope.metrics.flatMap((metric) => metric.dataPoints.map((point) => ({ name: metric.descriptor.name, attributes: point.attributes })))));
    metricExporter.reset();
    return points;
  },
  reset: async () => {
    await records.reset();
    await flushMetrics();
    metricExporter.reset();
  },
};

/** The handler of the gate for the call in progress. The interceptor starts it one time. */
let handler: (() => Promise<void>) | undefined;

/** The interceptors of each host. The second one starts the gate in the context of the call. */
const interceptors = [
  tracingInterceptor({ onSpan: () => {} }),
  async (_invocation: unknown, next: () => Promise<unknown>) => {
    const run = handler;
    handler = undefined;
    await run?.();
    return next();
  },
] as NonNullable<NonNullable<ConstructorParameters<typeof ProcedureServer>[0]>["interceptors"]>;
const registry = createRegistry(chartsModule);
const channel = new MessageChannel();
const cleanups: (() => Promise<unknown> | void)[] = [];
let service: NodeContext | undefined;
let port = 0;
let mcp: McpClient;

beforeAll(async () => {
  defineContextKeys({ [KEY]: { cardinality: "high", propagate: "internal" } });
  service = startNodeContext({
    env: {},
    spanProcessors: [new SimpleSpanProcessor({ exporter: capture.spanExporter })],
    loggerProvider: (resource) => new LoggerProvider({ resource, processors: [new SimpleLogRecordProcessor({ exporter: capture.logExporter })] }),
    meterProvider: exportMeterProvider({ env: {}, exporter: metricExporter })!,
  });
  // A caller with the token of the server is trusted, so its baggage comes in.
  const server = new ProcedureServer({ registry, token: TOKEN, interceptors });
  server.registerFromRegistry();
  const answer = procedureHandler(server);
  const upgrade = upgradeHandler(server, { path: "/ws" });
  const http = createServer((request, response) => {
    if (!answer(request, response)) response.writeHead(404).end();
  });
  http.on("upgrade", (request, socket, head) => {
    if (!upgrade(request, socket, head)) socket.destroy();
  });
  await server.start();
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  port = (http.address() as AddressInfo).port;
  const worker = new PortTransport(channel.port1, { serve: server });
  cleanups.push(async () => {
    await worker.close();
    await server.stop();
    http.closeAllConnections();
    await new Promise<void>((resolve) => http.close(() => resolve()));
  });

  // The MCP host in this process is local, so the baggage of its client comes in.
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  const host = createMcpHost({ modules: [chartsModule], faces: { sdk: serverSide }, interceptors });
  await host.start();
  mcp = new McpClient({ name: "propagation-gate", version: "0" });
  await mcp.connect(clientSide);
  cleanups.push(async () => {
    await mcp.close();
    await host.stop();
  });
});

afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup();
  channel.port1.close();
  channel.port2.close();
  await service?.shutdown();
});

/** This function examines the span that the procedure makes: it is in the trace of the caller, and it has the context id. */
async function expectOwnSpan(call: GateCall): Promise<void> {
  const caller = trace.getActiveSpan()?.spanContext().traceId;
  const own = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(caller).toBeDefined();
  expect(own.map((span) => [span.name, span.spanContext().traceId, span.attributes[KEY]])).toEqual([[`${nameOf(call)} model`, caller, contextValue(KEY)]]);
}

/** This function makes a transport of the gate: one call of a procedure through `send`. The call must reach the gate. */
const gate = (name: string, call: GateCall, send: () => Promise<unknown>): PropagationTransport => ({
  name: `${name} ${nameOf(call)}`,
  call: async (run) => {
    handler = run;
    try {
      expect(await send()).toMatchObject(call.answer);
      if (handler !== undefined) throw new Error(`the call of ${nameOf(call)} did not reach the gate`);
      await expectOwnSpan(call);
    } finally {
      handler = undefined;
    }
  },
});

/** This function makes the transports of the calls of a `Client` on `transport`. */
const viaClient = (name: string, transport: Transport): ((call: GateCall) => PropagationTransport) => {
  const client = new Client(transport);
  cleanups.push(async () => (transport as { close?: () => unknown }).close?.());
  return (call) => gate(name, call, () => client.call(pathToMethod([...call.path]), call.input));
};

/** The transport `engine`: a call in this process. */
const viaEngine = (call: GateCall): PropagationTransport => gate("engine", call, async () => outputValue(await invokePath([...call.path], call.input, { registry, interceptors })));

/** The transport `mcp`: a tool call in the root context. Thus the trace context goes only in the `_meta` of the call. */
const viaMcp = (call: GateCall): PropagationTransport =>
  gate("mcp", call, async () => {
    const _meta: Record<string, string> = {};
    withInternalCall(() => propagation.inject(context.active(), _meta));
    const result = await context.with(ROOT_CONTEXT, () => mcp.callTool({ name: nameOf(call), arguments: { ...call.input }, _meta }));
    if (result.isError === true) throw new Error(`the tool call failed: ${JSON.stringify(result.content)}`);
    return result.structuredContent ?? JSON.parse((result.content as { text: string }[])[0]!.text);
  });

describe("the propagation gate on each transport of the procedures", () => {
  it("takes the context id from the caller to each procedure, and into each span, log record and metric", async () => {
    const faces = [
      viaClient("http", new HttpTransport({ baseUrl: `http://127.0.0.1:${String(port)}/api`, defaultHeaders: { Authorization: `Bearer ${TOKEN}` } })),
      viaClient("websocket", new WebSocketTransport({ url: `ws://127.0.0.1:${String(port)}/ws?token=${TOKEN}`, heartbeat: { enabled: false } })),
      viaClient("port", new PortTransport(channel.port2)),
      viaEngine,
      viaMcp,
    ];
    const transports = [localTransport(withInternalCall), ...faces.flatMap((face) => CALLS.map(face))];
    const report = await propagationGate({
      key: KEY,
      transports,
      capture,
      withValue: (key, value, fn) => withContext({ [key]: value }, fn),
      readValue: (key) => contextValue(key),
    });
    const text = formatPropagationReport(report);
    if (process.env["GITHUB_STEP_SUMMARY"]) appendFileSync(process.env["GITHUB_STEP_SUMMARY"], `${text}\n\n`);
    expect(report.lines.map((line) => [line.transport, line.verdict, line.faults])).toEqual(transports.map((transport) => [transport.name, "pass", []]));
    expect(report.lines).toHaveLength(1 + faces.length * CALLS.length);
    expect(report.ok).toBe(true);
  });
});

/** The tests of the lens procedures: the values of the plain functions, the refusals, the telemetry and the context of a call. */
import { quantity } from "@mark1russell7/quantity";
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { LANE_LEVELS, laneAt, laneText, lensCoverage, type Lane } from "@mark1russell7/visuals/lens";
import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE } from "./index.ts";

const SECRET = "Private name 7f3c";
const lane = (verdict: Lane["verdict"], low: number, wide: number, summary = ""): Lane => ({
  id: "tcp",
  verdict,
  band: verdict === "blind" || verdict === "silent" ? null : { low: quantity(low, "s"), high: quantity((low + wide) * 1000, "ms") },
  summary,
  facts: [{ label: "retries", value: "6" }],
  marks: [{ t: quantity(200, "ms"), label: "retry 1", kind: "send" }],
  measured: [{ cell: "cut", measured: "none", computed: "none", href: "", at: null }],
  warning: null,
});
const small = fc.integer({ min: 0, max: 9 });
const laneArb = fc.tuple(fc.constantFrom("detects" as const, "recovers" as const, "silent" as const, "blind" as const), small, small).map(([verdict, low, wide]) => lane(verdict, low, wide));
const names = fc.subarray(["a", "b", "c"]);
const catalogArb = fc.record({
  levels: fc.constant([{ id: "link", label: "Link" }]),
  parts: fc.array(fc.record({ id: fc.constantFrom("ring", "wire", "queue"), label: fc.constant("Part <1>"), level: fc.constantFrom("link", "none"), lenses: names }), { maxLength: 4 }),
});

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;
const call = (name: string, input: object): Promise<unknown> => client.call(pathToMethod(["lens", name]), asJson(input) as object);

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

describe("the procedures of the lenses", () => {
  it("give the values of the plain functions", async () => {
    await fc.assert(
      fc.asyncProperty(catalogArb, names, fc.array(laneArb, { maxLength: 4 }), small, async (catalog, lenses, lanes, time) => {
        expect(await call("coverage", { catalog, lenses })).toEqual(asJson(lensCoverage(catalog, lenses)));
        const states = lanes.map((each) => {
          const at = laneAt(each, time);
          return { id: each.id, ...at, level: LANE_LEVELS[at.state], text: laneText(each, time) };
        });
        expect(await call("states", { lanes, time: quantity(time, "s") })).toEqual(asJson({ states }));
      }),
      { seed: seedOf("procedures/lens"), numRuns: 200 },
    );
  });

  it.each([
    ["coverage", { catalog: { levels: [] }, lenses: [] }],
    ["states", { lanes: [{ ...lane("detects", 1, 1), verdict: "perhaps" }], time: { value: 1, unit: "s" } }],
    ["states", { lanes: [], time: { value: 1, unit: "GB" } }],
    ["states", { lanes: [] }],
  ])("refuse an input of a wrong form: lens.%s", async (name, input) => {
    await expect(call(name, input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it.each([
    ["coverage", { catalog: { levels: [{ id: "link", label: SECRET }], parts: [{ id: "ring", label: SECRET, level: "link", lenses: ["nic"] }] }, lenses: ["nic"] }, { "visuals.lens.parts": 1, "visuals.lens.lenses": 1, "visuals.lens.shown": 1, "visuals.lens.faults": 0 }],
    ["states", { lanes: [lane("detects", 1, 0, SECRET)], time: quantity(2, "s") }, { "visuals.lens.lanes": 1, "visuals.lens.known": 1 }],
  ])("give one span, the metrics and one log record, with counts and no text of a lane: lens.%s", async (name, input, counts) => {
    await call(name, input);
    const attributes = { "visuals.charts.procedure": `lens.${name}`, ...counts };
    const spans = await capture.spans();
    const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
    expect(own.map((span) => [span.name, span.attributes])).toEqual([[`lens.${name} model`, attributes]]);
    const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
    expect(records.map((record) => [record.body, record.attributes])).toEqual([[`lens.${name} is complete`, attributes]]);
    expect(records[0]?.spanContext?.traceId).toBe(own[0]?.spanContext().traceId);
    const points = await capture.metricPoints();
    for (const metric of Object.values(CHARTS_METRICS)) {
      expect(points.filter((each) => each.name === metric).map((each) => each.attributes)).toEqual([{ "visuals.charts.procedure": `lens.${name}` }]);
    }
    const signals = [...spans.map(({ name: span, attributes: all, events }) => ({ span, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
    expect(JSON.stringify(signals)).not.toContain(SECRET);
  });
});

describe("the context of a call", () => {
  it("puts the span of the procedure in the trace of the caller", async () => {
    await trace.getTracer("caller").startActiveSpan("caller", async (span) => {
      await call("states", { lanes: [], time: quantity(0, "s") });
      span.end();
    });
    const spans = await capture.spans();
    const own = spans.find((span) => span.name === "lens.states model");
    expect(own?.spanContext().traceId).toBe(spans.find((span) => span.name === "caller")?.spanContext().traceId);
  });
});

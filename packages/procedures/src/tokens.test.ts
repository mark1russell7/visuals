/** The tests of the token procedures: the values of the plain functions, the refusals, the telemetry and the context of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { tokenLine } from "@mark1russell7/visuals/capacity";
import { checkTokens, LEVELS, tokenPlace, type TokenMark } from "@mark1russell7/visuals/marks";
import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE } from "./index.ts";

const SECRET = "Private name 7f3c";
const token = (label: string, hops: TokenMark["hops"] = [{ link: "wire", points: [{ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }], leave: 0, arrive: 2 }]): TokenMark => ({ type: "token", record: "packet", kind: "packet", level: "ok", label, hops });

const small = fc.integer({ min: 0, max: 9 });
const point = fc.record({ x: small, y: small, z: small });
/** The arbitrary of a token. Some of its values give a fault. */
const tokenArb: fc.Arbitrary<TokenMark> = fc.record({
  type: fc.constant("token" as const),
  record: fc.string({ maxLength: 3 }),
  kind: fc.constant("packet"),
  level: fc.constantFrom(...LEVELS),
  label: fc.constantFrom("Packet", "Request <1>"),
  hops: fc.array(fc.record({ link: fc.constantFrom("a", "b"), points: fc.array(point, { minLength: 1, maxLength: 3 }), leave: small, arrive: fc.integer({ min: 5, max: 20 }) }), { maxLength: 2 }),
});

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;
const call = (name: string, input: object): Promise<unknown> => client.call(pathToMethod(["tokens", name]), asJson(input) as object);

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

describe("the procedures of the tokens", () => {
  it("give the values of the plain functions, and leave out each token with a fault", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(tokenArb, { maxLength: 5 }), small, async (tokens, time) => {
        const faults = checkTokens(tokens);
        const states = tokens.flatMap((each, index) => (faults.some((fault) => fault.index === index) ? [] : [{ index, record: each.record, line: tokenLine(each, time), place: tokenPlace(each, time) }]));
        expect(await call("check", { tokens })).toEqual(asJson({ faults }));
        expect(await call("place", { tokens, time })).toEqual(asJson({ states, faults }));
      }),
      { seed: seedOf("procedures/tokens"), numRuns: 200 },
    );
  });

  it.each([
    ["check", { tokens: [{ ...token("Packet"), type: "cloud" }] }],
    ["place", { tokens: [token("Packet")] }],
    ["place", { tokens: [token("Packet")], time: "now" }],
  ])("refuse an input of a wrong form: tokens.%s", async (name, input) => {
    await expect(call(name, input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it.each([
    ["check", {}, {}],
    ["place", { time: 1 }, { "visuals.tokens.places": 1 }],
  ])("give one span, the metrics and one log record, with counts and no text of a token: tokens.%s", async (name, rest, counts) => {
    await call(name, { tokens: [token(SECRET)], ...rest });
    const attributes = { "visuals.charts.procedure": `tokens.${name}`, "visuals.tokens.count": 1, "visuals.tokens.faults": 0, ...counts };
    const spans = await capture.spans();
    const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
    expect(own.map((span) => [span.name, span.attributes])).toEqual([[`tokens.${name} model`, attributes]]);
    const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
    expect(records.map((record) => [record.body, record.attributes])).toEqual([[`tokens.${name} is complete`, attributes]]);
    expect(records[0]?.spanContext?.traceId).toBe(own[0]?.spanContext().traceId);
    const points = await capture.metricPoints();
    for (const metric of Object.values(CHARTS_METRICS)) {
      expect(points.filter((each) => each.name === metric).map((each) => each.attributes)).toEqual([{ "visuals.charts.procedure": `tokens.${name}` }]);
    }
    const signals = [...spans.map(({ name: span, attributes: all, events }) => ({ span, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
    expect(JSON.stringify(signals)).not.toContain(SECRET);
  });
});

describe("the context of a call", () => {
  it("puts the span of the procedure in the trace of the caller", async () => {
    await trace.getTracer("caller").startActiveSpan("caller", async (span) => {
      await call("check", { tokens: [] });
      span.end();
    });
    const spans = await capture.spans();
    const own = spans.find((span) => span.name === "tokens.check model");
    expect(own?.spanContext().traceId).toBe(spans.find((span) => span.name === "caller")?.spanContext().traceId);
  });
});

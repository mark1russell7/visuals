/** The tests of the capacity procedures: the values of the plain functions, the refusals, the telemetry and the context of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { capacityText, checkCapacity, drawCapacity, drawPartChip, slotStates, type CapacityColors, type CapacityMark } from "@mark1russell7/visuals/capacity";
import { LEVELS } from "@mark1russell7/visuals/marks";
import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CAPACITY_MAX_PICTURES, chartsModule, CHARTS_METRICS, CHARTS_SCOPE, type CapacityTextOutput } from "./index.ts";

const SECRET = "Private name 7f3c";
const UP = { x: 0, y: 1, z: 0 };
const EAST = { x: 1, y: 0, z: 0 };
const frameAt = (x: number) => ({ at: { x, y: 0, z: 0 }, out: UP });
const colors: CapacityColors = { levels: { unknown: "#111", ok: "#222", near: "#333", over: "#444" }, held: "#555", free: "#666", track: "#777", accent: "#888" };

const amount = fc.integer({ min: -2, max: 40 });
const base = fc.record({ record: fc.string({ maxLength: 3 }), kind: fc.constant("sample"), level: fc.constantFrom(...LEVELS), label: fc.constantFrom("Memory", "Queue <1>", "") });
/** The arbitrary of a mark of each type, with some values that give a fault. */
const markArb: fc.Arbitrary<CapacityMark> = fc.tuple(base, amount, amount, amount).chain(([mark, a, b, c]) =>
  fc.constantFrom<CapacityMark>(
    { ...mark, type: "block", frame: frameAt(0), across: EAST, width: 1, depth: 1, height: 2, capacity: a, used: b, held: c, unit: "GB" },
    { ...mark, type: "slots", frame: frameAt(0), across: EAST, cell: 1, columns: Math.max(a, 1), slots: slotStates({ total: Math.max(a, 0), used: b, held: c }) },
    { ...mark, type: "dial", frame: frameAt(0), across: EAST, radius: 1, value: a / 38, ...(b > 20 ? { limit: b / 40 } : {}) },
    { ...mark, type: "belt", path: [frameAt(0), frameAt(b)], width: 1, speed: 1, items: [{ id: "one", enter: a }, { id: "two", enter: c }] },
    { ...mark, type: "beam", from: { record: "a", at: UP }, to: { record: "b", at: { x: a, y: 1, z: 0 } }, width: 0.1, rate: b },
  ),
);

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (name: string, input: object): Promise<unknown> => client.call(pathToMethod(["capacity", name]), JSON.parse(JSON.stringify(input)) as object);
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;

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

describe("the procedures of the capacity marks", () => {
  it("give the values of the plain functions, and leave out each mark with a fault", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(markArb, { maxLength: 5 }), fc.integer({ min: 0, max: 30 }), async (marks, time) => {
        const faults = checkCapacity(marks);
        const sound = marks.flatMap((mark, index) => (faults.some((fault) => fault.index === index) ? [] : [{ mark, index }]));
        expect(await call("check", { marks })).toEqual(asJson({ faults }));
        expect(await call("text", { marks, time })).toEqual(asJson({ texts: sound.map(({ mark, index }) => ({ index, record: mark.record, ...capacityText(mark, { time }) })), faults }));
        expect(await call("picture", { marks, colors, time, width: 200 })).toEqual(
          asJson({ pictures: sound.map(({ mark, index }) => ({ index, record: mark.record, ...drawCapacity(mark, colors, { time, width: 200 }) })), faults }),
        );
      }),
      { seed: seedOf("procedures/capacity"), numRuns: 200 },
    );
  });

  it("give the small form of each part, and refuse a glyph that is not known or a color that is not safe", async () => {
    const parts = LEVELS.map((level, index) => ({ record: String(index), level, label: `Part <${String(index)}>`, state: "on" as const, glyph: "ring" as const }));
    const chipColors = { levels: colors.levels, accent: colors.accent };
    expect(await call("partChip", { parts, colors: chipColors, width: 80 })).toEqual(asJson({ chips: parts.map(({ glyph, ...part }) => ({ record: part.record, ...drawPartChip(part, glyph, chipColors, { width: 80 }) })) }));
    for (const wrong of [{ parts: [{ ...parts[0], glyph: "cloud" }], colors: chipColors }, { parts, colors: { ...chipColors, accent: '"><script>' } }, { parts, colors: chipColors, width: 0 }]) {
      await expect(call("partChip", wrong)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    }
  });

  it("give one span, the metrics and one log record, with counts and no text of a part: capacity.partChip", async () => {
    await call("partChip", { parts: [{ record: SECRET, level: "ok", label: SECRET, state: "off", glyph: "ring" }], colors: { levels: colors.levels, accent: colors.accent } });
    const attributes = { "visuals.charts.procedure": "capacity.partChip", "visuals.capacity.parts": 1, "visuals.capacity.chips": 1 };
    const own = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
    expect(own.map((span) => [span.name, span.attributes])).toEqual([["capacity.partChip model", attributes]]);
    const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
    expect(records.map((record) => [record.body, record.attributes])).toEqual([["capacity.partChip is complete", attributes]]);
    expect(records[0]?.spanContext?.traceId).toBe(own[0]?.spanContext().traceId);
    const points = await capture.metricPoints();
    for (const metric of Object.values(CHARTS_METRICS)) {
      expect(points.filter((point) => point.name === metric).map((point) => point.attributes)).toEqual([{ "visuals.charts.procedure": "capacity.partChip" }]);
    }
    expect(JSON.stringify([own.map(({ name, attributes: all, events }) => ({ name, all, events })), records.map(({ body, attributes: all }) => ({ body, all })), points])).not.toContain(SECRET);
  });

  const dial = (label: string, value = 0.5): CapacityMark => ({ type: "dial", record: "load", kind: "load", level: "ok", label, frame: frameAt(0), across: EAST, radius: 1, value });

  it("keep the index of a mark after a mark with a fault", async () => {
    const result = (await call("text", { marks: [dial("Wrong", 4), dial("Load")] })) as CapacityTextOutput;
    expect(result.texts.map(({ index, line }) => [index, line])).toEqual([[1, "Load: 50%. OK."]]);
    expect(result.faults.map(({ index, code }) => [index, code])).toEqual([[0, "value"]]);
  });

  it.each([
    ["check", { marks: [{ ...dial("Load"), type: "cloud" }] }],
    ["text", { marks: [{ ...dial("Load"), value: "half" }] }],
    ["picture", { marks: [dial("Load")] }],
    ["picture", { marks: [dial("Load")], colors: { ...colors, held: '"><script>' } }],
    ["picture", { marks: Array.from({ length: CAPACITY_MAX_PICTURES + 1 }, () => dial("Load")), colors }],
  ])("refuse an input of a wrong form: capacity.%s", async (name, input) => {
    await expect(call(name, input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it.each([
    ["check", {}, {}],
    ["text", {}, { "visuals.capacity.texts": 1 }],
    ["picture", { colors }, { "visuals.capacity.pictures": 1 }],
  ])("give one span, the metrics and one log record, with counts and no text of a mark: capacity.%s", async (name, rest, counts) => {
    await call(name, { marks: [dial(SECRET)], ...rest });
    const attributes = { "visuals.charts.procedure": `capacity.${name}`, "visuals.capacity.marks": 1, "visuals.capacity.faults": 0, ...counts };
    const spans = await capture.spans();
    const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
    expect(own.map((span) => [span.name, span.attributes])).toEqual([[`capacity.${name} model`, attributes]]);
    const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
    expect(records.map((record) => [record.body, record.attributes])).toEqual([[`capacity.${name} is complete`, attributes]]);
    expect(records[0]?.spanContext?.traceId).toBe(own[0]?.spanContext().traceId);
    const points = await capture.metricPoints();
    for (const metric of Object.values(CHARTS_METRICS)) {
      expect(points.filter((point) => point.name === metric).map((point) => point.attributes)).toEqual([{ "visuals.charts.procedure": `capacity.${name}` }]);
    }
    const signals = [...spans.map(({ name: span, attributes: all, events }) => ({ span, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
    expect(JSON.stringify(signals)).not.toContain(SECRET);
  });
});

describe("the context of a call", () => {
  it("puts the span of the procedure in the trace of the caller", async () => {
    await trace.getTracer("caller").startActiveSpan("caller", async (span) => {
      await call("check", { marks: [] });
      span.end();
    });
    const spans = await capture.spans();
    const own = spans.find((span) => span.name === "capacity.check model");
    expect(own?.spanContext().traceId).toBe(spans.find((span) => span.name === "caller")?.spanContext().traceId);
  });
});

/** The tests of the procedure of the beats of a graph: the values of the plain functions, the refusals and the telemetry of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { checkPictureRhythms, pictureRhythms } from "@mark1russell7/visuals/graph/rhythm";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, type GraphRhythmOutput } from "./index.ts";

const SECRET = "Private name 7f3c";
const graph = (a: string, beats: Readonly<Record<string, number>>, loop?: number): object => ({ boxes: [a, "b"], routes: [{ id: "link", source: a, target: "b" }], beats, ...(loop === undefined ? {} : { loop }) });

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<GraphRhythmOutput> => client.call(pathToMethod(["graph", "rhythm"]), input) as Promise<GraphRhythmOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

it("gives the exact times of 3 beats and 4 beats, and the one time that they share", async () => {
  const { boxes, routes, text, faults } = await call(graph("a", { a: 3, b: 4 }, 2));
  expect(boxes.map(({ times }) => times.map(({ exact, seconds }) => `${exact}: ${seconds!} s`))).toEqual([["0: 0 s", "1/3: 2/3 s", "2/3: 4/3 s"], ["0: 0 s", "1/4: 1/2 s", "1/2: 1 s", "3/4: 3/2 s"]]);
  expect(routes).toEqual([{ id: "link", source: "a", target: "b", shared: [{ exact: "0", at: 0, seconds: "0", time: 0 }] }]);
  expect([text, faults]).toEqual(["a: 3 beats. b: 4 beats. a and b beat together at 0 of the loop.", []]);
});

it("gives the values of the plain functions, also for counts with a fault", async () => {
  const count = fc.oneof(fc.integer({ min: -1, max: 70 }), fc.constant(2.5));
  await fc.assert(
    fc.asyncProperty(count, count, fc.constantFrom(undefined, 0, 1.5), async (a, b, loop) => {
      const input = { boxes: ["a", "b"], routes: [{ id: "link", source: "a", target: "b" }], beats: { a, b }, loop };
      const { boxes, routes, faults } = await call(graph("a", { a, b }, loop));
      expect({ boxes, routes }).toEqual(pictureRhythms(input));
      expect(faults).toEqual(checkPictureRhythms(input));
    }),
    { seed: seedOf("procedures/graph"), numRuns: 100 },
  );
});

it.each([{ boxes: ["a"], routes: [] }, { boxes: ["a"], routes: [{ id: "x" }], beats: {} }, { boxes: ["a"], routes: [], beats: { a: "3" } }])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record, with counts and no name of a box", async () => {
  await call(graph(SECRET, { [SECRET]: 6, b: 4, gone: 1 }));
  const attributes = { "visuals.charts.procedure": "graph.rhythm", "visuals.graph.boxes": 2, "visuals.graph.routes": 1, "visuals.graph.beats": 10, "visuals.graph.shared": 2, "visuals.graph.faults": 1 };
  const spans = await capture.spans();
  const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["graph.rhythm model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["graph.rhythm is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
  const signals = [...spans.map(({ name, attributes: all, events }) => ({ name, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
  expect(JSON.stringify(signals)).not.toContain(SECRET);
});

/** The tests of the marks procedure: the values of the plain function, the refusals and the telemetry of a call. */
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { cubeForms, type LinkMark, type PointMark } from "@mark1russell7/visuals/marks";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, CUBES_MAX, type MarksCubesOutput } from "./index.ts";

const SECRET = "Private name 7f3c";
const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<MarksCubesOutput> => client.call(pathToMethod(["marks", "cubes"]), input) as Promise<MarksCubesOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

const node = (record: string, x: number): PointMark => ({ type: "point", record, kind: "node", level: "ok", label: `The ${record}`, frame: { at: { x, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } } });
const link = (from: string, to: string): LinkMark => ({ type: "link", record: `${from}-${to}`, kind: "edge", level: "near", label: "An edge", from: { record: from, at: { x: 0, y: 0, z: 0 } }, to: { record: to, at: { x: 8, y: 0, z: 0 } } });

it("gives the cubes of cubeForms, with the record and the label of each mark", async () => {
  const marks = [node("a", 0), node("b", 8), link("a", "b")];
  const { forms } = await call({ marks, size: 1, most: 6 });
  expect(forms).toEqual(cubeForms(marks, { size: 1, most: 6 }).map(({ mark: { record, label }, anchor, cubes }) => ({ record, label, anchor, cubes })));
  expect(forms.map(({ record, cubes }) => [record, cubes.length])).toEqual([["a", 1], ["b", 1], ["a-b", 6]]);
});

it.each([{}, { marks: [{ type: "meter" }] }, { marks: [], size: 0 }, { marks: [], most: 0 }])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("refuses edges that can have more cubes than one call gives, and takes the same edges with a smaller limit", async () => {
  const marks = Array.from({ length: 60 }, (_none, at) => ({ ...link("a", "b"), record: `edge-${String(at)}` }));
  const most = Math.ceil(CUBES_MAX / marks.length) + 1;
  await expect(call({ marks, edge: 0.00001, most })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  const { forms } = await call({ marks, edge: 0.00001, most: 10 });
  expect(forms.reduce((count, { cubes }) => count + cubes.length, 0)).toBe(600);
});

it("gives one span, the metrics and one log record, with counts and no name", async () => {
  await call({ marks: [node(SECRET, 0), node("b", 8)] });
  const attributes = { "visuals.charts.procedure": "marks.cubes", "visuals.marks.count": 2, "visuals.marks.cubes": 2 };
  const spans = await capture.spans();
  const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["marks.cubes model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["marks.cubes is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
  const signals = [...spans.map(({ name, attributes: all, events }) => ({ name, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
  expect(JSON.stringify(signals)).not.toContain(SECRET);
});

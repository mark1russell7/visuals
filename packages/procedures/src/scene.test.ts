/** The tests of the procedure of two scenes: the values of the plain function, the refusals and the telemetry of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { compareScenes } from "@mark1russell7/visuals";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, SCENE_MAX_COORDINATE, SCENE_MAX_PARTS, SCENE_MAX_POINTS, type SceneCompareOutput, type ScenePart } from "./index.ts";

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<SceneCompareOutput> => client.call(pathToMethod(["scene", "compare"]), input) as Promise<SceneCompareOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

/** This function makes a box of a scene as a part: its two opposite corners and its look. */
const box = (record: string, x: number, width = 1, look?: string): ScenePart => ({
  record,
  points: [{ x, y: 0, z: 0 }, { x: x + width, y: 1, z: 1 }],
  ...(look === undefined ? {} : { look }),
});
const scene = fc.array(
  fc.record({ record: fc.constantFrom("a", "b", "c", "d"), x: fc.integer({ min: 0, max: 3 }), width: fc.integer({ min: 1, max: 2 }), look: fc.constantFrom(undefined, "red") }).map(({ record, x, width, look }) => box(record, x, width, look)),
  { maxLength: 8 },
);

it("gives the differences of the plain function, and the count of each kind", async () => {
  await fc.assert(
    fc.asyncProperty(scene, scene, fc.constantFrom(undefined, 0, 1.5), async (before, after, tolerance) => {
      const plain = compareScenes(before, after, { record: (part) => part.record, points: (part) => part.points, look: (part) => part.look ?? "", tolerance });
      const result = await call({ before, after, ...(tolerance === undefined ? {} : { tolerance }) });
      expect(result.differences).toEqual(plain.map((one) => ({ record: one.record, change: one.change, distance: one.distance, before: one.before.length, after: one.after.length })));
      for (const [change, count] of Object.entries(result.counts)) expect(count).toBe(plain.filter((one) => one.change === change).length);
    }),
    { seed: seedOf("procedures/scene"), numRuns: 100 },
  );
});

it("names each kind of change between two layouts of a room", async () => {
  const before = [box("desk", 0), box("lamp", 2), box("chair", 4), box("shelf", 6), box("rug", 8)];
  const after = [box("desk", 0), box("lamp", 5), box("chair", 4, 2), box("rug", 8, 1, "red"), box("plant", 9)];
  expect(await call({ before, after })).toEqual({
    differences: [
      { record: "desk", change: "same", distance: 0, before: 1, after: 1 },
      { record: "lamp", change: "moved", distance: 3, before: 1, after: 1 },
      { record: "chair", change: "changed", distance: 0, before: 1, after: 1 },
      { record: "shelf", change: "removed", distance: 0, before: 1, after: 0 },
      { record: "rug", change: "changed", distance: 0, before: 1, after: 1 },
      { record: "plant", change: "added", distance: 0, before: 0, after: 1 },
    ],
    counts: { added: 1, removed: 1, moved: 1, changed: 2, same: 1 },
  });
});

it.each([
  { before: [] },
  { before: [], after: [{ record: "desk" }] },
  { before: [], after: [{ record: "desk", points: [{ x: 0, y: 0 }] }] },
  { before: [], after: [], tolerance: -1 },
  { before: [], after: [], unit: "m" },
])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("takes a scene at each limit, and refuses a scene above it", async () => {
  const at = (x: number): ScenePart["points"][number] => ({ x, y: 0, z: 0 });
  const many = (count: number): object => ({ before: [], after: Array.from({ length: count }, () => ({ record: "desk", points: [] })) });
  const long = (count: number): object => ({ before: [], after: [{ record: "desk", points: Array.from({ length: count }, () => at(0)) }] });
  const far = (x: number): object => ({ before: [{ record: "desk", points: [at(-x)] }], after: [{ record: "desk", points: [at(x)] }] });
  expect((await call(many(SCENE_MAX_PARTS))).differences).toMatchObject([{ record: "desk", after: SCENE_MAX_PARTS }]);
  expect((await call(long(SCENE_MAX_POINTS))).counts.added).toBe(1);
  expect((await call(far(SCENE_MAX_COORDINATE))).differences).toMatchObject([{ change: "moved", distance: 2 * SCENE_MAX_COORDINATE }]);
  for (const input of [many(SCENE_MAX_PARTS + 1), long(SCENE_MAX_POINTS + 1), far(1e308)]) await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record, with counts and with no name of a record", async () => {
  await call({ before: [box("private-desk", 0), box("lamp", 2)], after: [box("private-desk", 1), box("lamp", 2), box("plant", 9)] });
  const attributes = { "visuals.charts.procedure": "scene.compare", "visuals.scene.before_parts": 2, "visuals.scene.after_parts": 3, "visuals.scene.records": 3, "visuals.scene.different_records": 2 };
  const own = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["scene.compare model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["scene.compare is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
});

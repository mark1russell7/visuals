/** The tests of the zoom procedure: the values of the plain functions, the refusals and the telemetry of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { flatNest, nestBox, type NestNode } from "@mark1russell7/visuals/capacity";
import { openBoxes, zoomSize } from "@mark1russell7/visuals/zoom";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, type ZoomBoxesOutput } from "./index.ts";

const SECRET = "Private name 7f3c";
const root = (record: string): NestNode => ({ record, size: 10, children: [{ record: "a", size: 6, children: [{ record: "a1", size: null }] }, { record: "b", size: 4 }] });
const place = { x: 0, z: 0, w: 4, d: 4, h: 1 };

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<ZoomBoxesOutput> => client.call(pathToMethod(["zoom", "boxes"]), input) as Promise<ZoomBoxesOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

it("gives the boxes that a picture shows, each with a parent that is open", async () => {
  const all = flatNest([nestBox(root("top"), place)]);
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 0, max: 300 }), fc.subarray(["top", "a"]), async (zoom, was) => {
      const { boxes } = await call({ root: root("top"), place, zoom, open: was });
      const open = openBoxes([nestBox(root("top"), place)], (box) => zoomSize(box, { k: zoom }), new Set(was));
      expect(boxes.map(({ record }) => record)).toEqual(all.filter(({ parent }) => parent === undefined || open.has(parent)).map(({ record }) => record));
      expect(boxes.filter((box) => box.open).map(({ record }) => record)).toEqual([...open]);
    }),
    { seed: seedOf("procedures/zoom"), numRuns: 100 },
  );
});

it.each([{ root: root("top"), place }, { root: root("top"), place, zoom: -1 }, { root: { record: "top", size: 1, children: [{ size: 1 }] }, place, zoom: 1 }])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record, with counts and no name of a box", async () => {
  await call({ root: root(SECRET), place, zoom: 60, open: [SECRET] });
  const attributes = { "visuals.charts.procedure": "zoom.boxes", "visuals.zoom.was_open": 1, "visuals.zoom.shown": 3, "visuals.zoom.open": 1 };
  const spans = await capture.spans();
  const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["zoom.boxes model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["zoom.boxes is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
  const signals = [...spans.map(({ name, attributes: all, events }) => ({ name, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
  expect(JSON.stringify(signals)).not.toContain(SECRET);
});

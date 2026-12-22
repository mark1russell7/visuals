/** The tests of the tour procedure: the values of the plain function, the refusals and the telemetry of a call. */
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { checkTour } from "@mark1russell7/visuals/tour";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, TOUR_MAX, type TourCheckOutput } from "./index.ts";

const SECRET = "Private name 7f3c";
const stop = { id: "a", title: SECRET, text: "One." };

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<TourCheckOutput> => client.call(pathToMethod(["tour", "check"]), input) as Promise<TourCheckOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

it("gives the faults of the plain function, also for a stop with the fields of a page", async () => {
  for (const stops of [[], [stop], [stop, stop], [{ id: "", title: "", text: "", view: "all" }]]) expect(await call({ stops })).toEqual({ faults: checkTour(stops) });
});

it.each([{}, { stops: [{ id: "a" }] }, { stops: Array.from({ length: TOUR_MAX + 1 }, () => stop) }])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record, with counts and no text of a stop", async () => {
  await call({ stops: [stop, stop] });
  const attributes = { "visuals.charts.procedure": "tour.check", "visuals.tour.stops": 2, "visuals.tour.faults": 1 };
  const spans = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(spans.map((span) => [span.name, span.attributes])).toEqual([["tour.check model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["tour.check is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.filter(({ name }) => name === metric)).toHaveLength(1);
  expect(JSON.stringify([spans.map((span) => [span.name, span.attributes, span.events]), records.map((record) => [record.body, record.attributes]), points])).not.toContain(SECRET);
});

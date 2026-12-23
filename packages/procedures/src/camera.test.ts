/** The tests of the procedure of the camera: the values of the plain functions, the refusals and the telemetry of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { panView, pinchView, UNIT_VIEW, viewTransform, zoomView, type PictureView } from "@mark1russell7/visuals/graph";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, type CameraMoveOutput, type CameraStep } from "./index.ts";

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<CameraMoveOutput> => client.call(pathToMethod(["camera", "move"]), input) as Promise<CameraMoveOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

const LIMITS = { min: 0.2, max: 4 };
const MOST = 500;
const point = fc.record({ x: fc.integer({ min: -900, max: 900 }), y: fc.integer({ min: -900, max: 900 }) });
const step: fc.Arbitrary<CameraStep> = fc.oneof(
  fc.record({ kind: fc.constant("pan" as const), dx: fc.integer({ min: -900, max: 900 }), dy: fc.integer({ min: -900, max: 900 }) }),
  fc.record({ kind: fc.constant("zoom" as const), at: point, factor: fc.double({ min: 0.1, max: 10, noNaN: true }) }),
  fc.record({ kind: fc.constant("pinch" as const), before: fc.tuple(point, point), after: fc.tuple(point, point) }),
);

it("gives the view of the plain functions after each step", async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(step, { maxLength: 12 }), async (steps) => {
      let view: PictureView = UNIT_VIEW;
      for (const one of steps) {
        if (one.kind === "pan") view = panView(view, one.dx, one.dy, MOST);
        else if (one.kind === "zoom") view = zoomView(view, one.at, one.factor, LIMITS);
        else view = pinchView(view, one.before, one.after, LIMITS, MOST);
      }
      const result = await call({ steps, limits: LIMITS, most: MOST });
      expect(result.view).toEqual(view);
      expect(result.transform).toBe(viewTransform(view));
      expect(result.changed).toBeLessThanOrEqual(steps.length);
    }),
    { seed: seedOf("procedures/camera"), numRuns: 100 },
  );
});

it("does not count a zoom at a limit, and starts from the view of the input", async () => {
  const steps: CameraStep[] = [{ kind: "zoom", at: { x: 5, y: 5 }, factor: 2 }, { kind: "pan", dx: 1, dy: 2 }];
  expect(await call({ view: { x: 10, y: 20, k: 4 }, steps, limits: LIMITS })).toEqual({ view: { x: 11, y: 22, k: 4 }, transform: "translate(11px, 22px) scale(4)", changed: 1 });
});

it.each([
  { steps: [{ kind: "turn", by: 1 }] },
  { steps: [{ kind: "zoom", at: { x: 0, y: 0 }, factor: 0 }] },
  { steps: [], view: { x: 0, y: 0, k: 0 } },
  { steps: [], limits: { min: 4, max: 1 } },
  {},
])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record, with the counts of the steps", async () => {
  await call({ steps: [{ kind: "pan", dx: 1, dy: 2 }, { kind: "pan", dx: 0, dy: 0 }] });
  const attributes = { "visuals.charts.procedure": "camera.move", "visuals.camera.input_steps": 2, "visuals.camera.changed_steps": 1 };
  const own = (await capture.spans()).filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["camera.move model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["camera.move is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
});

/** The tests of the bubble procedure: the values of the plain functions, the refusals and the telemetry of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { backBubble, readTrail, trailText } from "@mark1russell7/visuals/bubble";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, TRAIL_MAX, type BubbleTrailOutput } from "./index.ts";

const SECRET = "Private name 7f3c";
const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = (input: object): Promise<BubbleTrailOutput> => client.call(pathToMethod(["bubble", "trail"]), input) as Promise<BubbleTrailOutput>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

/** A plan holds the orders, the orders hold the check, and the check holds the plan again. So a trail has no last level. */
const ref = (id: string, kind = "graph") => ({ kind, id });
const holds = (id: string, ...inside: readonly string[]) => ({ ...ref(id), bubbles: inside.map((record) => ({ record, label: `The ${record}`, content: ref(record) })) });
const scenes = [holds("plan", "orders", "lost"), holds("orders", "check"), holds("check", "plan")];
const root = ref("plan");

it("gives the start again after open and back, from each place", async () => {
  await fc.assert(
    fc.asyncProperty(fc.nat(7), async (levels) => {
      const path = trailText(Array.from({ length: levels }, (_none, at) => ["orders", "check", "plan"][at % 3]!));
      const start = await call({ root, scenes, path });
      expect([start.path, start.fault, start.open.length]).toEqual([path, null, levels]);
      const inside = await call({ root, scenes, path, open: start.bubbles[0]!.record });
      expect(inside.path).toBe(start.bubbles[0]!.path);
      expect(await call({ root, scenes, path: inside.path, back: 1 })).toEqual(start);
    }),
    { seed: seedOf("procedures/bubble"), numRuns: 30 },
  );
});

it("gives the names and the paths of two open levels, and the bubbles that can open next", async () => {
  expect(await call({ root, scenes, path: "/orders", open: "check" })).toEqual({
    path: "/orders/check",
    scene: ref("check"),
    open: [{ record: "orders", label: "The orders", path: "/orders" }, { record: "check", label: "The check", path: "/orders/check" }],
    bubbles: [{ record: "plan", label: "The plan", path: "/orders/check/plan" }],
    fault: null,
  });
  expect(backBubble(readTrail("/orders/check")!, 5)).toEqual([]);
  expect((await call({ root, scenes, path: "/orders/check", back: 5 })).path).toBe("");
});

it("stays at the last scene that is there, and tells the fault", async () => {
  expect(await call({ root, scenes, open: "lost" })).toMatchObject({ path: "", scene: root, fault: { code: "no-scene" } });
  expect(await call({ root, scenes, path: "/orders/none/check" })).toMatchObject({ path: "/orders", scene: ref("orders"), fault: { code: "unknown-bubble" } });
  expect(await call({ root: ref("x", "film"), scenes })).toMatchObject({ path: "", bubbles: [], fault: { code: "unknown-kind" } });
});

it("takes a path with the largest number of levels, and refuses one level more", async () => {
  const pathOf = (levels: number): string => trailText(Array.from({ length: levels }, (_none, at) => ["orders", "check", "plan"][at % 3]!));
  expect((await call({ root, scenes, path: pathOf(TRAIL_MAX) })).open).toHaveLength(TRAIL_MAX);
  // The path of each output is good for the next call.
  await expect(call({ root, scenes, path: pathOf(TRAIL_MAX), open: "x" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  expect((await call({ root, scenes, path: pathOf(TRAIL_MAX), back: 1, open: "orders" })).open.length).toBeLessThanOrEqual(TRAIL_MAX);
  await expect(call({ root, scenes, path: pathOf(TRAIL_MAX + 1) })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it.each([{ root }, { root, scenes, path: "orders" }, { root, scenes, path: "/a%20b" }, { root, scenes, back: -1 }, { root, scenes: [{ kind: "graph" }] }])("refuses an input of a wrong form", async (input) => {
  await expect(call(input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record, with counts and no name", async () => {
  await call({ root, scenes: [holds("plan", SECRET), holds(SECRET, "check")], open: SECRET });
  const attributes = { "visuals.charts.procedure": "bubble.trail", "visuals.bubble.scenes": 2, "visuals.bubble.depth": 1, "visuals.bubble.next": 1, "visuals.bubble.faults": 0 };
  const spans = await capture.spans();
  const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["bubble.trail model", attributes]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["bubble.trail is complete", attributes]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
  const signals = [...spans.map(({ name, attributes: all, events }) => ({ name, all, events })), ...records.map(({ body, attributes: all }) => ({ body, all })), ...points];
  expect(JSON.stringify(signals)).not.toContain(SECRET);
});

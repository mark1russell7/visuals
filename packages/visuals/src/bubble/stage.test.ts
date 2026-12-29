import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { Vector3 } from "three";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ballOf, Docs, openPage, pixelOf, send, tap, THEME, type BallPick, type Doc } from "../../test/bubble-scenes.ts";
import type { ScenePage } from "../../test/scene-page.ts";
import { stageTelemetry } from "../charts/otel.ts";
import { createStage } from "../stage/stage.ts";
import { FLIGHT_TIME, bubbleSpace, outerPoint } from "./fit.ts";
import { createBubbleStage, type BubbleStage, type BubbleStageOptions } from "./stage.ts";
import { BUBBLE_FAULT_MESSAGE, BUBBLE_METRICS, BUBBLE_SPAN } from "./telemetry.ts";
import type { BubbleTrail } from "./trail.ts";
import { bubbleAlong } from "./model.ts";

const capture = captureTelemetry();
let unregister: () => void = () => undefined;
beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

/** Three documents, one in the other: a plan holds the orders, and the orders hold the check. */
const DOCS: Readonly<Record<string, Doc>> = {
  plan: { names: ["a", "b", "c"], bubbles: [ballOf("orders", 1, 1.6), ballOf("object", 5, 1.2, "crate", "object")] },
  orders: { names: ["pay", "ship"], bubbles: [ballOf("check", 1, 1.4)] },
  check: { names: ["read", "sum", "sign"] },
};
const FLIGHT_FRAMES = Math.ceil(FLIGHT_TIME / 16) + 1;

interface Opened {
  readonly page: ScenePage;
  readonly docs: Docs;
  readonly objects: Docs;
  readonly bubbles: BubbleStage<BallPick>;
  readonly selects: (readonly [BallPick | undefined, BubbleTrail])[];
  readonly hovers: (readonly [BallPick | undefined, BubbleTrail])[];
  readonly trails: BubbleTrail[];
  readonly faults: string[];
}

function open(docs: Docs = new Docs(DOCS), options: Partial<BubbleStageOptions<BallPick>> = {}, less: () => boolean = () => false): Opened {
  const page = openPage(less);
  const objects = new Docs({ crate: { names: ["crate"] } });
  const selects: (readonly [BallPick | undefined, BubbleTrail])[] = [];
  const hovers: (readonly [BallPick | undefined, BubbleTrail])[] = [];
  const trails: BubbleTrail[] = [];
  const faults: string[] = [];
  const bubbles = createBubbleStage<BallPick>(page.host as unknown as HTMLElement, {
    sources: { graph: docs, object: objects },
    root: { kind: "graph", id: "plan" },
    rootLabel: "The plan",
    theme: THEME,
    label: "A plan",
    onSelect: (pick, trail) => selects.push([pick, trail]),
    onHover: (pick, trail) => hovers.push([pick, trail]),
    onTrail: (trail) => trails.push(trail),
    onFault: ({ code }, bubble) => faults.push(`${bubble?.record ?? "the first scene"}: ${code}`),
    ...options,
  });
  if (bubbles === undefined) throw new Error("the fake page has no stage");
  page.frame(3);
  return { page, docs, objects, bubbles, selects, hovers, trails, faults };
}

const ORDERS = DOCS["plan"]!.bubbles![0]!;

/** This function gives the space of the bubble of the orders. Its scene has a bubble of its own, so the extent has the points of that ball. */
function bubbleSpaceOf(docs: Docs): ReturnType<typeof bubbleSpace> {
  const { content, bubbles = [] } = docs.scene("orders")!;
  const [ball] = bubbles;
  const around = ball === undefined ? [] : [-1, 1].flatMap((way) => [{ ...ball.center, x: ball.center.x + way * ball.radius }, { ...ball.center, y: ball.center.y + way * ball.radius }, { ...ball.center, z: ball.center.z + way * ball.radius }]);
  return bubbleSpace({ ...content.extent, corners: [...content.extent.corners, ...around] }, ORDERS);
}

describe("a stage with bubbles", () => {
  it("puts each point of the content where the glass is, with the same depth as the scene around it", () => {
    const { docs, bubbles, page } = open();
    bubbles.stage.setView(() => ({ target: ORDERS.center, polar: 1.1, azimuth: 0.4, distance: 6 }), false);
    page.frame(3);
    const outer = docs.of("plan").camera!;
    const inner = docs.of("orders").camera!;
    expect(inner).not.toBe(outer);
    const space = bubbleSpaceOf(docs);
    for (const point of [new Vector3(0, 0.5, 0), new Vector3(2, 1, 0.5), new Vector3(1, 3, -1)]) {
      const at = outerPoint(space, point);
      const [seen, wanted] = [point.clone().project(inner), new Vector3(at.x, at.y, at.z).project(outer)];
      expect([seen.x, seen.y, seen.z].map((value) => value.toFixed(6))).toEqual([wanted.x, wanted.y, wanted.z].map((value) => value.toFixed(6)));
    }
    bubbles.dispose();
  });

  it("gives a tap on a node in a live bubble the same value and the same function as on a stage of its own", () => {
    const { docs, bubbles, page, selects, trails } = open();
    bubbles.stage.setView(() => ({ target: ORDERS.center, polar: 1.3, azimuth: 0, distance: 6 }), false);
    page.frame(3);
    tap(bubbles.stage.canvas, pixelOf(docs.of("plan").camera!, outerPoint(bubbleSpaceOf(docs), { x: 2, y: 0.5, z: 0 })));
    const inBubble = selects.at(-1)!;
    expect(inBubble).toEqual([{ ball: "ship", from: "orders" }, ["orders"]]);
    // The tap did not fly.
    expect([bubbles.trail(), trails]).toEqual([[], []]);
    // The ball in the bubble has the highlight of the selection.
    page.frame(2);
    expect(docs.of("orders").highlights).toEqual({ pay: 0, ship: 2 });
    bubbles.dispose();

    // The same document on a plain stage gives the same value.
    const plain = openPage();
    const own = new Docs(DOCS);
    const picks: unknown[] = [];
    const stage = createStage(plain.host as unknown as HTMLElement, { content: own.scene("orders")!.content, theme: THEME, label: "The orders", views: { home: () => ({ target: { x: 2, y: 0.5, z: 0 }, polar: 1.3, azimuth: 0, distance: 6 }) }, home: "home", onSelect: (pick) => picks.push(pick) })!;
    plain.frame(2);
    tap(stage.canvas, pixelOf(own.of("orders").camera!, { x: 2, y: 0.5, z: 0 }));
    expect(picks).toEqual([inBubble[0]]);
    stage.dispose();
  });

  it("shows a change of a document in a bubble in the next picture, and keeps the scene of a document that did not change", async () => {
    const { docs, bubbles, page } = open();
    bubbles.stage.setView(() => ({ target: ORDERS.center, polar: 1.1, azimuth: 0.4, distance: 6 }), false);
    page.frame(3);
    const [made, plans, draws, start] = [docs.of("orders").made, docs.of("plan").made, docs.of("orders").draws, page.now];
    docs.set("orders", { names: ["pay", "ship", "return"] });
    docs.set("orders", { names: ["pay", "ship", "return", "refund"] });
    await Promise.resolve();
    page.frame();
    expect(Object.keys(docs.of("orders").highlights)).toEqual(["pay", "ship", "return", "refund"]);
    expect(docs.of("orders").made).toBe(made + 1);
    expect(docs.of("plan").made).toBe(plans);
    // One more picture, and not two: the old scene is not in the bubble any more.
    expect(docs.of("orders").draws).toBe(draws + 1);
    // One picture is far below the limit of one second.
    expect(page.now - start).toBeLessThanOrEqual(1000);
    bubbles.dispose();
  });
});

describe("the flight", () => {
  const near = (x: number) => ({ target: { ...ORDERS.center, x }, polar: 1.3, azimuth: 0, distance: 9 });

  it("goes into a bubble and back to the same place, two levels deep, with a tap, Enter and Escape", () => {
    const { bubbles, page, docs, trails } = open();
    const { canvas } = bubbles.stage;
    bubbles.stage.setView(() => near(1), false);
    page.frame(3);
    const start = bubbles.stage.place();
    // The top of the glass has no record of the content.
    tap(canvas, pixelOf(docs.of("plan").camera!, { x: 1, y: 3 + 1.45, z: 0 }));
    expect(bubbles.trail()).toEqual([]);
    page.frame(10);
    expect(bubbles.stage.place().distance).toBeLessThan(start.distance);
    expect(bubbles.trail()).toEqual([]);
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders"]);
    const second = bubbles.stage.place();
    send(canvas, "keydown", { key: "Enter" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders", "check"]);
    const escape = send(canvas, "keydown", { key: "Escape" });
    expect(escape.defaultPrevented).toBe(true);
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders"]);
    expect(bubbles.stage.place().distance).toBeCloseTo(second.distance, 6);
    send(canvas, "keydown", { key: "Escape" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual([]);
    const end = bubbles.stage.place();
    expect([end.distance, end.polar, end.azimuth, end.target.x, end.target.y, end.target.z].map((value) => value.toFixed(5))).toEqual([start.distance, start.polar, start.azimuth, start.target.x, start.target.y, start.target.z].map((value) => value.toFixed(5)));
    expect(trails).toEqual([["orders"], ["orders", "check"], ["orders"], []]);
    // With no open bubble, Escape belongs to the page.
    expect(send(canvas, "keydown", { key: "Escape" }).defaultPrevented).toBe(false);
    bubbles.dispose();
  });

  it("shows the same picture on the two sides of the glass at the end of a flight", () => {
    const { bubbles, page, docs } = open();
    bubbles.open("orders");
    let before: Vector3 | undefined;
    for (let at = 0; at < FLIGHT_FRAMES && bubbles.trail().length === 0; at += 1) {
      before = new Vector3(2, 0.5, 0).project(docs.of("orders").camera!);
      page.frame();
    }
    page.frame();
    const after = new Vector3(2, 0.5, 0).project(docs.of("orders").camera!);
    // The last step of the flight is small, and the change of the scene adds no jump.
    expect(Math.hypot(after.x - before!.x, after.y - before!.y)).toBeLessThan(0.02);
    bubbles.dispose();
  });

  it("does not fly for a person who asks for less motion: the camera is in the scene at the next picture", () => {
    const { bubbles, page } = open(undefined, {}, () => true);
    const places: number[] = [];
    bubbles.open("orders");
    expect(bubbles.trail()).toEqual(["orders"]);
    places.push(bubbles.stage.place().distance);
    page.frame(5);
    places.push(bubbles.stage.place().distance);
    expect(places[1]).toBeCloseTo(places[0]!, 9);
    bubbles.go(["orders", "check"]);
    expect(bubbles.trail()).toEqual(["orders", "check"]);
    bubbles.back(2);
    expect(bubbles.trail()).toEqual([]);
    bubbles.dispose();
  });

  it("goes through two levels in one call, and to a different part with no flight", () => {
    const { bubbles, page, trails } = open();
    expect(bubbles.go(["orders", "check"])).toBe(true);
    page.frame(2 * FLIGHT_FRAMES);
    expect(trails).toEqual([["orders"], ["orders", "check"]]);
    expect(bubbles.go(["object"])).toBe(true);
    expect(bubbles.trail()).toEqual(["object"]);
    expect(bubbles.go(["nothing"])).toBe(false);
    expect(bubbles.trail()).toEqual(["object"]);
    bubbles.dispose();
  });

  it("goes back to the place in each scene when the stage starts in a bubble", () => {
    const { bubbles, page } = open(undefined, { trail: ["orders"] });
    const { canvas } = bubbles.stage;
    bubbles.stage.setView(() => ({ target: { x: 2, y: 1, z: 0 }, polar: 1.2, azimuth: 0.3, distance: 9 }), false);
    page.frame(3);
    const start = bubbles.stage.place();
    bubbles.open("check");
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders", "check"]);
    send(canvas, "keydown", { key: "Escape" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.stage.place().distance).toBeCloseTo(start.distance, 6);
    // The person was never in the plan, so the way back ends at its first view.
    send(canvas, "keydown", { key: "Escape" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual([]);
    const [end, home] = [bubbles.stage.place(), open().bubbles.stage.place()];
    expect([end.distance, end.target.x, end.target.y]).toEqual([home.distance, home.target.x, home.target.y].map((value) => expect.closeTo(value, 6)));
    bubbles.dispose();
  });

  it("stays at the place in the scene around a bubble whose scene fails during the flight", () => {
    const check = { names: ["read"], broken: false };
    const { bubbles, page, faults } = open(new Docs({ ...DOCS, check }), { trail: ["orders"] });
    const start = bubbles.stage.place();
    bubbles.open("check");
    page.frame(12);
    check.broken = true;
    page.frame(FLIGHT_FRAMES);
    expect([bubbles.trail(), faults]).toEqual([["orders"], ["check: failed"]]);
    expect(bubbles.stage.place().distance).toBeCloseTo(start.distance, 6);
    bubbles.dispose();
  });

  it("shows all of a document that gets larger after the flight", async () => {
    const wide: Doc = { names: ["pay", "ship", "return", "refund", "close", "file", "store", "send"] };
    const { bubbles, page, docs } = open();
    bubbles.open("orders");
    page.frame(FLIGHT_FRAMES);
    docs.set("orders", wide);
    await Promise.resolve();
    page.frame(2);
    const seen = bubbles.stage.place();
    const wanted = open(new Docs({ ...DOCS, orders: wide }), { trail: ["orders"] }).bubbles.stage.place();
    expect(seen.distance).toBeCloseTo(wanted.distance, 6);
    expect(seen.target.x).toBeCloseTo(wanted.target.x, 6);
    bubbles.dispose();
  });

  it("starts the flight back at the same picture for a person who is very near a record", () => {
    const { bubbles, page, docs } = open(undefined, { trail: ["orders"] });
    bubbles.stage.setView(() => ({ target: { x: 2, y: 0.5, z: 0 }, polar: 1.2, azimuth: 0.2, distance: 0.01 }), false);
    page.frame(3);
    const place = bubbles.stage.place();
    const point = new Vector3(2.1, 0.55, 0);
    const before = point.clone().project(docs.of("orders").camera!);
    bubbles.back();
    // The first picture of the flight is one step on the way.
    page.frame();
    const after = point.clone().project(docs.of("orders").camera!);
    expect(place.distance).toBeLessThan(3);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.05);
    bubbles.dispose();
  });

  it("opens a bubble on an edge with a tap on its glass", () => {
    const edge = [{ x: 0, y: 2, z: 0 }, { x: 6, y: 2, z: 0 }];
    const docs = new Docs({ plan: { names: ["a", "b", "c", "d"], bubbles: [{ ...ballOf("step", 0, 1), center: bubbleAlong(edge)! }] }, step: { names: ["x"] } });
    const { bubbles, page } = open(docs);
    tap(bubbles.stage.canvas, pixelOf(docs.of("plan").camera!, { x: 3, y: 2.9, z: 0 }));
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["step"]);
    bubbles.dispose();
  });

  it("goes back to the start when a person presses Escape on the way in", () => {
    const { bubbles, page, trails } = open();
    const start = bubbles.stage.place();
    bubbles.open("orders");
    page.frame(12);
    send(bubbles.stage.canvas, "keydown", { key: "Escape" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual([]);
    expect(trails).toEqual([]);
    expect(bubbles.stage.place().distance).toBeCloseTo(start.distance, 6);
    bubbles.dispose();
  });

  it("stops at a key that moves the camera, and Enter opens a bubble again after it", () => {
    const { bubbles, page } = open();
    bubbles.open("orders");
    page.frame(12);
    send(bubbles.stage.canvas, "keydown", { key: "ArrowLeft" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual([]);
    send(bubbles.stage.canvas, "keydown", { key: "Enter" });
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders"]);
    bubbles.dispose();
  });

  it("shows a change of a document during a flight at the end of the flight, and the flight goes on", async () => {
    const { bubbles, page, docs } = open();
    bubbles.open("orders");
    page.frame(12);
    const way = bubbles.stage.place().distance;
    docs.set("plan", { names: ["a"], bubbles: DOCS["plan"]!.bubbles! });
    docs.set("orders", { names: ["pay", "ship", "new"], bubbles: DOCS["orders"]!.bubbles! });
    await Promise.resolve();
    page.frame();
    expect(bubbles.trail()).toEqual([]);
    expect(Math.abs(bubbles.stage.place().distance / way - 1)).toBeLessThan(0.2);
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders"]);
    expect(Object.keys(docs.of("orders").highlights)).toEqual(["pay", "ship", "new"]);
    bubbles.dispose();
  });

  it("goes to the longest part of the trail that is there after a change", async () => {
    const { bubbles, page, docs, trails } = open(undefined, { trail: ["orders", "check"] });
    expect(bubbles.trail()).toEqual(["orders", "check"]);
    docs.set("orders", { names: ["pay"] });
    await Promise.resolve();
    page.frame();
    expect(bubbles.trail()).toEqual(["orders"]);
    expect(trails).toEqual([["orders"]]);
    bubbles.dispose();
  });
});

describe("the other parts of the stage", () => {
  it("keeps the scene around a bubble that has no scene, and tells of each fault one time", () => {
    const docs = new Docs({ plan: { names: ["a"], bubbles: [ballOf("lost", 0, 1.5), ballOf("strange", 4, 1.5, "x", "film"), ballOf("bad", 8, 1.5)] }, bad: { names: ["x"], broken: true } });
    const { bubbles, page, faults } = open(docs);
    page.frame(5);
    expect(faults.sort()).toEqual(["bad: failed", "lost: no-scene", "strange: unknown-kind"]);
    const draws = docs.of("plan").draws;
    bubbles.stage.refresh();
    page.frame();
    expect(docs.of("plan").draws).toBe(draws + 1);
    expect(bubbles.open("lost")).toBe(false);
    bubbles.dispose();
  });

  it("gives a line of buttons for each level and each bubble", () => {
    const page = openPage();
    const box = (page.document as { createElement(tag: string): { children: unknown[]; readonly textContent: string } }).createElement("div");
    const docs = new Docs(DOCS);
    const bubbles = createBubbleStage<BallPick>(page.host as unknown as HTMLElement, { sources: { graph: docs }, root: { kind: "graph", id: "plan" }, rootLabel: "The plan", trail: ["orders"], theme: THEME, label: "A plan", nav: box as unknown as HTMLElement })!;
    expect(box.textContent).toBe("The planThe ordersThe check");
    bubbles.dispose();
    expect(box.children).toEqual([]);
  });

  it("gives each scene, each watch and the graphics context back at the end", () => {
    const { bubbles, page, docs, objects } = open();
    bubbles.open("orders");
    page.frame(FLIGHT_FRAMES);
    bubbles.dispose();
    bubbles.dispose();
    expect([docs.of("plan").disposed, docs.of("orders").disposed, docs.watches, objects.watches, page.released.length]).toEqual([1, 1, 0, 0, 1]);
    // A stage that ended asks for no scene, so no scene and no watch stays.
    const asked = docs.asked.length;
    expect([bubbles.go(["orders", "check"]), bubbles.open("orders")]).toEqual([false, false]);
    expect([docs.asked.length, docs.watches]).toEqual([asked, 0]);
  });

  it("keeps the first scene and tells the page when its source has none after a change", async () => {
    const { bubbles, page, docs, faults } = open();
    const { made, draws } = docs.of("plan");
    docs.set("plan", undefined);
    await Promise.resolve();
    bubbles.stage.setView(() => ({ target: ORDERS.center, polar: 1.1, azimuth: 0.4, distance: 7 }), false);
    page.frame(2);
    expect(faults).toEqual(["the first scene: no-scene"]);
    expect(docs.of("plan").made).toBe(made);
    expect(docs.of("plan").draws).toBeGreaterThan(draws);
    bubbles.dispose();
  });

  it("is there also when the source cannot watch the first scene, and tells the page", () => {
    class NoWatch extends Docs {
      override watch(id: string, changed: () => void): () => void {
        if (id === "plan") throw new Error("no connection");
        return super.watch(id, changed);
      }
    }
    const { bubbles, page, docs, faults } = open(new NoWatch(DOCS));
    expect(faults).toEqual(["the first scene: failed"]);
    expect(bubbles.open("orders")).toBe(true);
    page.frame(FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders"]);
    bubbles.dispose();
    expect(docs.watches).toBe(0);
  });

  it("shows each change of the scene around a bubble that its source cannot watch", async () => {
    class NoWatch extends Docs {
      override watch(id: string, changed: () => void): () => void {
        if (id === "orders") throw new Error("no connection");
        return super.watch(id, changed);
      }
    }
    const { bubbles, page, docs, faults } = open(new NoWatch(DOCS));
    bubbles.stage.setView(() => ({ target: ORDERS.center, polar: 1.1, azimuth: 0.4, distance: 6 }), false);
    page.frame(3);
    expect(faults).toContain("orders: failed");
    const { draws } = docs.of("orders");
    docs.set("plan", { ...DOCS["plan"]!, names: ["a", "b", "c", "d"] });
    await Promise.resolve();
    page.frame(2);
    expect(Object.keys(docs.of("plan").highlights)).toEqual(["a", "b", "c", "d"]);
    // The scene in the bubble stays.
    expect([docs.of("orders").made, docs.of("orders").draws > draws]).toEqual([1, true]);
    bubbles.dispose();
  });

  it("keeps the buttons of the line for a change with the same bubbles, so a person keeps the focus", async () => {
    const page = openPage();
    const box = (page.document as { createElement(tag: string): { all(name: string): { children: unknown[] }[]; readonly textContent: string } }).createElement("div");
    const docs = new Docs(DOCS);
    const bubbles = createBubbleStage<BallPick>(page.host as unknown as HTMLElement, { sources: { graph: docs }, root: { kind: "graph", id: "plan" }, rootLabel: "The plan", theme: THEME, label: "A plan", nav: box as unknown as HTMLElement })!;
    const rows = (): unknown[] => box.all("bubble-list")[0]!.children;
    const [before] = rows();
    docs.set("plan", { ...DOCS["plan"]!, names: ["a"] });
    await Promise.resolve();
    expect(docs.of("plan").made).toBe(2);
    expect(rows()[0]).toBe(before);
    docs.set("plan", { names: ["a"], bubbles: [{ ...ORDERS, label: "New orders" }] });
    await Promise.resolve();
    expect(box.textContent).toBe("The planNew orders");
    bubbles.dispose();
  });

  it("records a flight as stopped when its next bubble goes away on the way", async () => {
    const { bubbles, page, docs } = open(undefined, { telemetry: stageTelemetry("test") });
    expect(bubbles.go(["orders", "check"])).toBe(true);
    page.frame(4);
    docs.set("orders", { names: ["pay"] });
    page.frame(2 * FLIGHT_FRAMES);
    expect(bubbles.trail()).toEqual(["orders"]);
    bubbles.dispose();
    const spans = (await capture.spans()).filter(({ name }) => name === BUBBLE_SPAN);
    expect(spans.map(({ attributes }) => [attributes["visuals.bubble.end"], attributes["visuals.bubble.depth"]])).toEqual([["stopped", 1]]);
  });

  it("records one span and one count for each flight, and one count and one error record for each fault", async () => {
    const docs = new Docs({ ...DOCS, plan: { names: ["a"], bubbles: [ORDERS, ballOf("lost", 6, 1.5)] } });
    const { bubbles, page } = open(docs, { telemetry: stageTelemetry("test") });
    bubbles.open("orders");
    page.frame(FLIGHT_FRAMES);
    bubbles.back();
    page.frame(4);
    bubbles.dispose();
    const kind = { "visuals.stage.kind": "test" };
    const [way, end] = [{ ...kind, "visuals.bubble.way": "in", "visuals.bubble.end": "arrived" }, { ...kind, "visuals.bubble.way": "back", "visuals.bubble.end": "stopped" }];
    const spans = (await capture.spans()).filter(({ name }) => name === BUBBLE_SPAN);
    expect(spans.map(({ attributes }) => attributes)).toEqual([{ ...way, "visuals.bubble.depth": 1 }, { ...end, "visuals.bubble.depth": 0 }]);
    const fault = { ...kind, "visuals.bubble.fault": "no-scene", "error.type": "no-scene" };
    const points = (await capture.metricPoints()).filter(({ name }) => name.startsWith("visuals.bubble"));
    expect(points.map(({ name, attributes }) => [name, attributes])).toEqual(expect.arrayContaining([[BUBBLE_METRICS.flights, way], [BUBBLE_METRICS.flights, end], [BUBBLE_METRICS.faults, fault]]));
    expect(points).toHaveLength(3);
    const records = (await capture.logRecords()).filter(({ body }) => body === BUBBLE_FAULT_MESSAGE);
    expect(records.map(({ severityText, attributes }) => [severityText, attributes["visuals.bubble.fault"]])).toEqual([["ERROR", "no-scene"]]);
  });
});

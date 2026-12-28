import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import type { WebGLRenderer } from "three";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ScenePage, type ScenePageOptions } from "../../test/scene-page.ts";
import { chartTelemetry } from "../charts/otel.ts";
import { TOWER_ATTRIBUTES, TOWER_SPAN, TOWER_TOGGLE_MESSAGE, TOWER_TOGGLES } from "../edge-tower/telemetry.ts";
import { mountEdgeTower, type EdgeTowerInput } from "./edge-tower.ts";

/** The largest count of the draw calls of a picture: the glass, the round parts, and the blocks with the lines. */
const DRAW_CALLS = 3;

/** The renderers that the scenes made, and the place of the camera in the newest frame. */
const made = vi.hoisted((): { renderers: WebGLRenderer[]; camera: readonly number[] } => ({ renderers: [], camera: [] }));
vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  return {
    ...three,
    WebGLRenderer: class extends three.WebGLRenderer {
      constructor(...input: ConstructorParameters<typeof three.WebGLRenderer>) {
        super(...input);
        made.renderers.push(this);
        const draw = this.render;
        this.render = (scene, camera) => {
          made.camera = camera.position.toArray().map((value) => Math.round(value * 1000) / 1000);
          draw.call(this, scene, camera);
        };
      }
    },
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  made.renderers.length = 0;
});

const RUN = "Web~Server";
/** This function gives a graph with one run of `count` edges. */
const bundle = (count: number) => ({
  nodes: [{ id: "cart", label: "Cart", group: "Web" }, { id: "orders", label: "Orders", group: "Server" }],
  edges: Array.from({ length: count }, (_, at) => ({ id: at + 1, label: `Call ${String(at + 1)}`, source: at % 2 === 0 ? "cart" : "orders", target: at % 2 === 0 ? "orders" : "cart" })),
});

/** This function mounts the towers of a run in a fake page, and it makes three frames. */
function show(count: number, { page: options, ...more }: Partial<EdgeTowerInput> & { readonly page?: ScenePageOptions } = {}) {
  const page = new ScenePage(options);
  for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
  vi.spyOn(performance, "now").mockImplementation(() => page.now);
  const events: [string, unknown][] = [];
  const logs: [string, object][] = [];
  const log = (message: string, attributes: object): void => void logs.push([message, attributes]);
  const input = { rows: bundle(count), props: { label: "The calls" }, emit: (event: string, payload: unknown) => void events.push([event, payload]), logger: { warn: log, error: log }, ...more } as EdgeTowerInput;
  const scene = mountEdgeTower(page.host as unknown as HTMLElement, input);
  page.frame(3);
  const range = page.find("visuals-scene-range");
  return {
    page,
    scene,
    events,
    logs,
    range,
    number: () => page.find("visuals-tower"),
    press: () => {
      page.find("visuals-tower").dispatchEvent(new Event("click"));
      page.frame(120);
    },
    walk: (step: number) => {
      range.value = String(step);
      range.dispatchEvent(new Event("input"));
      page.frame(200);
    },
    calls: () => made.renderers[0]!.info.render.calls,
  };
}

describe("the scene of the towers", () => {
  it.each([2, 20, 200])("draws a run of %i edges with three draw calls: closed, in motion and open", (count) => {
    const { scene, calls, number, page, press } = show(count);
    const closed = calls();
    number().dispatchEvent(new Event("click"));
    page.frame(3);
    const moving = calls();
    page.frame(120);
    const open = calls();
    press();
    expect([closed, moving, open, calls()].map((value) => value > 0 && value <= DRAW_CALLS)).toEqual([true, true, true, true]);
    scene.destroy();
  });

  it("shows the single edges after a press of the number, and joins them again after a second press", () => {
    const { scene, events, number, press, page } = show(68);
    expect([number().getAttribute("aria-label"), number().getAttribute("aria-expanded")]).toEqual(["68 edges between Web and Server", "false"]);
    press();
    expect([number().getAttribute("aria-expanded"), page.waits]).toEqual(["true", 0]);
    press();
    expect(number().getAttribute("aria-expanded")).toBe("false");
    expect(events).toEqual([["split", { run: RUN, open: true, edges: 68 }], ["split", { run: RUN, open: false, edges: 68 }]]);
    scene.destroy();
  });

  it("reaches each window of 200 edges with the keyboard, and a screen reader hears its two ends", () => {
    const { scene, range, events } = show(200);
    expect(range.getAttribute("max")).toBe("200");
    for (let step = 1; step <= 200; step += 1) {
      range.value = String(step);
      range.dispatchEvent(new Event("input"));
      expect(range.getAttribute("aria-valuetext")).toBe(`Call ${String(step)}: from ${step % 2 === 1 ? "Cart to Orders" : "Orders to Cart"}`);
    }
    expect(events).toEqual(Array.from({ length: 200 }, (_, at) => ["pick", { id: at + 1 }]));
    scene.destroy();
  });

  it("turns the camera to the window of the record, also to a window at the back of the tower", () => {
    const { scene, walk } = show(20);
    walk(1);
    const front = made.camera;
    walk(4);
    const back = made.camera;
    expect(front[2]).toBeGreaterThan(0);
    expect(back[2]).toBeLessThan(front[2]!);
    scene.destroy();
  });

  it("keeps the towers that a person opened over new data, and takes a new list of the host", () => {
    const { scene, number, press, page } = show(20);
    press();
    scene.update(bundle(21), { label: "The calls" });
    page.frame(2);
    expect([number().textContent, number().getAttribute("aria-expanded")]).toEqual(["21", "true"]);
    scene.update(bundle(21), { label: "The calls", open: ["no~run"] });
    expect(number().getAttribute("aria-expanded")).toBe("false");
    scene.update(bundle(21), { label: "The calls", open: [RUN] });
    expect(number().getAttribute("aria-expanded")).toBe("true");
    scene.destroy();
    expect(page.listeners.list).toEqual([]);
  });

  it("keeps the focus of the number over new data, and keeps the motion when the host gives the open run back", () => {
    const { scene, number, page, events } = show(20);
    number().focus();
    number().dispatchEvent(new Event("click"));
    page.frame(3);
    const before = number();
    expect(events).toEqual([["split", { run: RUN, open: true, edges: 20 }]]);
    // A host that keeps the state gives the same rows with the new list.
    scene.update(bundle(20), { label: "The calls", open: [RUN] });
    page.frame(1);
    expect([number() === before, page.waits]).toEqual([true, 1]);
    page.frame(120);
    expect(page.waits).toBe(0);
    scene.update(bundle(21), { label: "The calls", open: [RUN] });
    // The values are true or false, because the text of a fake page is very long.
    expect([number() === before, (page.document as { readonly activeElement?: unknown }).activeElement === number()]).toEqual([false, true]);
    scene.destroy();
  });

  it("follows the tower of the selected record to its place in new data", () => {
    const more = (rows: ReturnType<typeof bundle>) => ({ nodes: [{ id: "first", label: "First", group: "First" }, ...rows.nodes], edges: [...rows.edges, ...Array.from({ length: 40 }, (_, at) => ({ id: `f${String(at)}`, label: "", source: "first", target: "cart" }))] });
    const { scene, walk, page } = show(20);
    walk(1);
    const old = made.camera;
    scene.update(more(bundle(20)), { label: "The calls" });
    page.frame(3);
    const moved = made.camera;
    scene.destroy();
    // A scene that starts with the new data and goes to the same record gives the same camera.
    const other = show(20, { rows: more(bundle(20)) });
    const at = Array.from({ length: 60 }, (_, index) => index + 1).find((step) => {
      other.range.value = String(step);
      other.range.dispatchEvent(new Event("input"));
      return other.range.getAttribute("aria-valuetext")?.startsWith("Call 1:") === true;
    })!;
    other.walk(at);
    expect(moved).toEqual(made.camera);
    expect(moved).not.toEqual(old);
    other.scene.destroy();
  });

  it("goes back to all the towers when new data has no such record", () => {
    const { scene, walk, page } = show(20);
    const all = made.camera;
    walk(1);
    expect(made.camera).not.toEqual(all);
    const rows = bundle(20);
    scene.update({ ...rows, nodes: rows.nodes.map((node) => ({ ...node, group: `New ${node.group}` })), edges: rows.edges.map((edge) => ({ ...edge, id: `new ${String(edge.id)}` })) }, { label: "The calls" });
    page.frame(3);
    expect(made.camera).toEqual(all);
    scene.destroy();
  });

  it("leaves out a run with 201 edges and tells why", async () => {
    const { scene, logs, page } = show(201);
    await Promise.resolve();
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs[0])).toContain("201 edges");
    expect(page.find("visuals-scene-note").hidden).toBe(false);
    scene.destroy();
  });

  it("shows the open towers in the still of a browser with no WebGL 2", () => {
    const { scene, page } = show(20, { page: { webgl: false }, props: { label: "The calls", open: [RUN] } });
    const drawn = page.find("visuals-scene-picture").shadow!.textContent;
    expect([page.find("visuals-scene-still").hidden, [...drawn.matchAll(/class="l"/gu)].length]).toEqual([false, 20]);
    scene.destroy();
  });
});

describe("the telemetry of the scene of the towers", () => {
  const capture = captureTelemetry();
  let unregister: () => void = () => undefined;
  beforeAll(() => {
    unregister = capture.register();
  });
  beforeEach(async () => {
    await capture.reset();
  });
  afterAll(async () => {
    unregister();
    await capture.shutdown();
  });

  it("gives a span and a count for each press, and an error record for a press that fails", async () => {
    const emit = vi.fn();
    const { scene, press, logs } = show(20, { telemetry: chartTelemetry(), emit });
    press();
    emit.mockImplementation(() => {
      throw new TypeError("The host is away.");
    });
    // The fake page gives the error of a listener to nobody, as a browser does.
    vi.spyOn(process, "nextTick").mockImplementation(() => undefined);
    press();
    vi.restoreAllMocks();
    const facts = (await capture.spans()).filter(({ name }) => name === TOWER_SPAN).map(({ attributes }) => [attributes[TOWER_ATTRIBUTES.state], attributes[TOWER_ATTRIBUTES.edges], attributes[TOWER_ATTRIBUTES.error]]);
    expect(facts).toEqual([["open", 20, undefined], ["closed", 20, "TypeError"]]);
    expect((await capture.metricPoints()).filter(({ name }) => name === TOWER_TOGGLES)).toHaveLength(2);
    expect(logs).toEqual([[TOWER_TOGGLE_MESSAGE, expect.objectContaining({ "exception.message": "The host is away." })]]);
    scene.destroy();
  });
});

import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import type { WebGLRenderer } from "three";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ScenePage, type ScenePageOptions } from "../../test/scene-page.ts";
import * as catalog from "../catalog.ts";
import { chartTelemetry } from "../charts/otel.ts";
import { CHART_METRICS } from "../charts/telemetry.ts";
import * as capacity from "./capacity.ts";
import * as edgeTower from "./edge-tower.ts";
import * as floor from "./floor.ts";
import * as globeStill from "./globe-still.ts";
import * as globe from "./globe.ts";
import * as graph from "./graph.ts";
import * as lens from "./lens.ts";
import * as orbits from "./orbits.ts";
import * as scrubber from "./scrubber.ts";
import * as slabs from "./slabs.ts";
import * as stage from "./stage.ts";
import * as terrain from "./terrain.ts";
import * as workGraph from "./work-graph.ts";
import { SCENE_FALLBACK_MESSAGE, SCENE_ROW_MESSAGE, type SceneLogger, type SceneMount } from "./shell.ts";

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

type Mount = (element: HTMLElement, input: object) => SceneMount;

const records = [
  catalog.STAGE_SCENE_RECORD,
  catalog.GLOBE_SCENE_RECORD,
  catalog.GLOBE_STILL_SCENE_RECORD,
  catalog.ORBITS_SCENE_RECORD,
  catalog.FLOOR_SCENE_RECORD,
  catalog.SLABS_SCENE_RECORD,
  catalog.TERRAIN_SCENE_RECORD,
  catalog.WORK_GRAPH_SCENE_RECORD,
  catalog.EDGE_TOWER_SCENE_RECORD,
  catalog.CAPACITY_SCENE_RECORD,
  catalog.LENS_SCENE_RECORD,
  catalog.GRAPH_SCENE_RECORD,
  catalog.SCRUBBER_SCENE_RECORD,
];
type Record = (typeof records)[number];

const modules = { capacity, "edge-tower": edgeTower, floor, globe, "globe-still": globeStill, graph, lens, orbits, scrubber, slabs, stage, terrain, "work-graph": workGraph } as unknown as { readonly [name: string]: { readonly [name: string]: Mount } };
const mountOf = ({ module: { href, export: name } }: Record): Mount => modules[href.split("/").pop()!.replace(/\.js$/, "")]![name]!;

afterEach(() => {
  vi.unstubAllGlobals();
  made.renderers.length = 0;
});

/** This function makes a page and puts its globals in place. */
function pageOf(options?: ScenePageOptions): ScenePage {
  const page = new ScenePage(options);
  for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
  vi.spyOn(performance, "now").mockImplementation(() => page.now);
  return page;
}

/** This function mounts the preview of a record, and it makes three frames. */
function show(record: Record, page: ScenePage, more: object = {}): { readonly scene: SceneMount; readonly logs: [string, string, object][]; readonly events: [string, unknown][] } {
  const logs: [string, string, object][] = [];
  const events: [string, unknown][] = [];
  const logger: SceneLogger = { warn: (message, attributes) => void logs.push(["warn", message, attributes]), error: (message, attributes) => void logs.push(["error", message, attributes]) };
  const scene = mountOf(record)(page.host as unknown as HTMLElement, { ...record.preview, emit: (event: string, payload: unknown) => void events.push([event, payload]), logger, ...more });
  page.frame(3);
  return { scene, logs, events };
}

const state = (page: ScenePage): string | null => page.find("visuals-scene").getAttribute("data-state");

/** The scenes with a WebGL picture, and the scenes that need none. */
const WEBGL = records.filter(({ id }) => !["scene.globe-still", "scene.graph", "scene.scrubber"].includes(id));
/** The scenes with a loop of frames on a canvas. */
const DRAWN = [...WEBGL, catalog.GRAPH_SCENE_RECORD];
const cases = (list: readonly Record[]) => list.map((record) => [record.id, record] as const);

/** This function gives the rows of a record with one more row in its first part. The row has no field. */
function withBadRow({ preview: { rows } }: Record): { readonly rows: object; readonly part: string; readonly index: number } {
  const [part, list] = Object.entries(rows)[0] as [string, readonly object[]];
  return { rows: { ...rows, [part]: [...list, {}] }, part, index: list.length };
}

describe("the mounts of the scenes", () => {
  it.each(cases(records))("%s draws its preview with no log and no fault", async (_id, record) => {
    const page = pageOf();
    const { scene, logs } = show(record, page);
    await Promise.resolve();
    expect([state(page), logs]).toEqual(["ready", []]);
    expect(page.find("visuals-scene").getAttribute("aria-label")).toBe(record.preview.props.label);
    scene.destroy();
  });

  it.each(cases(records))("%s leaves out a row with a fault, logs its field and draws the other rows", async (_id, record) => {
    const page = pageOf();
    const { rows, part, index } = withBadRow(record);
    const { scene, logs } = show(record, page, { rows });
    await Promise.resolve();
    expect(state(page)).toBe("ready");
    expect(logs).toHaveLength(1);
    expect(logs[0]?.slice(0, 2)).toEqual(["warn", SCENE_ROW_MESSAGE]);
    expect(logs[0]?.[2]).toMatchObject({ "visuals.chart.kind": record.id, "visuals.chart.part": expect.stringMatching(new RegExp(`^${part}\\[${String(index)}\\]\\.`)) });
    expect(page.find("visuals-scene-note").hidden).toBe(false);
    scene.destroy();
  });

  it.each(cases(records))("%s does not throw for data of a wrong kind, and it shows that it has no data", async (_id, record) => {
    for (const rows of [undefined, null, 7, "text", [], {}, { [Object.keys(record.preview.rows)[0]!]: 3 }]) {
      const page = pageOf();
      const { scene } = show(record, page, { rows });
      expect([rows, state(page)]).toEqual([rows, "empty"]);
      scene.update(record.preview.rows, record.preview.props);
      expect(state(page)).toBe("ready");
      scene.destroy();
    }
  });

  it.each(cases(records))("%s leaves no node, no listener, no observer, no frame and no timer after destroy", (_id, record) => {
    const page = pageOf();
    const { scene } = show(record, page);
    expect(page.listeners.list.length).toBeGreaterThan(0);
    scene.destroy();
    scene.destroy();
    scene.update(record.preview.rows, record.preview.props);
    expect({ nodes: page.host.children.length, listeners: page.listeners.list.map(({ type }) => type), observers: page.observers.size, frames: page.waits, timers: page.timers }).toEqual({ nodes: 0, listeners: [], observers: 0, frames: 0, timers: 0 });
  });
});

describe("the memory of the graphics card", () => {
  it.each(cases(WEBGL))("%s gives back each object and its context in 20 mounts", (_id, record) => {
    const page = pageOf();
    const used: number[] = [];
    for (let time = 0; time < 20; time += 1) {
      const { scene } = show(record, page);
      const { info } = made.renderers[time]!;
      used.push(info.memory.geometries);
      scene.update({ ...record.preview.rows }, record.preview.props);
      page.frame(2);
      scene.destroy();
    }
    expect(Math.min(...used)).toBeGreaterThan(0);
    // The count does not grow from one mount to the next mount.
    expect(new Set(used).size).toBe(1);
    expect(made.renderers.map(({ info }) => ({ ...info.memory, programs: info.programs?.length ?? 0 }))).toEqual(Array.from({ length: 20 }, () => ({ geometries: 0, textures: 0, programs: 0 })));
    expect([page.contexts.length, page.released.length]).toEqual([20, 20]);
  });

  it.each(cases(WEBGL))("%s holds the same count of objects after 20 updates", (_id, record) => {
    const page = pageOf();
    const { scene } = show(record, page);
    const { info } = made.renderers[0]!;
    const first = { ...info.memory };
    for (let time = 0; time < 20; time += 1) {
      scene.update({ ...record.preview.rows }, record.preview.props);
      page.frame(2);
    }
    expect({ ...info.memory }).toEqual(first);
    expect(made.renderers).toHaveLength(1);
    scene.destroy();
  });
});

describe("a scene that is not on the screen", () => {
  it.each(cases(DRAWN))("%s asks for no frame, also after new data, and it draws again on the screen", (_id, record) => {
    const page = pageOf();
    const { scene } = show(record, page);
    page.screen(false);
    page.frame(3);
    expect(page.waits).toBe(0);
    scene.update({ ...record.preview.rows }, record.preview.props);
    expect(page.waits).toBe(0);
    page.screen(true);
    expect(page.waits).toBeGreaterThan(0);
    scene.destroy();
  });

  it("the scrubber asks for no frame, and its replay goes on with a timer for the other blocks", () => {
    const page = pageOf();
    const { scene, events } = show(catalog.SCRUBBER_SCENE_RECORD, page, { props: { at: "2026-03-01T06:00:00Z", play: true } });
    page.screen(false);
    page.frame(1);
    expect([page.waits, page.timers]).toEqual([0, 1]);
    const before = events.length;
    page.timer(250);
    expect(events.length).toBeGreaterThan(before);
    expect(events.at(-1)).toMatchObject(["time", { playing: true }]);
    scene.destroy();
    expect(page.timers).toBe(0);
  });
});

describe("a host with no picture", () => {
  it.each(cases(WEBGL))("%s shows a still or the table with no WebGL, and it logs one error record", async (_id, record) => {
    const page = pageOf({ webgl: false });
    const { scene, logs } = show(record, page);
    await Promise.resolve();
    const still = page.find("visuals-scene-still");
    const table = page.find("visuals-scene-data");
    expect([state(page), !still.hidden || table.open]).toEqual(["fallback", true]);
    if (table.open) expect(page.find("visuals-scene-sheet").textContent).toContain(String((Object.values(record.preview.rows)[0] as readonly { readonly label: string }[])[0]?.label));
    expect(page.find("visuals-scene-note").textContent).toContain("no WebGL 2");
    expect(logs).toEqual([["error", SCENE_FALLBACK_MESSAGE, expect.objectContaining({ "visuals.chart.kind": record.id, "visuals.chart.part": "webgl" })]]);
    // New data does not log the same error again.
    scene.update({ ...record.preview.rows }, record.preview.props);
    await Promise.resolve();
    expect([state(page), logs.length]).toEqual(["fallback", 1]);
    scene.destroy();
    expect([page.host.children.length, page.listeners.list.length]).toEqual([0, 0]);
  });

  it("the graph shows the table when the browser gives no 2D canvas", () => {
    const page = pageOf({ flat: false });
    const { scene } = show(catalog.GRAPH_SCENE_RECORD, page);
    expect([state(page), page.find("visuals-scene-data").open]).toEqual(["fallback", true]);
    scene.destroy();
  });

  it("an error of the picture gives the table and one error record, and the next data brings the picture back", async () => {
    const page = pageOf();
    const record = catalog.STAGE_SCENE_RECORD;
    const props = Object.defineProperty({}, "names", { get: () => { throw new TypeError("The names are broken."); } });
    const { scene, logs } = show(record, page, { props });
    await Promise.resolve();
    expect([state(page), page.find("visuals-scene-data").open, logs.length]).toEqual(["fallback", true, 1]);
    expect(logs[0]).toMatchObject(["error", SCENE_FALLBACK_MESSAGE, { "visuals.chart.part": "picture", "visuals.chart.reason": "The names are broken." }]);
    scene.update(record.preview.rows, record.preview.props);
    expect([state(page), page.find("visuals-scene-data").open]).toEqual(["ready", false]);
    scene.destroy();
    expect([page.contexts.length - page.released.length, page.listeners.list.length]).toEqual([0, 0]);
  });

  it("a logger with no error function gets the record as a warning", async () => {
    const page = pageOf({ webgl: false });
    const warn = vi.fn();
    const { scene } = show(catalog.GLOBE_SCENE_RECORD, page, { logger: { warn } });
    await Promise.resolve();
    expect(warn).toHaveBeenCalledWith(SCENE_FALLBACK_MESSAGE, expect.anything());
    scene.destroy();
  });

  it.each(cases(WEBGL))("%s shows the fallback while its context is lost, and its picture after the context comes back", async (_id, record) => {
    const page = pageOf();
    const { scene, logs } = show(record, page);
    const canvas = page.contexts[0]!;
    const lost = new Event("webglcontextlost", { cancelable: true });
    canvas.dispatchEvent(lost);
    await Promise.resolve();
    // A browser gives the context back only after a cancelled event.
    expect(lost.defaultPrevented).toBe(true);
    expect([state(page), page.find("visuals-scene-live").hidden]).toEqual(["fallback", true]);
    expect(!page.find("visuals-scene-still").hidden || page.find("visuals-scene-data").open).toBe(true);
    expect(logs).toEqual([["error", SCENE_FALLBACK_MESSAGE, expect.objectContaining({ "visuals.chart.part": "context" })]]);
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    page.frame(2);
    expect([state(page), page.find("visuals-scene-live").hidden, page.find("visuals-scene-still").hidden, page.find("visuals-scene-data").open]).toEqual(["ready", false, true, false]);
    scene.destroy();
  });
});

describe("the walk through the records", () => {
  const { GLOBE_SCENE_RECORD: globeRecord } = catalog;

  it("gives a name to each step for a screen reader, and it tells the host which record a person chose", () => {
    const page = pageOf();
    const { scene, events } = show(globeRecord, page);
    const range = page.find("visuals-scene-range");
    expect([range.getAttribute("aria-label"), range.getAttribute("max"), range.getAttribute("aria-valuetext")]).toEqual(["Go through the records", "6", "No record"]);
    range.value = "3";
    range.dispatchEvent(new Event("input"));
    expect(events).toEqual([["pick", { id: "la-paz" }]]);
    expect(range.getAttribute("aria-valuetext")).toMatch(/^La Paz.*3,640 m.*$/);
    expect(page.find("visuals-scene-readout").textContent).toBe(range.getAttribute("aria-valuetext"));
    // The record that goes away takes the choice with it.
    scene.update({ points: globeRecord.preview.rows.points.slice(0, 2) }, globeRecord.preview.props);
    expect(events.at(-1)).toEqual(["pick", { id: null }]);
    expect(range.value).toBe("0");
    scene.destroy();
  });

  it("keeps the choice over new data that still has the record", () => {
    const page = pageOf();
    const { scene, events } = show(globeRecord, page);
    const range = page.find("visuals-scene-range");
    range.value = "2";
    range.dispatchEvent(new Event("input"));
    scene.update({ points: [...globeRecord.preview.rows.points].reverse() }, globeRecord.preview.props);
    expect([events.length, range.value]).toEqual([1, "3"]);
    scene.destroy();
  });
});

describe("the panel of a chosen mark", () => {
  it("moves the camera to the mark and its panel, keeps it there over new data, and moves it back after the last panel", () => {
    const page = pageOf();
    const { FLOOR_SCENE_RECORD: record } = catalog;
    const { scene } = show(record, page);
    const range = page.find("visuals-scene-range");
    const choose = (value: string): readonly number[] => {
      range.value = value;
      range.dispatchEvent(new Event("input"));
      page.frame(200);
      return made.camera;
    };
    page.frame(200);
    const home = made.camera;
    const near = choose("1");
    expect(near).not.toEqual(home);
    const next = choose("2");
    expect(next).not.toEqual(near);
    scene.update({ ...record.preview.rows, facts: record.preview.rows.facts.slice(0, 2) }, record.preview.props);
    page.frame(200);
    expect(made.camera).toEqual(next);
    expect(choose("0")).toEqual(home);
    scene.destroy();
  });
});

describe("the table and the color scheme", () => {
  it.each(cases(records.filter(({ id }) => id !== "scene.scrubber")))("%s gives each row of its data as a table that a person opens", (_id, record) => {
    const page = pageOf();
    const { scene } = show(record, page);
    const data = page.find("visuals-scene-data");
    expect(page.find("visuals-scene-sheet").children).toHaveLength(0);
    data.open = true;
    data.dispatchEvent(new Event("toggle"));
    const text = page.find("visuals-scene-sheet").textContent;
    for (const row of Object.values(record.preview.rows)[0] as readonly { readonly label: string }[]) expect(text).toContain(row.label);
    data.open = false;
    data.dispatchEvent(new Event("toggle"));
    expect(page.find("visuals-scene-sheet").children).toHaveLength(0);
    scene.destroy();
  });

  it.each(cases(DRAWN))("%s follows the color scheme of its page and keeps its picture", (_id, record) => {
    const page = pageOf();
    const { scene } = show(record, page);
    const root = page.find("visuals-scene");
    expect(root.getAttribute("data-scheme")).toBe("light");
    page.scheme = "dark";
    root.dispatchEvent(Object.assign(new Event("transitionend"), { propertyName: "outline-color" }));
    expect([root.getAttribute("data-scheme"), state(page), made.renderers.length]).toEqual(["dark", "ready", record.id === "scene.graph" ? 0 : 1]);
    // The theme of the host is stronger than the page.
    scene.update(record.preview.rows, record.preview.props, { scheme: "light" });
    expect(root.getAttribute("data-scheme")).toBe("light");
    scene.destroy();
  });

  it("the graph and the globe draw the shapes of splay", () => {
    for (const [record, rows] of [
      [catalog.GRAPH_SCENE_RECORD, { nodes: [{ id: "a", label: "First" }, { id: "b" }], edges: [{ source: "a", target: "b" }] }],
      [catalog.GLOBE_SCENE_RECORD, { places: [{ point: { lat: 1, lon: 2 }, value: 3 }] }],
      [catalog.GLOBE_STILL_SCENE_RECORD, { places: [{ point: { lat: 1, lon: 2 }, label: "One" }] }],
    ] as const) {
      const page = pageOf();
      const { scene } = show(record, page, { rows, props: {} });
      expect([record.id, state(page)]).toEqual([record.id, "ready"]);
      scene.destroy();
    }
  });
});

describe("the telemetry of the scenes", () => {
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
  /** This function gives the cause, the state and the type of the error of each render of a kind: from the spans, and from the points of a metric. */
  const facts = async (kind: string) => {
    const of = (attributes: { readonly [name: string]: unknown }) => [attributes["visuals.chart.cause"], attributes["visuals.chart.state"], attributes["error.type"]];
    const mine = (attributes: { readonly [name: string]: unknown }): boolean => attributes["visuals.chart.kind"] === kind;
    const points = (await capture.metricPoints()).filter(({ attributes }) => mine(attributes));
    const pointsOf = (metric: string) => points.filter(({ name }) => name === metric).map(({ attributes }) => of(attributes));
    return { spans: (await capture.spans()).filter(({ attributes }) => mine(attributes)).map(({ attributes }) => of(attributes)), renders: pointsOf(CHART_METRICS.renders), durations: pointsOf(CHART_METRICS.duration) };
  };

  it.each(cases(records))("%s gives a span, a count and a time for each render", async (_id, record) => {
    const page = pageOf();
    const { scene } = show(record, page, { telemetry: chartTelemetry() });
    scene.update({}, {});
    scene.destroy();
    const expected = [["create", "ready", undefined], ["data", "empty", undefined]];
    expect(await facts(record.id)).toEqual({ spans: expected, renders: expected, durations: expected });
  });

  it.each(cases(WEBGL))("%s gives the error of its fallback to the span and to the metrics", async (_id, record) => {
    const page = pageOf({ webgl: false });
    const { scene } = show(record, page, { telemetry: chartTelemetry() });
    scene.destroy();
    const expected = [["create", "fallback", "Error"]];
    expect(await facts(record.id)).toEqual({ spans: expected, renders: expected, durations: expected });
  });

  it("gives a span for a lost context, for the context that comes back and for a new color scheme", async () => {
    const page = pageOf();
    const record = catalog.STAGE_SCENE_RECORD;
    const { scene } = show(record, page, { telemetry: chartTelemetry() });
    page.contexts[0]!.dispatchEvent(new Event("webglcontextlost"));
    page.contexts[0]!.dispatchEvent(new Event("webglcontextrestored"));
    scene.update(record.preview.rows, record.preview.props, "dark");
    scene.destroy();
    expect((await facts(record.id)).spans).toEqual([["create", "ready", undefined], ["context", "fallback", "Error"], ["context", "ready", undefined], ["theme", "ready", undefined]]);
  });
});

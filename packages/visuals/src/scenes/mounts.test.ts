import type { WebGLRenderer } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScenePage, type ScenePageOptions } from "../../test/scene-page.ts";
import * as catalog from "../catalog.ts";
import * as capacity from "./capacity.ts";
import * as floor from "./floor.ts";
import * as globeStill from "./globe-still.ts";
import * as globe from "./globe.ts";
import * as graph from "./graph.ts";
import * as orbits from "./orbits.ts";
import * as scrubber from "./scrubber.ts";
import * as slabs from "./slabs.ts";
import * as stage from "./stage.ts";
import type { SceneLogger, SceneMount } from "./shell.ts";

/** The renderers that the scenes made. */
const made = vi.hoisted((): { renderers: WebGLRenderer[] } => ({ renderers: [] }));
vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  return {
    ...three,
    WebGLRenderer: class extends three.WebGLRenderer {
      constructor(...input: ConstructorParameters<typeof three.WebGLRenderer>) {
        super(...input);
        made.renderers.push(this);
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
  catalog.CAPACITY_SCENE_RECORD,
  catalog.GRAPH_SCENE_RECORD,
  catalog.SCRUBBER_SCENE_RECORD,
];
type Record = (typeof records)[number];

const modules = { capacity, floor, globe, "globe-still": globeStill, graph, orbits, scrubber, slabs, stage } as unknown as { readonly [name: string]: { readonly [name: string]: Mount } };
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

describe("the mounts of the scenes", () => {
  it.each(records.map((record) => [record.id, record] as const))("%s draws its preview with no log and no fault", async (_id, record) => {
    const page = pageOf();
    const { scene, logs } = show(record, page);
    await Promise.resolve();
    expect([state(page), logs]).toEqual(["ready", []]);
    expect(page.find("visuals-scene").getAttribute("aria-label")).toBe(record.preview.props.label);
    scene.destroy();
  });
});

import { checkCatalog, checkRecordTests, validate, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { SHAPES, type Shape } from "@mark1russell7/splay/shapes";
import { afterEach, describe, expect, it, vi } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { ScenePage } from "../test/scene-page.ts";
import * as catalog from "./catalog.ts";

// The contract of the package: each entry with a picture has a component record, and each record has a component that starts and ends.
// A new entry fails here until it has a record in `./catalog`, or a reason in `PARTS`.

const SHAPE_REGISTRY: readonly Shape[] = [...SHAPES, ...catalog.SCENE_SHAPES];
const RECORDS: readonly ComponentRecord[] = Object.values(catalog).filter((one): one is Extract<typeof one, { readonly module: unknown }> => typeof one === "object" && "module" in one);

/** The place where a host serves the files of the build. `./charts/bars` is the file `/shared/visuals/charts/bars.js`. */
const SERVED = "/shared/visuals";
const entryOf = ({ module: { href } }: ComponentRecord): string => `.${href.slice(SERVED.length).replace(/\.js$/, "")}`;

/** The entries of the scenes for a program, each with the record of its component. */
const SCENES: Readonly<Record<string, string>> = {
  "./three": "scene.stage",
  "./globe": "scene.globe",
  "./globe-still": "scene.globe-still",
  "./orbits": "scene.orbits",
  "./floor": "scene.floor",
  "./slabs": "scene.slabs",
  "./capacity-stage": "scene.capacity",
  "./graph": "scene.graph",
  "./scrubber": "scene.scrubber",
};

/** The entries with no component, each with its reason. */
const PARTS: Readonly<Record<string, string>> = {
  ".": "the maths of the camera and of the views",
  "./marks": "the types and the check of the marks, which are rows of scene.stage",
  "./markers": "the marks of a stage, which are rows of scene.stage",
  "./capacity": "the data and the maths of scene.capacity",
  "./labels": "the names of a stage, which each scene has as a prop",
  "./catalog": "the records",
  "./charts": "each chart in one entry, for a page with a bundler",
  "./charts/catalog": "the records of the charts",
  "./charts/core": "the shared parts of the charts",
  "./charts/graph-routes": "the router of the graph chart, which is an option of it",
  "./charts/otel": "the tracer and the meter of the charts",
};

/** The charts that have no record yet. A chart that gets its record leaves this list. */
const WAITS: readonly string[] = ["./charts/chips", "./charts/dag", "./charts/fan", "./charts/held", "./charts/queue", "./charts/ranges", "./charts/stepper", "./charts/table"];

const ENTRIES = Object.keys(packageJson.exports).filter((entry) => !/\.(css|json)$/.test(entry));

/** This function loads the module of an entry from its source. */
const load = (entry: string): Promise<Readonly<Record<string, unknown>>> => import(new URL(`../${(packageJson.exports as Readonly<Record<string, string>>)[entry]!}`, import.meta.url).pathname) as Promise<Readonly<Record<string, unknown>>>;

/** The components of the package: each entry with a picture, and each function `mount…` of the entry of a component. */
const COMPONENTS = (
  await Promise.all(
    ENTRIES.filter((entry) => !(entry in PARTS)).map(async (entry) => {
      const mounts = entry in SCENES ? [] : Object.keys(await load(entry)).filter((name) => /^mount[A-Z]/.test(name));
      return mounts.length === 0 ? [{ entry, mount: undefined }] : mounts.map((mount) => ({ entry, mount }));
    }),
  )
).flat();

/** This function gives the components that have no record. */
function missing(records: readonly ComponentRecord[]): readonly string[] {
  const has = ({ entry, mount }: (typeof COMPONENTS)[number]): boolean => records.some((record) => (entry in SCENES ? record.id === SCENES[entry] : entryOf(record) === entry && record.module.export === mount));
  return COMPONENTS.filter((one) => !has(one)).map(({ entry, mount }) => (mount === undefined ? entry : `${entry} ${mount}`));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the contract of the records of the package", () => {
  it("each component of the package has a record", () => {
    expect(missing(RECORDS).filter((name) => !WAITS.includes(name.split(" ")[0]!))).toEqual([]);
    // The lists have no entry that the package does not have.
    expect([...Object.keys(SCENES), ...Object.keys(PARTS), ...WAITS].filter((entry) => !ENTRIES.includes(entry))).toEqual([]);
  });

  it("finds each record that a person takes out", () => {
    const all = missing(RECORDS).length;
    expect(RECORDS.filter((record) => missing(RECORDS.filter((one) => one !== record)).length === all).map(({ id }) => id)).toEqual([]);
  });

  it("is a correct catalog of splay", () => {
    expect(checkCatalog(RECORDS, SHAPE_REGISTRY)).toMatchObject({ tag: "ok" });
  });

  it("has the same entries for the source and for npm", () => {
    expect(Object.keys(packageJson.publishConfig.exports)).toEqual(Object.keys(packageJson.exports));
  });

  it.each(RECORDS.map((record) => [record.id, record] as const))("%s: each fit passes, each misfit names its field, and its component starts and ends", async (_id, record) => {
    expect(checkRecordTests(record, SHAPE_REGISTRY)).toEqual([]);
    expect([record.tests.fit.length, record.tests.misfit.length].every((count) => count > 0)).toBe(true);
    expect(validate(RECORDS, record.id, record.preview.props, record.preview.rows, SHAPE_REGISTRY)).toEqual([]);

    expect(ENTRIES).toContain(entryOf(record));
    const module = await load(entryOf(record));
    const mount = module[record.module.export];
    expect(typeof mount).toBe("function");

    const page = new ScenePage();
    for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
    const component = (mount as (element: unknown, input: object) => { update(rows: unknown, props: unknown): void; destroy(): void })(page.host, { ...record.preview, emit: () => undefined });
    expect(page.host.children.length).toBeGreaterThan(0);
    page.frame(2);
    component.update(record.preview.rows, record.preview.props);
    component.destroy();
    // A listener of a removed element goes away with the element. No listener stays on the element of the host or on the page.
    const stays = page.listeners.list.filter(({ target }) => target === page.host || target === page.document);
    expect({ nodes: page.host.children.length, listeners: stays.length, observers: page.observers.size, frames: page.waits, timers: page.timers }).toEqual({ nodes: 0, listeners: 0, observers: 0, frames: 0, timers: 0 });
  });
});

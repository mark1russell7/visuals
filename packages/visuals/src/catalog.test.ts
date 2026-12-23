import { checkCatalog, checkRecord, checkRecordTests, validate, type ComponentRecord, type Fixture } from "@mark1russell7/splay/catalog";
import { checkShape, SHAPES, type Shape } from "@mark1russell7/splay/shapes";
import { afterEach, describe, expect, it, vi } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { ScenePage } from "../test/scene-page.ts";
import * as catalog from "./catalog.ts";

// The one contract of the charts and the scenes: each entry with a picture has a component record, and each record has a component that starts and ends.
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
  "./lens": "scene.lens-lanes",
  "./lens-stage": "scene.lens",
  "./graph": "scene.graph",
  "./scrubber": "scene.scrubber",
};

/** The entries with no component, each with its reason. */
const PARTS: Readonly<Record<string, string>> = {
  ".": "the maths of the camera and of the views",
  "./marks": "the types and the check of the marks, which are rows of scene.stage",
  "./markers": "the marks of a stage, which are rows of scene.stage",
  "./capacity": "the data and the maths of scene.capacity",
  "./zoom": "the levels of a nest and their flat picture: a page gives it the boxes as functions and objects, which no row has",
  "./zoom-stage": "the same levels on a stage of the page",
  "./tour": "the stops of a tour: a page gives it a function that moves the picture of the page, which no row has",
  "./graph/canvas": "the camera and the gestures of a canvas: a page gives it its own elements, which no row has",
  "./labels": "the names of a stage, which each scene has as a prop",
  "./gltf": "the export of a scene as a file, which draws nothing",
  "./catalog": "the records",
  "./charts": "each chart in one entry, for a page with a bundler",
  "./charts/bundle": "the bar chart, the line chart and the table view in one file: each has its record under its own entry",
  "./charts/catalog": "the records of the charts",
  "./charts/core": "the shared parts of the charts",
  "./charts/graph-routes": "the router of the graph chart, which is an option of it",
  "./charts/line-layers": "more marks of the line chart, which are an option of it",
  "./charts/otel": "the tracer and the meter of the charts",
};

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

/** This function gives the rows of a fixture as a host gives them: after the check of the first shape of the record that accepts them. */
function checkedRows(record: ComponentRecord, fixture: Fixture): unknown {
  for (const { shape } of record.accepts) {
    const checked = checkShape(SHAPE_REGISTRY.find(({ id }) => id === shape)!, fixture.rows);
    if (checked.tag === "ok") return checked.value;
  }
  throw new Error(`No shape accepts a fixture of ${record.id}.`);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the contract of the records of the package", () => {
  it("each component of the package has a record", () => {
    expect(missing(RECORDS)).toEqual([]);
    // The lists have no entry that the package does not have.
    expect([...Object.keys(SCENES), ...Object.keys(PARTS)].filter((entry) => !ENTRIES.includes(entry))).toEqual([]);
  });

  it("finds each record that a person takes out", () => {
    expect(RECORDS.filter((record) => missing(RECORDS.filter((one) => one !== record)).length === 0).map(({ id }) => id)).toEqual([]);
  });

  it("is a correct catalog of splay", () => {
    expect(checkCatalog(RECORDS, SHAPE_REGISTRY)).toMatchObject({ tag: "ok" });
  });

  it("has the same entries for the source and for npm", () => {
    expect(Object.keys(packageJson.publishConfig.exports)).toEqual(Object.keys(packageJson.exports));
  });

  it.each(RECORDS.map((record) => [record.id, record] as const))("%s passes validate, its fit fixtures, and the field of each misfit", (_id, record) => {
    expect(checkRecord(record, SHAPE_REGISTRY)).toMatchObject({ tag: "ok" });
    expect(checkRecordTests(record, SHAPE_REGISTRY)).toEqual([]);
    expect([record.tests.fit.length, record.tests.misfit.length].every((count) => count > 0)).toBe(true);
    expect(validate(RECORDS, record.id, record.preview.props, record.preview.rows, SHAPE_REGISTRY)).toEqual([]);
  });

  it.each(RECORDS.map((record) => [record.id, record] as const))("%s names a mount function that starts, changes and ends, and nothing of it stays", async (_id, record) => {
    expect(ENTRIES).toContain(entryOf(record));
    const mount = (await load(entryOf(record)))[record.module.export];
    expect(mount).toBeTypeOf("function");

    for (const fixture of [record.preview, ...record.tests.fit]) {
      const page = new ScenePage();
      for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
      const input = { props: fixture.props, rows: checkedRows(record, fixture), emit: () => undefined, logger: { warn: () => undefined } };
      const component = (mount as (element: unknown, input: object) => { update(rows: unknown, props: unknown): void; destroy(): void })(page.host, input);
      expect(page.host.children.length).toBeGreaterThan(0);
      page.frame(2);
      component.update(checkedRows(record, record.preview), record.preview.props);
      component.destroy();
      component.destroy();
      // A listener of a removed element goes away with the element. No listener stays on the element of the host, on the page or on its window.
      const stays = page.listeners.list.filter(({ target }) => target === page.host || target === page.document || target === page.view);
      expect({ nodes: page.host.children.length, listeners: stays.length, observers: page.observers.size, frames: page.waits, timers: page.timers }).toEqual({ nodes: 0, listeners: 0, observers: 0, frames: 0, timers: 0 });
    }
  });
});

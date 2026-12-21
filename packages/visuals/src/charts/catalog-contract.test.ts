/**
 * The contract of the catalog of the charts, for each record at one time.
 *
 * A part of the package is a chart entry of `package.json`. Each part has a record, and each record keeps the contract.
 */
import { readFileSync } from "node:fs";
import { checkCatalog, checkRecord, checkRecordTests, type ComponentRecord, type Fixture } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost, FakeElement } from "../../test/fake-page.ts";
import * as catalog from "./catalog.ts";

/** The chart entries that draw nothing: the shared parts, the records, the telemetry and the router of the graph view. */
const NOT_A_CHART = ["core", "catalog", "otel", "graph-routes"];

const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { readonly exports: Readonly<Record<string, string>> };
const PARTS = Object.keys(manifest.exports)
  .flatMap((name) => /^\.\/charts\/([a-z-]+)$/.exec(name)?.[1] ?? [])
  .filter((part) => !NOT_A_CHART.includes(part))
  .sort();
const RECORDS: readonly ComponentRecord[] = Object.values(catalog);
const partOf = (record: ComponentRecord): string => /^\/shared\/visuals\/charts\/([a-z-]+)\.js$/.exec(record.module.href)?.[1] ?? "";

type Mount = (element: HTMLElement, input: object) => { update(rows: unknown, props: unknown): void; destroy(): void };

/** This function gives the mount function that a record names, from the source of its entry. */
async function mountOf(record: ComponentRecord): Promise<unknown> {
  const entry = (await import(`../charts/${partOf(record)}.ts`)) as Readonly<Record<string, unknown>>;
  return entry[record.module.export];
}

/** This function gives the rows of a fixture as a host gives them: after the check of a shape of the record. A record can accept more than one shape. */
function checkedRows(record: ComponentRecord, fixture: Fixture): unknown {
  for (const { shape } of record.accepts) {
    const checked = checkShape(shapeById(shape)!, fixture.rows);
    if (checked.tag === "ok") return checked.value;
  }
  throw new Error(`No shape accepts a fixture of ${record.id}.`);
}

/** A page that keeps each listener, timer and observer, so a test can see what stays after a chart goes. */
function watchedPage() {
  const host = fakeHost(390);
  const page = host.ownerDocument as Record<string, unknown>;
  const listeners: { readonly target: unknown; readonly signal: AbortSignal | undefined }[] = [];
  const timers = new Set<number>();
  const observers = new Set<object>();
  let timer = 0;
  const listen = (target: unknown) => (_type: string, _listener: unknown, options?: AddEventListenerOptions) => void listeners.push({ target, signal: options?.signal ?? undefined });
  class Observer {
    observe(): void {
      observers.add(this);
    }
    disconnect(): void {
      observers.delete(this);
    }
  }
  const view = {
    setTimeout: () => {
      timers.add((timer += 1));
      return timer;
    },
    clearTimeout: (id: number) => void timers.delete(id),
    requestAnimationFrame: () => {
      timers.add((timer += 1));
      return timer;
    },
    cancelAnimationFrame: (id: number) => void timers.delete(id),
    ResizeObserver: Observer,
    IntersectionObserver: Observer,
    addEventListener: listen("window"),
    removeEventListener: () => undefined,
  };
  Object.assign(page, { defaultView: view, addEventListener: listen("document"), removeEventListener: () => undefined });
  const add = FakeElement.prototype.addEventListener;
  vi.spyOn(FakeElement.prototype, "addEventListener").mockImplementation(function (this: FakeElement, type, listener, options) {
    listen(this)(type, listener, options as AddEventListenerOptions);
    add.call(this, type, listener, options);
  });
  /** The listeners that stay after a chart goes: each listener of the host, the document or the window with no end. */
  const staying = () => listeners.filter(({ target, signal }) => (target === host || target === "document" || target === "window") && signal?.aborted !== true);
  return { host, staying, timers, observers, listened: () => listeners.length };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the catalog of the charts", () => {
  it("has a record for each chart entry of the package, and an entry for each record", () => {
    expect([...new Set(RECORDS.map(partOf))].sort()).toEqual(PARTS);
  });

  it("is a correct catalog of splay", () => {
    expect(checkCatalog(RECORDS)).toMatchObject({ tag: "ok" });
  });

  it.each(RECORDS.map((record) => [record.id, record] as const))("%s passes validate, its fit fixtures, and the field of each misfit", (_id, record) => {
    expect(checkRecord(record)).toMatchObject({ tag: "ok" });
    expect(checkRecordTests(record)).toEqual([]);
    expect(record.tests.fit.length).toBeGreaterThan(0);
    expect(record.tests.misfit.length).toBeGreaterThan(0);
  });

  it.each(RECORDS.map((record) => [record.id, record] as const))("%s names a mount function that its entry exports", async (_id, record) => {
    expect(await mountOf(record)).toBeTypeOf("function");
  });

  it.each(RECORDS.map((record) => [record.id, record] as const))("%s removes each node and listener on destroy", async (_id, record) => {
    const mount = (await mountOf(record)) as Mount;
    for (const fixture of [record.preview, ...record.tests.fit]) {
      const page = watchedPage();
      const mounted = mount(page.host as unknown as HTMLElement, { props: fixture.props, rows: checkedRows(record, fixture), emit: () => undefined, logger: { warn: () => undefined } });
      expect(page.host.children.length).toBeGreaterThan(0);
      mounted.update(checkedRows(record, record.preview), record.preview.props);
      mounted.destroy();
      mounted.destroy();
      expect({ nodes: page.host.children, listeners: page.staying(), timers: [...page.timers], observers: [...page.observers] }).toEqual({ nodes: [], listeners: [], timers: [], observers: [] });
      vi.restoreAllMocks();
    }
  });
});

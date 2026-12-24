import { ENTRY_PARTS } from "@mark1russell7/visuals/catalog";
import visuals from "@mark1russell7/visuals/package.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { CATALOG_RECORDS, catalogEntries, catalogShare, entryOf, rowsOf, sourceOf } from "./catalog-model.ts";

const NAMES = Object.keys(visuals.exports);
const ENTRIES = catalogEntries(NAMES);

describe("the catalog of the entries", () => {
  it("has a live example or a note for each entry of the package", () => {
    expect(catalogShare(ENTRIES).gaps).toEqual([]);
  });

  it("finds a new entry that has no example and no note", () => {
    expect(catalogShare(catalogEntries([...NAMES, "./charts/new-chart"])).gaps).toEqual(["./charts/new-chart"]);
  });

  it("finds each example that a person takes out", () => {
    for (const record of CATALOG_RECORDS) {
      const less = catalogEntries(NAMES, CATALOG_RECORDS.filter((one) => one !== record));
      expect(less.flatMap(({ records }) => records.map(({ id }) => id)), record.id).not.toContain(record.id);
      // An entry with two examples keeps the other one, so only the entries of this record lose their example.
      const lost = ENTRIES.filter(({ records }) => records.length === 1 && records[0] === record).map(({ entry }) => entry);
      expect(catalogShare(less).gaps).toEqual(lost);
    }
  });

  it("shows each record under one entry or more, and lists no style sheet", () => {
    expect(new Set(ENTRIES.flatMap(({ records }) => records.map(({ id }) => id))).size).toBe(CATALOG_RECORDS.length);
    expect(ENTRIES.some(({ entry }) => entry.endsWith(".css") || entry.endsWith(".json"))).toBe(false);
    expect(ENTRIES.filter(({ records }) => records.length > 0).some(({ entry }) => entry in ENTRY_PARTS)).toBe(false);
  });

  it("does not count an entry with an example that did not start", () => {
    const { live, all } = catalogShare(ENTRIES);
    expect(all).toBe(ENTRIES.length);
    expect(live).toBe(ENTRIES.length - Object.keys(ENTRY_PARTS).length);
    expect(catalogShare(ENTRIES, new Set(["chart.bars"])).live).toBe(live - 1);
  });
});

describe("the rows of an example", () => {
  it("has each time in milliseconds, as a chart reads it", () => {
    const lanes = CATALOG_RECORDS.find(({ id }) => id === "chart.lanes")!;
    const time = /"\d{4}-\d\d-\d\dT/;
    expect(JSON.stringify(lanes.preview.rows)).toMatch(time);
    expect(JSON.stringify(rowsOf(lanes))).not.toMatch(time);
  });

  it("refuses rows that no shape of the record accepts", () => {
    const [record] = CATALOG_RECORDS;
    expect(() => rowsOf({ ...record!, preview: { props: {}, rows: "no rows" } })).toThrow(`No shape accepts the rows of the example of ${record!.id}.`);
    expect(() => rowsOf({ ...record!, accepts: [{ shape: "no-shape" }] })).toThrow("No shape accepts");
  });
});

describe("the source text of an example", () => {
  it.each(CATALOG_RECORDS.map((record) => [record.id, record] as const))("%s gives the props and the rows of the live example", (_id, record) => {
    const source = sourceOf(record);
    const [first, second, , ...call] = source.split("\n");
    expect(first).toBe(`import { ${record.module.export} } from "@mark1russell7/visuals${entryOf(record).slice(1)}";`);
    expect(NAMES).toContain(entryOf(record));
    expect(second).toBe('import "@mark1russell7/visuals/charts.css";');
    // The code of the text runs here with a mount function that only keeps its input.
    let given: unknown;
    const place = {};
    const run = new Function(record.module.export, "document", call.join("\n")) as (mount: (element: unknown, input: unknown) => void, page: unknown) => void;
    run((element, input) => {
      expect(element).toBe(place);
      given = input;
    }, { querySelector: () => place });
    expect(given).toEqual(JSON.parse(JSON.stringify({ props: record.preview.props, rows: rowsOf(record) })));
    expect(Math.max(...source.split("\n").map((line) => line.length))).toBeLessThanOrEqual(200);
  });
});

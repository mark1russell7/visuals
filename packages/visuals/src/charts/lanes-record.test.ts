import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as catalog from "./catalog.ts";
import { checkLanes } from "./lanes-model.ts";
import { LANES_RECORD } from "./lanes-record.ts";
import { lanesOfSpans, type SpanRows } from "./lanes-shape.ts";
import * as entry from "./lanes.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = LANES_RECORD;

describe("LANES_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(LANES_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the lanes exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/lanes\.js$/);
  });

  it("has a preview that the chart can draw", () => {
    const checked = checkShape(shapeById("lanes")!, LANES_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    expect(checkLanes(lanesOfSpans(checked.value as unknown as SpanRows).lanes)).toEqual([]);
  });

  it("comes for lanes, and does not come for categories", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(rank(records, { rows: LANES_RECORD.preview.rows, words: ["schedule"] }).map((record) => record.id)).toEqual(["chart.lanes"]);
    expect(rank([RECORD], { shapes: ["categories"] })).toEqual([]);
  });
});

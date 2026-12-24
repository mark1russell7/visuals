import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import { checkBars, type BarsData } from "./bars-model.ts";
import { BARS_RECORD } from "./bars-record.ts";
import * as entry from "./bars.ts";
import * as catalog from "./catalog.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = BARS_RECORD;

describe("BARS_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(BARS_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the bar chart exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/bars\.js$/);
  });

  it("has a preview that the chart can draw", () => {
    const checked = checkShape(shapeById("categories")!, BARS_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    expect(checkBars(checked.value as unknown as BarsData)).toEqual([]);
  });

  it("comes for categories, and does not come for a time series", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(rank(records, { rows: BARS_RECORD.preview.rows, words: ["Compare"] }).map((record) => record.id)).toEqual(["chart.bars", "chart.queue", "chart.rhythm"]);
    expect(rank([RECORD], { shapes: ["time-series"] })).toEqual([]);
  });
});

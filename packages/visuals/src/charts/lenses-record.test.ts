import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as catalog from "./catalog.ts";
import { lensesOfOptions, type LensRows } from "./lenses-mount.ts";
import { checkLenses } from "./lenses-model.ts";
import { LENSES_RECORD } from "./lenses-record.ts";
import * as entry from "./lenses.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = LENSES_RECORD;

describe("LENSES_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(LENSES_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the lens bar exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/lenses\.js$/);
  });

  it("has a preview that the bar can draw", () => {
    const checked = checkShape(shapeById("options")!, LENSES_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    const lenses = lensesOfOptions(checked.value as unknown as LensRows);
    expect([lenses.length, checkLenses(lenses)]).toEqual([3, []]);
  });

  it("comes for a choice of a strategy, and does not come for a time series", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(rank(records, { rows: LENSES_RECORD.preview.rows, words: ["strategy"] })[0]?.id).toBe("chart.lenses");
    expect(rank([RECORD], { shapes: ["time-series"] })).toEqual([]);
  });
});

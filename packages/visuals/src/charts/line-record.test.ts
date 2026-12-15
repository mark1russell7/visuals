import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as entry from "./line.ts";
import { checkLine, type LineData } from "./line-model.ts";
import { LINE_RECORD } from "./line-record.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = LINE_RECORD;

describe("LINE_RECORD", () => {
  it("is a correct component record for the catalog of splay", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(checkCatalog([RECORD])).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the line chart exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/line\.js$/);
  });

  it("has a preview that the chart can draw", () => {
    const checked = checkShape(shapeById("time-series")!, LINE_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    expect(checkLine(checked.value as unknown as LineData, LINE_RECORD.preview.props)).toEqual([]);
  });

  it("comes first for a time series and a question about a trend", () => {
    expect(rank([RECORD], { rows: LINE_RECORD.preview.rows, words: ["Trend"] })[0]?.id).toBe("chart.line");
    expect(rank([RECORD], { shapes: ["categories"] })).toEqual([]);
  });
});

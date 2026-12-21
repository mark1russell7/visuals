import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as catalog from "./catalog.ts";
import type { LineData } from "./line-model.ts";
import { timelineSet } from "./timeline-model.ts";
import { TIMELINE_RECORD } from "./timeline-record.ts";
import * as entry from "./timeline.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = TIMELINE_RECORD;

describe("TIMELINE_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(TIMELINE_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the timeline exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/timeline\.js$/);
  });

  it("has a preview that the timeline can draw, with a window in its time", () => {
    const checked = checkShape(shapeById("time-series")!, TIMELINE_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    const { faults, all } = timelineSet(checked.value as unknown as LineData);
    const { from, to } = TIMELINE_RECORD.preview.props.window;
    expect(faults).toEqual([]);
    expect(all!.from <= from && from < to && to <= all!.to).toBe(true);
  });

  it("comes for a question about a window of time, after the charts of the data for each other question", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    const first = (rows: unknown, words: readonly string[]): string | undefined => rank(records, { rows, words })[0]?.id;
    const points = TIMELINE_RECORD.preview.rows;
    const spans = { spans: [{ lane: "A", start: 0, end: 1 }] };
    expect(first(points, ["brush"])).toBe("chart.timeline");
    expect(first(spans, ["brush"])).toBe("chart.timeline");
    expect(first(points, [])).toBe("chart.line");
    expect(first(spans, [])).toBe("chart.lanes");
    expect(rank([RECORD], { shapes: ["categories"] })).toEqual([]);
  });
});

import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import { flowModel, type FlowData } from "./flow-model.ts";
import { FLOW_RECORD } from "./flow-record.ts";
import * as entry from "./flow.ts";
import * as catalog from "./catalog.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = FLOW_RECORD;

describe("FLOW_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(FLOW_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the flow chart exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/flow\.js$/);
  });

  it("has a preview that the chart can draw", () => {
    const checked = checkShape(shapeById("flow")!, FLOW_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    expect(flowModel(checked.value as unknown as FlowData).tag).toBe("ok");
  });

  it("comes for a flow, and does not come for categories", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(rank(records, { rows: FLOW_RECORD.preview.rows, words: ["budget"] }).map((record) => record.id)).toEqual(["chart.flow"]);
    expect(rank([RECORD], { shapes: ["categories"] })).toEqual([]);
  });
});

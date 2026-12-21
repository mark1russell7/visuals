import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as catalog from "./catalog.ts";
import { rolloutOfOptions, type RolloutRows } from "./rollout-mount.ts";
import { checkRollout, rolloutRows } from "./rollout-model.ts";
import { ROLLOUT_RECORD } from "./rollout-record.ts";
import * as entry from "./rollout.ts";

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = ROLLOUT_RECORD;

describe("ROLLOUT_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(ROLLOUT_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the rollout exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/rollout\.js$/);
  });

  it("has a preview that the chart can draw: two policies over three futures", () => {
    const checked = checkShape(shapeById("options")!, ROLLOUT_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    const { rollout, omissions } = rolloutOfOptions(checked.value as unknown as RolloutRows);
    expect([checkRollout(rollout, ROLLOUT_RECORD.preview.props.weight), omissions]).toEqual([[], []]);
    expect(rolloutRows(rollout, ROLLOUT_RECORD.preview.props.weight).map((row) => [row.id, row.cost])).toEqual([
      ["now", 10],
      ["later", 32 / 3],
    ]);
  });

  it("comes for policies over futures, and does not come for a time series", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(rank(records, { rows: ROLLOUT_RECORD.preview.rows, words: ["policy", "futures"] })[0]?.id).toBe("chart.rollout");
    expect(rank([RECORD], { shapes: ["time-series"] })).toEqual([]);
  });
});

import { checkBars } from "@mark1russell7/visuals/charts/bars";
import { checkLine } from "@mark1russell7/visuals/charts/line";
import { tableOf } from "@mark1russell7/visuals/charts/table";
import { describe, expect, it } from "vitest";
import { LINKED_BARS, LINKED_JOBS, LINKED_LINE, LINKED_ROWS, keysOfBar, keysOfPoint, keysOfRow, keysOfStep, linkedText, minutesOf } from "./linked-sample.ts";

const ids = LINKED_JOBS.map((job) => job.id).sort();

describe("the sample of the linked viewers", () => {
  it("has no fault, and each job has its own key", () => {
    expect(checkBars(LINKED_BARS)).toEqual([]);
    expect(checkLine(LINKED_LINE)).toEqual([]);
    expect(tableOf("table", LINKED_ROWS).faults).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has each job behind one bar, one point and one row", () => {
    const rows = tableOf("table", LINKED_ROWS).parts[0]?.rows ?? [];
    expect(LINKED_BARS.items.flatMap(keysOfBar).sort()).toEqual(ids);
    expect(LINKED_LINE.points.flatMap(keysOfPoint).sort()).toEqual(ids);
    expect(rows.flatMap((cells) => keysOfRow({ part: "rows", cells })).sort()).toEqual(ids);
    expect(keysOfStep("lint-9")).toEqual(["lint-9", "lint-11"]);
    expect(keysOfStep("none")).toEqual([]);
  });

  it("gives each bar and each point the minutes of its jobs", () => {
    const of = (keys: readonly string[]): number => minutesOf(LINKED_JOBS.filter((job) => keys.includes(job.id)));
    for (const item of LINKED_BARS.items) expect(item.value).toBe(of(keysOfBar(item)));
    for (const point of LINKED_LINE.points) expect(point.value).toBe(of(keysOfPoint(point)));
  });

  it("tells the count and the minutes of the selected jobs", () => {
    expect(linkedText(new Set())).toBe("No job is selected. The morning has 12 jobs.");
    expect(linkedText(new Set(["docs-10", "docs-12"]))).toBe("2 of 12 jobs selected, with 13 minutes.");
  });
});

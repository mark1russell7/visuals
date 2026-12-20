import { checkDag, criticalPath } from "@mark1russell7/visuals/charts/dag";
import { checkLenses } from "@mark1russell7/visuals/charts/lenses";
import { checkRollout, rolloutRows } from "@mark1russell7/visuals/charts/rollout";
import { describe, expect, it } from "vitest";
import { DAG, JOBS, LENSES, ROLLOUT, orderOf } from "./scheduler-sample.ts";

describe("the sample of the scheduler demo", () => {
  it("has no fault", () => {
    expect([checkLenses(LENSES), checkRollout(ROLLOUT, 1), checkDag(DAG)]).toEqual([[], [], []]);
  });

  it("has a different best policy at a small and at a large cost weight", () => {
    const best = (weight: number): string | undefined => rolloutRows(ROLLOUT, weight).find((row) => row.best)?.id;
    expect([best(0), best(4), best(20)]).toEqual(["fill", "backfill", "hold"]);
  });

  it("has a different order for each lens, and a critical path for each count of workers", () => {
    expect(new Set(LENSES.map((lens) => orderOf(JOBS, lens.id)[0]?.name)).size).toBe(3);
    expect(DAG.finish.map((result) => criticalPath(DAG.tasks, result.critical).includes("docs"))).toEqual([true, true, true]);
  });
});

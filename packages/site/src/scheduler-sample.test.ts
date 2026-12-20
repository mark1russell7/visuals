import { random } from "@mark1russell7/rigor-generators";
import { checkDag, criticalPath } from "@mark1russell7/visuals/charts/dag";
import { checkLenses } from "@mark1russell7/visuals/charts/lenses";
import { checkRollout, rolloutRows } from "@mark1russell7/visuals/charts/rollout";
import { describe, expect, it } from "vitest";
import { DAG, JOBS, LENSES, ROLLOUT, RUNS, orderOf, runOnce } from "./scheduler-sample.ts";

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
    expect(DAG.finish.map((result) => criticalPath(DAG.tasks, result.critical).at(-1))).toEqual(["release", "release", "release"]);
  });

  it("has the seeded runs of each count of workers: the same runs each time, and fewer days with more workers", () => {
    expect(DAG.finish.map((result) => result.ends?.length)).toEqual([RUNS, RUNS, RUNS]);
    const [one, two, three] = DAG.finish;
    expect(one!.p50).toBeGreaterThan(two!.p50);
    expect(two!.p50).toBeGreaterThanOrEqual(three!.p50);
    // With two workers or more, no task waits for a worker, so each critical path goes back to the first task.
    expect([two!.critical["core"], three!.critical["core"]]).toEqual([1, 1]);
    expect(runOnce(random("again"), 2)).toEqual(runOnce(random("again"), 2));
  });
});

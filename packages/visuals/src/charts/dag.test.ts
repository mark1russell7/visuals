import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { checkDag, criticalPath, dagKnee, type Dag } from "./dag-model.ts";
import { createDag } from "./dag-view.ts";

/** A diamond: `core` opens `view` and `data`, and `ship` needs both. */
const DAG: Dag = {
  tasks: [
    { id: "core", name: "Core" },
    { id: "view", name: "View", deps: ["core"] },
    { id: "data", name: "Data", deps: ["core"] },
    { id: "ship", name: "Ship", deps: ["view", "data"] },
  ],
  finish: [
    { workers: 1, p10: 16, p50: 20, p90: 26, critical: { core: 1, view: 0.2, data: 0.8, ship: 1 } },
    { workers: 2, p10: 11, p50: 14, p90: 20, critical: { core: 1, view: 0.9, data: 0.1, ship: 1 } },
    { workers: 3, p10: 11, p50: 13.8, p90: 20, critical: { core: 1, view: 0.9, data: 0.1, ship: 1 } },
  ],
};

describe("the finish of a task graph", () => {
  it("follows the dependency with the highest share from the last task", () => {
    expect(criticalPath(DAG.tasks, DAG.finish[0]!.critical)).toEqual(["core", "data", "ship"]);
    expect(criticalPath(DAG.tasks, DAG.finish[1]!.critical)).toEqual(["core", "view", "ship"]);
    expect(criticalPath(DAG.tasks, {})).toEqual([]);
  });

  it("gives the count of workers after which one more saves little", () => {
    expect(dagKnee(DAG.finish)).toBe(2);
    expect(dagKnee(DAG.finish.slice(0, 2))).toBeUndefined();
  });

  it("finds a loop, an unknown dependency and times out of order", () => {
    const bad: Dag = {
      tasks: [{ id: "a", name: "A", deps: ["b", "x"] }, { id: "b", name: "B", deps: ["a"] }],
      finish: [{ workers: 2, p10: 3, p50: 2, p90: 4, critical: { a: 2 } }, { workers: 1, p10: 1, p50: 1, p90: 1, critical: {} }],
    };
    expect(checkDag(bad).map((fault) => fault.code)).toEqual(["dependency", "cycle", "quantiles", "share", "workers"]);
    expect(criticalPath(bad.tasks, { a: 1 })).toEqual([]);
    expect(checkDag(DAG)).toEqual([]);
  });

  it("changes the critical path when a person chooses a different count of workers", () => {
    const counts: number[] = [];
    const tasks: string[] = [];
    const view = createDag(fakeHost() as unknown as HTMLElement, { label: "The release", dag: DAG, onWorkers: (workers) => counts.push(workers), onTask: (id) => tasks.push(id) });
    const root = view.element as unknown as FakeElement;
    const rows = root.all("visuals-dag-row");
    const chain = (): string => root.all("visuals-dag-path")[0]!.textContent;
    expect([view.workers(), chain()]).toEqual([1, "Critical path: Core → Data → Ship"]);
    expect(rows[0]!.textContent).toBe("1 worker20 (p10 16, p90 26)");
    expect(root.all("visuals-dag-knee")[0]!.textContent).toContain("Above 2 workers");

    rows[0]!.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "ArrowDown" }));
    expect([view.workers(), chain(), counts]).toEqual([2, "Critical path: Core → View → Ship", [2]]);
    expect(rows.map((row) => row.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    expect(root.all("visuals-dag-task").filter((task) => task.getAttribute("data-path") !== null).map((task) => task.getAttribute("data-task"))).toEqual(["core", "ship", "view"]);
    root.all("visuals-dag-task-name")[0]!.dispatchEvent(new Event("click"));
    expect(tasks).toEqual(["core"]);

    view.setDag({ ...DAG, finish: [] });
    expect([root.getAttribute("data-state"), view.path(), root.all("visuals-dag-row")]).toEqual(["empty", [], []]);
  });
});

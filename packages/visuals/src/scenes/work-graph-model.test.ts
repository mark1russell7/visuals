import { describe, expect, it } from "vitest";
import { GRAPH_NODE_LIMIT } from "../charts/graph-model.ts";
import { SCENE_PALETTES } from "./palette.ts";
import { readScene } from "./rows.ts";
import { GRAPH_SHAPE } from "./shapes/picture.ts";
import { workGraphModel, workGraphStill } from "./work-graph-model.ts";
import { WORK_GRAPH_SCENE_RECORD } from "./work-graph-record.ts";

const { rows, props } = WORK_GRAPH_SCENE_RECORD.preview;

describe("the model of the scene of a work graph", () => {
  it("has one record for each task, with the count of the tasks that wait for it", () => {
    const { items, marks } = workGraphModel(readScene(GRAPH_SHAPE, rows).parts);
    expect(marks).toBe(rows.nodes.length + rows.edges.length);
    expect(items.map(({ id }) => id)).toEqual(rows.nodes.map(({ id }) => id));
    expect(items[0]!.text).toContain("6 tasks wait for it, and it needs no task");
    expect(items.at(-1)!.text).toContain("no task waits for it, and it needs 2 tasks");
  });

  it("draws the still in the colors of the scheme and from the view of the props", () => {
    const { model, items } = workGraphModel(readScene(GRAPH_SHAPE, rows).parts);
    const look = { model, items, props, label: "Work" };
    expect(workGraphStill({ ...look, scheme: "light" })[0]).toContain(SCENE_PALETTES.light.ground);
    expect(workGraphStill({ ...look, scheme: "dark" })[0]).toContain(SCENE_PALETTES.dark.ground);
    expect(workGraphStill({ ...look, props: { ...props, view: "flat" }, scheme: "light" })[0]).not.toContain('class="f"');
  });

  it("gives an error for a graph with too many tasks, and an empty model for no task", () => {
    const many = Array.from({ length: GRAPH_NODE_LIMIT + 1 }, (_, id) => ({ id }));
    expect(() => workGraphModel(readScene(GRAPH_SHAPE, { nodes: many, edges: [] }).parts)).toThrow(RangeError);
    expect(workGraphModel(readScene(GRAPH_SHAPE, { nodes: [], edges: [] }).parts).items).toEqual([]);
  });
});

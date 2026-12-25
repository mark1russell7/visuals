import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { graphPicture, type GraphData } from "../charts/graph-model.ts";
import { WORK_SIZE, routeShapes, workCorners, workTable, workText, type FloorPoint } from "./blocks.ts";
import { workGraphOf } from "./layout.ts";

/** Schema -> Store -> Release, and Docs -> Release. */
const DATA: GraphData = {
  nodes: [{ id: "docs", label: "Docs" }, { id: "schema", label: "Schema", state: "active" }, { id: "store" }, { id: "release", label: "Release" }],
  edges: [{ source: "schema", target: "store" }, { source: "store", target: "release" }, { source: "docs", target: "release" }],
};
const graph = workGraphOf(DATA).graph!;

describe("the blocks of a work graph", () => {
  it("counts the tasks that wait directly and through a different task", () => {
    expect(graph.blocks.map(({ label, waiting, needs }) => [label, waiting, needs])).toEqual([
      ["Docs", [3], 0],
      ["Schema", [2, 3], 0],
      ["store", [3], 1],
      ["Release", [], 2],
    ]);
  });

  it("gives the largest height to the task that the most tasks wait for, and the lowest height to a task with no waiting task", () => {
    const [docs, schema, , release] = graph.blocks;
    expect([schema!.h, release!.h]).toEqual([WORK_SIZE.high, WORK_SIZE.low]);
    expect(docs!.h).toBe((WORK_SIZE.high + WORK_SIZE.low) / 2);
  });

  it("has the places and the routes of the flat graph chart", () => {
    const { picture } = graphPicture({ shape: "graph", data: DATA }, { direction: "right" });
    expect([graph.width, graph.depth]).toEqual([picture!.width, picture!.height]);
    expect(graph.blocks.map(({ x, z, w, d }) => ({ x, y: z, w, h: d }))).toEqual(picture!.nodes.map(({ box: { x, y, w, h } }) => ({ x, y, w, h })));
    expect(graph.routes.map(({ points }) => points.map(({ x, z }) => ({ x, y: z })))).toEqual(picture!.edges.map(({ points }) => points.map(({ x, y }) => ({ x, y }))));
  });

  it("agrees with a search from each task, also for a graph with cycles, and no task waits for itself", () => {
    const graphs = fc.integer({ min: 1, max: 7 }).chain((size) => {
      const end = fc.integer({ min: 0, max: size - 1 });
      return fc.record({ size: fc.constant(size), edges: fc.array(fc.record({ source: end, target: end }), { maxLength: 10 }) });
    });
    let cycles = 0;
    fc.assert(
      fc.property(graphs, ({ size, edges }) => {
        const { graph: made } = workGraphOf({ nodes: Array.from({ length: size }, (_, id) => ({ id })), edges });
        // The closure of the links by repetition, with no graph library.
        const reach = Array.from({ length: size }, (_, from) => new Set(edges.filter(({ source }) => source === from).map(({ target }) => target)));
        for (let round = 0; round < size; round += 1) for (const set of reach) for (const one of [...set]) for (const next of reach[one]!) set.add(next);
        if (reach.some((set, from) => set.has(from))) cycles += 1;
        expect(made!.blocks.map(({ waiting }) => waiting)).toEqual(reach.map((set, from) => [...set].filter((one) => one !== from).sort((a, b) => a - b)));
      }),
      { seed: seedOf("work-graph/waiting"), numRuns: 150 },
    );
    expect(cycles).toBeGreaterThan(20);
  });

  it("gives the faults of the graph chart and no graph", () => {
    const { graph: none, faults } = workGraphOf({ nodes: [{ id: 1 }], edges: [{ source: 1, target: 2 }] });
    expect(none).toBeUndefined();
    expect(faults.map(({ code }) => code)).toEqual(["end"]);
  });
});

describe("the texts of a work graph", () => {
  it("has the task that the most tasks wait for first", () => {
    expect(workText(graph)).toBe(
      ["4 tasks and 3 links.", "Schema: active, 2 tasks wait for it, and it needs no task.", "Docs: 1 task waits for it, and it needs no task.", "store: 1 task waits for it, and it needs 1 task.", "Release: no task waits for it, and it needs 2 tasks."].join("\n"),
    );
  });

  it("has one row of the table for each task", () => {
    const { head, rows } = workTable(graph);
    expect(head).toHaveLength(4);
    expect(rows).toEqual([["Schema", "active", "2", "0"], ["Docs", "", "1", "0"], ["store", "", "1", "1"], ["Release", "", "0", "2"]]);
  });
});

describe("the shapes of a work graph", () => {
  it("draws a route as one band for each part and an arrow with its point at the end", () => {
    const route: readonly FloorPoint[] = [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 50 }];
    const shapes = routeShapes(route);
    expect(shapes.map(({ length }) => length)).toEqual([4, 4, 3]);
    expect(shapes[2]![1]).toEqual({ x: 100, z: 50 });
    // The bands meet at the corner with no gap.
    expect(Math.max(...shapes[0]!.map(({ x }) => x))).toBe(100 + WORK_SIZE.route / 2);
    // The band stops at the arrow.
    expect(Math.max(...shapes[1]!.map(({ z }) => z))).toBe(50 - WORK_SIZE.arrow);
    expect(routeShapes([{ x: 1, z: 1 }, { x: 1, z: 1 }])).toEqual([]);
  });

  it("has the top of each block in its corners", () => {
    const corners = workCorners(graph);
    expect(Math.max(...corners.map(({ y }) => y))).toBe(WORK_SIZE.high);
    expect(corners).toHaveLength(4 + 4 * 4);
    expect(workCorners({ width: 0, depth: 0, blocks: [], routes: [] })).toEqual([]);
  });
});

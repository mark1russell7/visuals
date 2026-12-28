import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import type { layout } from "ireko";
import { describe, expect, it, vi } from "vitest";
import { TOWER_PLACE_LIMIT, towerSceneOf } from "./layout.ts";
import { edgeText, runsOf, runText, towerTable, towerText, type FloorBox, type TowerData, type TowerEdge, type TowerNode, type TowerScene } from "./runs.ts";
import { TOWER_LIMIT } from "./tower.ts";

type LayoutResult = ReturnType<typeof layout>;
/** A change of the result of the layout engine. The tests of its issues use it, because no small graph gives them. */
const engine = vi.hoisted((): { change: ((result: LayoutResult) => LayoutResult) | undefined } => ({ change: undefined }));
vi.mock("ireko", async (original) => {
  const real = await original<{ layout: typeof layout }>();
  return { ...real, layout: (...input: Parameters<typeof layout>) => (engine.change ?? ((result: LayoutResult) => result))(real.layout(...input)) };
});

const nodes: readonly TowerNode[] = [
  { id: "cart", label: "Cart", group: "Web" },
  { id: "search", group: "Web" },
  { id: "orders", label: "Orders", group: "Server" },
  { id: 7, label: "Mail" },
];
const edges: readonly TowerEdge[] = [
  { id: 2, label: "Find", source: "search", target: "orders" },
  { id: 1, label: "Pay", source: "cart", target: "orders", color: "#abc" },
  { id: 10, source: "orders", target: "cart" },
  { id: "a", label: " ", source: "orders", target: 7 },
];
const sceneOf = (data: TowerData): TowerScene => towerSceneOf(data).scene!;
const codes = (data: TowerData): readonly (readonly [string, string])[] => runsOf(data, TOWER_LIMIT).faults.map(({ code, part }) => [code, part]);

/** This function gives the count of `count` edges between two nodes. */
const bundle = (count: number): TowerData => ({ nodes: [{ id: "a" }, { id: "b" }], edges: Array.from({ length: count }, (_, id) => ({ id, source: id % 3 === 0 ? "b" : "a", target: id % 3 === 0 ? "a" : "b" })) });

/** A graph with 2 to 9 nodes, some of them in groups, and with edges between them. */
const graph: fc.Arbitrary<TowerData> = fc
  .record({
    groups: fc.array(fc.option(fc.integer({ min: 0, max: 3 }), { nil: undefined }), { minLength: 2, maxLength: 9 }),
    ends: fc.array(fc.tuple(fc.nat(8), fc.nat(8)), { maxLength: 60 }),
  })
  .map(({ groups, ends }) => ({
    nodes: groups.map((group, id) => ({ id, group: group === undefined ? undefined : `group ${String(group)}` })),
    edges: ends.map(([source, target], id) => ({ id, source: source % groups.length, target: target % groups.length })),
  }));

describe("the runs of a graph", () => {
  it("puts all the edges between two groups in one run, in each direction, with the names of the two ends", () => {
    const { places, runs, faults } = runsOf({ nodes, edges }, TOWER_LIMIT);
    expect(faults).toEqual([]);
    expect(places).toEqual([{ id: "Web", label: "Web", nodes: 2 }, { id: "Server", label: "Server", nodes: 1 }, { id: "7", label: "Mail", nodes: 1 }]);
    expect(runs.map((run) => [run.id, run.edges.map(({ id, index, label, source, target, color, back }) => [id, index, label, source, target, color, back])])).toEqual([
      ["Web~Server", [[1, 1, "Pay", "Cart", "Orders", "#abc", false], [2, 0, "Find", "search", "Orders", undefined, false], [10, 2, "10", "Orders", "Cart", undefined, true]]],
      ["Server~7", [["a", 3, "a", "Orders", "Mail", undefined, false]]],
    ]);
  });

  it("does not change with the sequence of the edges", () => {
    const places = (data: TowerData) => sceneOf(data).runs.map(({ id, x, z, edges: all }) => [id, x, z, all.map((edge) => [edge.id, edge.window])]);
    fc.assert(
      fc.property(graph.chain((data) => fc.tuple(fc.constant(data), fc.shuffledSubarray([...data.edges], { minLength: data.edges.length }))), ([data, turned]) => {
        expect(places({ ...data, edges: turned })).toEqual(places(data));
      }),
      { seed: seedOf("edge-tower/runs"), numRuns: 40 },
    );
  });

  it("gives each edge one window or one fault", () => {
    fc.assert(
      fc.property(graph, (data) => {
        const { runs, faults } = runsOf(data, TOWER_LIMIT);
        const drawn = runs.flatMap((run) => run.edges.map(({ index }) => index));
        const left = faults.map(({ part }) => Number(/\d+/.exec(part)?.[0]));
        expect([...drawn, ...left].sort((a, b) => a - b)).toEqual(data.edges.map((_, at) => at));
      }),
      { seed: seedOf("edge-tower/each"), numRuns: 60 },
    );
  });

  it("names the field of each fault, and leaves the row out", () => {
    const pay = edges[1]!;
    expect(codes({ nodes: [...nodes, { id: "cart" }], edges: [pay, pay] })).toEqual([["duplicate", "nodes[4].id"], ["duplicate", "edges[1].id"]]);
    expect(codes({ nodes, edges: [{ ...pay, source: "no" }, { ...pay, id: 3, target: "7" }] })).toEqual([["end", "edges[0].source"], ["end", "edges[1].target"]]);
    expect(codes({ nodes, edges: [{ ...pay, color: "red" }, { ...pay, id: 3, target: "search" }] })).toEqual([["color", "edges[0].color"], ["inside", "edges[1]"]]);
  });

  it("has a tower for 200 edges, and a fault for 201 edges", () => {
    expect(runsOf(bundle(TOWER_LIMIT), TOWER_LIMIT)).toMatchObject({ faults: [], runs: [{ edges: { length: TOWER_LIMIT } }] });
    const { runs, faults } = runsOf(bundle(TOWER_LIMIT + 1), TOWER_LIMIT);
    expect([runs, faults.map(({ code }) => code)]).toEqual([[], ["limit"]]);
    expect(faults[0]?.message).toContain("201 edges");
  });

  it("gives an id of its own to each run, also when a group and a node have one name", () => {
    const { runs } = runsOf({ nodes: [{ id: "x", group: "g" }, { id: "g" }, { id: "y" }], edges: [{ id: 1, source: "x", target: "y" }, { id: 2, source: "g", target: "y" }] }, TOWER_LIMIT);
    expect(runs.map(({ id }) => id)).toEqual(["g~y", "g~y~1~2"]);
  });

  it("says the two ends of each edge as text and as a table", () => {
    const scene = sceneOf({ nodes, edges });
    expect(edgeText(scene.runs[0]!.edges[2]!)).toBe("10: from Orders to Cart");
    expect(scene.runs.map((run) => runText(scene, run))).toEqual(["3 edges between Web and Server", "1 edge between Server and Mail"]);
    expect(towerText(scene).split("\n")).toEqual(["4 edges in 2 runs between 3 places.", "3 edges between Web and Server.", "- Pay: from Cart to Orders.", "- Find: from search to Orders.", "- 10: from Orders to Cart.", "1 edge between Server and Mail.", "- a: from Orders to Mail."]);
    const { head, rows } = towerTable(scene);
    expect(rows.map((row) => row.length)).toEqual(rows.map(() => head.length));
    expect(rows[0]?.slice(0, 4)).toEqual(["Pay", "Cart", "Orders", "Web - Server"]);
  });
});

describe("the places of the towers", () => {
  const apart = (a: FloorBox, b: FloorBox): boolean => Math.abs(a.x - b.x) >= (a.width + b.width) / 2 - 1e-6 || Math.abs(a.z - b.z) >= (a.depth + b.depth) / 2 - 1e-6;

  it("keep each block and the space of each open tower apart", () => {
    fc.assert(
      fc.property(graph, (data) => {
        const { places, runs } = sceneOf(data);
        const boxes: readonly FloorBox[] = [...places, ...runs];
        boxes.forEach((box, at) => {
          for (const other of boxes.slice(at + 1)) expect(apart(box, other)).toBe(true);
        });
        for (const { width, depth, tower } of runs) expect([width >= Math.max(tower.width, 2 * tower.radius), depth >= Math.max(tower.depth, 2 * tower.radius)]).toEqual([true, true]);
      }),
      { seed: seedOf("edge-tower/places"), numRuns: 40 },
    );
  });

  it("join each run to its two blocks", () => {
    const { places, runs } = sceneOf({ nodes, edges });
    for (const { before, after, from, to, x } of runs) {
      expect(before[0]?.x).toBeCloseTo(places[from]!.x + places[from]!.width / 2);
      expect(after.at(-1)?.x).toBeCloseTo(places[to]!.x - places[to]!.width / 2);
      expect(before.at(-1)!.x).toBeLessThan(x);
    }
  });

  it("name the run whose line the layout does not give, and give each note of the layout as a fault", () => {
    const data = { nodes, edges };
    expect(towerSceneOf(data).faults).toEqual([]);
    engine.change = (result) => ({ ...result, edges: result.edges.filter(({ id }) => id !== "a1"), issues: [{ code: "test", severity: "warning", edge: "b0", message: "The route is long." }] as unknown as LayoutResult["issues"] });
    const { scene, faults } = towerSceneOf(data);
    engine.change = undefined;
    expect(scene?.runs).toHaveLength(2);
    expect(faults).toEqual([
      { code: "layout", part: "edges", message: "The run between Web and Server: The route is long." },
      { code: "layout", part: "edges", message: "The run between Server and Mail: The layout gives no route to a place, so the picture has no line there." },
    ]);
  });

  it("give no picture for an error of the layout, and name the place", () => {
    engine.change = (result) => ({ ...result, issues: [{ code: "test", severity: "error", node: "p1", message: "The box has no size." }] as unknown as LayoutResult["issues"] });
    const { scene, faults } = towerSceneOf({ nodes, edges });
    engine.change = undefined;
    expect([scene, faults]).toEqual([undefined, [{ code: "layout", part: "nodes", message: "The place Server: The box has no size." }]]);
  });

  it("give one fault and no picture for too many places", () => {
    const { scene, faults } = towerSceneOf({ nodes: Array.from({ length: TOWER_PLACE_LIMIT + 1 }, (_, id) => ({ id })), edges: [] });
    expect([scene, faults.map(({ code }) => code)]).toEqual([undefined, ["limit"]]);
  });

  it("give an empty picture for an empty graph", () => {
    expect(towerSceneOf({ nodes: [], edges: [] })).toEqual({ scene: { places: [], runs: [] }, faults: [] });
  });
});

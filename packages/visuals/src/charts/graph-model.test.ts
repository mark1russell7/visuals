import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { graphRoutes } from "./graph-routes.ts";
import { GRAPH_NODE_LIMIT, GRAPH_SIGN_SPACE, checkGraph, graphPicture, graphPictureFaults, type GraphData, type GraphInput, type GraphPicture, type GraphLayoutOptions, type TreeData } from "./graph-model.ts";

const SYSTEM: GraphData = {
  nodes: [{ id: "web", label: "Web app" }, { id: "api" }, { id: "db", label: "Database" }, { id: "queue" }, { id: 5, label: "Worker" }],
  edges: [
    { source: "web", target: "api" },
    { source: "api", target: "db" },
    { source: "api", target: "queue" },
    { source: "queue", target: 5 },
    { source: 5, target: "db", weight: 2 },
    { source: 5, target: "api" },
  ],
};

const ORG: TreeData = {
  nodes: [{ id: "ceo", label: "Chief" }, { id: "cto", parent: "ceo" }, { id: "cfo", parent: "ceo" }, { id: "dev", parent: "cto" }, { id: "ops", parent: "cto" }, { id: "solo" }],
};

/** The two routers of the tests: the router `avoid` of ireko, and the corner router of highways. */
const ROUTERS: readonly (readonly [string, GraphLayoutOptions])[] = [
  ["the router of ireko", {}],
  ["the router of highways", { router: graphRoutes() }],
];

/** This function gives the picture of the data, and fails the test when the data has a fault. */
function pictureOf(input: GraphInput, options: GraphLayoutOptions = {}): GraphPicture {
  const { picture, faults } = graphPicture(input, options);
  expect(faults).toEqual([]);
  if (picture === undefined) throw new Error("The data has no picture.");
  return picture;
}

describe("graphPicture", () => {
  it.each(ROUTERS)("gives each node of a graph one box, with no overlap, and each edge ends on its two boxes (%s)", (_, options) => {
    const picture = pictureOf({ shape: "graph", data: SYSTEM }, options);
    expect(picture.nodes.map((node) => node.index)).toEqual([0, 1, 2, 3, 4]);
    expect(picture.edges.map((edge) => [edge.source, edge.target])).toEqual([[0, 1], [1, 2], [1, 3], [3, 4], [4, 2], [4, 1]]);
    expect(graphPictureFaults(picture, SYSTEM.nodes.length)).toEqual([]);
    expect(picture.nodes[4]).toMatchObject({ key: "5", label: "Worker" });
  });

  it.each(ROUTERS)("gives a node with a state more width for its sign, and the picture stays correct (%s)", (_, options) => {
    const nodes = SYSTEM.nodes.map((node, index) => (index === 1 ? { ...node, state: "down", tone: "critical" as const } : node));
    const [plain, stated] = [pictureOf({ shape: "graph", data: SYSTEM }, options), pictureOf({ shape: "graph", data: { ...SYSTEM, nodes } }, options)];
    expect(stated.nodes.map((node, index) => Math.round(node.box.w - (plain.nodes[index]?.box.w ?? 0)))).toEqual([0, GRAPH_SIGN_SPACE, 0, 0, 0]);
    expect(stated.nodes.map((node) => node.state)).toEqual([undefined, { word: "down", tone: "critical" }, undefined, undefined, undefined]);
    expect(graphPictureFaults(stated, nodes.length)).toEqual([]);
  });

  it.each(ROUTERS)("gives each node of a forest one box, and an edge from each parent to each child (%s)", (_, options) => {
    const picture = pictureOf({ shape: "tree", data: ORG }, options);
    expect(picture.nodes).toHaveLength(6);
    expect(picture.edges.map((edge) => [edge.index, edge.source, edge.target])).toEqual([[1, 0, 1], [2, 0, 2], [3, 1, 3], [4, 1, 4]]);
    expect(graphPictureFaults(picture, ORG.nodes.length)).toEqual([]);
  });

  it("puts each child of a tree below its parent, or at its right with the direction right", () => {
    const down = pictureOf({ shape: "tree", data: ORG });
    const right = pictureOf({ shape: "tree", data: ORG }, { direction: "right" });
    for (const edge of down.edges) expect(down.nodes[edge.target]!.box.y).toBeGreaterThan(down.nodes[edge.source]!.box.y);
    for (const edge of right.edges) expect(right.nodes[edge.target]!.box.x).toBeGreaterThan(right.nodes[edge.source]!.box.x);
  });

  it("keeps the picture in its size, with the inset on each side", () => {
    const picture = pictureOf({ shape: "graph", data: SYSTEM });
    for (const { box } of picture.nodes) {
      expect(box.x).toBeGreaterThanOrEqual(8);
      expect(box.y).toBeGreaterThanOrEqual(8);
      expect(box.x + box.w).toBeLessThanOrEqual(picture.width - 8);
      expect(box.y + box.h).toBeLessThanOrEqual(picture.height - 8);
    }
  });

  it("cuts a long label in the box, and keeps all of it in the label", () => {
    const label = "A very long name of a service that does not fit in one box";
    const [node] = pictureOf({ shape: "graph", data: { nodes: [{ id: 1, label }], edges: [] } }).nodes;
    expect(node?.label).toBe(label);
    expect([...(node?.text ?? "")]).toHaveLength(32);
    expect(node?.text.endsWith("…")).toBe(true);
  });

  it("does not draw an edge from a node to itself, and tells it", () => {
    const picture = pictureOf({ shape: "graph", data: { nodes: [{ id: "a" }, { id: "b" }], edges: [{ source: "a", target: "a" }, { source: "a", target: "b" }] } });
    expect(picture.edges.map((edge) => edge.index)).toEqual([1]);
    expect(picture.omissions).toContainEqual({ part: "edges[0]", message: "The view does not draw the edge from the node a to itself." });
  });

  it("gives an empty picture for a graph with no node", () => {
    const picture = pictureOf({ shape: "graph", data: { nodes: [], edges: [] } });
    expect(picture.nodes).toEqual([]);
    expect(graphPictureFaults(picture, 0)).toEqual([]);
  });

  // The two properties of the item: each node has a box, no two boxes overlap, and each edge ends on its two nodes.
  const graphs = fc.integer({ min: 1, max: 14 }).chain((count) =>
    fc.record({
      nodes: fc.constant(Array.from({ length: count }, (_, index) => ({ id: `n${String(index)}`, label: "x".repeat(1 + (index % 5) * 4) }))),
      edges: fc.array(fc.record({ source: fc.nat(count - 1).map((at) => `n${String(at)}`), target: fc.nat(count - 1).map((at) => `n${String(at)}`) }), { maxLength: 24 }),
    }),
  );
  const trees = fc.integer({ min: 1, max: 20 }).chain((count) =>
    fc.array(fc.option(fc.nat(), { nil: undefined }), { minLength: count, maxLength: count }).map((parents) => ({
      // The parent of a node comes before it, so the data has no cycle.
      nodes: parents.map((parent, index) => ({ id: index, ...(index > 0 && parent !== undefined ? { parent: parent % index } : {}) })),
    })),
  );

  it.each(ROUTERS)("gives a correct picture of each graph (%s)", (_, options) => {
    fc.assert(
      fc.property(graphs, (data) => {
        const picture = pictureOf({ shape: "graph", data }, options);
        expect(graphPictureFaults(picture, data.nodes.length)).toEqual([]);
        expect(picture.edges).toHaveLength(data.edges.filter((edge) => edge.source !== edge.target).length);
      }),
      { seed: seedOf("charts/graph-picture"), numRuns: 40 },
    );
  });

  it.each(ROUTERS)("gives a correct picture of each tree (%s)", (_, options) => {
    fc.assert(
      fc.property(trees, (data) => {
        const picture = pictureOf({ shape: "tree", data }, options);
        expect(graphPictureFaults(picture, data.nodes.length)).toEqual([]);
        expect(picture.edges).toHaveLength(data.nodes.filter((node) => "parent" in node).length);
      }),
      { seed: seedOf("charts/tree-picture"), numRuns: 40 },
    );
  });
});

describe("graphPictureFaults", () => {
  const picture = (): GraphPicture => pictureOf({ shape: "graph", data: SYSTEM }, { router: graphRoutes() });

  it("finds two boxes that overlap", () => {
    const good = picture();
    const [first, second] = good.nodes;
    const moved = { ...good, nodes: good.nodes.map((node) => (node === second ? { ...node, box: { ...node.box, x: first!.box.x + 4, y: first!.box.y + 4 } } : node)) };
    expect(graphPictureFaults(moved, SYSTEM.nodes.length).map((fault) => fault.code)).toContain("overlap");
  });

  it("does not count two boxes that only touch as an overlap", () => {
    const touching: GraphPicture = {
      shape: "graph",
      width: 100,
      height: 40,
      omissions: [],
      edges: [],
      nodes: [
        { index: 0, key: "a", label: "a", text: "a", box: { x: 0, y: 0, w: 50, h: 40 } },
        { index: 1, key: "b", label: "b", text: "b", box: { x: 50, y: 0, w: 50, h: 40 } },
      ],
    };
    expect(graphPictureFaults(touching, 2)).toEqual([]);
  });

  it("finds an edge that does not end on its node", () => {
    const good = picture();
    const [edge] = good.edges;
    const short = { ...good, edges: good.edges.map((each) => (each === edge ? { ...each, points: each.points.slice(0, -1).concat({ x: -50, y: -50 }) } : each)) };
    expect(graphPictureFaults(short, SYSTEM.nodes.length)).toEqual([{ code: "end", message: "The edge web → api does not end on the side of its target box." }]);
    const inside = { ...good, edges: good.edges.map((each) => (each === edge ? { ...each, points: [{ x: good.nodes[0]!.box.x + 20, y: good.nodes[0]!.box.y + 20 }, ...each.points.slice(1)] } : each)) };
    expect(graphPictureFaults(inside, SYSTEM.nodes.length)).toEqual([{ code: "end", message: "The edge web → api does not start on the side of its source box." }]);
  });

  it("finds a node with no box", () => {
    const good = picture();
    expect(graphPictureFaults({ ...good, nodes: good.nodes.slice(1), edges: [] }, SYSTEM.nodes.length)).toEqual([{ code: "box", message: "The node nodes[0] has no box." }]);
  });
});

describe("checkGraph", () => {
  it("accepts correct data", () => {
    expect(checkGraph({ shape: "graph", data: SYSTEM })).toEqual([]);
    expect(checkGraph({ shape: "tree", data: ORG })).toEqual([]);
  });

  it("finds each fault of a graph", () => {
    const data = { nodes: [{ id: "a" }, { id: "a" }, { label: "no id" }, 7], edges: [{ source: "a", target: "z" }] };
    expect(checkGraph({ shape: "graph", data: data as unknown as GraphData }).map((fault) => [fault.code, fault.part])).toEqual([
      ["duplicate", "nodes[1].id"],
      ["id", "nodes[2].id"],
      ["data", "nodes[3]"],
      ["end", "edges[0].target"],
    ]);
    expect(checkGraph({ shape: "graph", data: null as unknown as GraphData }).map((fault) => fault.code)).toEqual(["data"]);
    expect(checkGraph({ shape: "graph", data: { nodes: [] } as unknown as GraphData }).map((fault) => fault.part)).toEqual(["edges"]);
  });

  it("finds a parent that is not a node, and a cycle of parents", () => {
    const data: TreeData = { nodes: [{ id: 1, parent: 3 }, { id: 2, parent: 1 }, { id: 3, parent: 2 }, { id: 4, parent: 9 }] };
    expect(checkGraph({ shape: "tree", data }).map((fault) => fault.code)).toEqual(["parent", "cycle"]);
  });

  it("finds data with more nodes than the limit, and gives no picture", () => {
    const data: GraphData = { nodes: Array.from({ length: GRAPH_NODE_LIMIT + 1 }, (_, index) => ({ id: index })), edges: [] };
    expect(graphPicture({ shape: "graph", data })).toMatchObject({ picture: undefined, faults: [{ code: "limit" }] });
  });

  it("lays out a deep chain of a tree with no overflow of the stack", () => {
    const data: TreeData = { nodes: Array.from({ length: 300 }, (_, index) => ({ id: index, ...(index > 0 ? { parent: index - 1 } : {}) })) };
    const picture = pictureOf({ shape: "tree", data });
    expect(graphPictureFaults(picture, 300)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { mountGraph, mountTree, type GraphPicked } from "./graph-mount.ts";
import type { GraphData } from "./graph-model.ts";
import { graphRoutes } from "./graph-routes.ts";
import { createGraph } from "./graph-view.ts";
import type { ChartLogger } from "./log.ts";

const DATA: GraphData = {
  nodes: [{ id: "web", label: "Web app" }, { id: "api" }, { id: "db", label: "Database" }],
  edges: [
    { source: "web", target: "api" },
    { source: "api", target: "db" },
    { source: "web", target: "web" },
  ],
};

/** This function gives the only element below the host with the class, and fails the test when it is not one element. */
function one(host: FakeElement, name: string): FakeElement {
  const found = host.all(name);
  expect(found).toHaveLength(1);
  return found[0]!;
}

/** A logger that keeps each warning. */
function keptLogger(): ChartLogger & { readonly kept: { readonly message: string; readonly attributes: Readonly<Record<string, string>> }[] } {
  const kept: { message: string; attributes: Readonly<Record<string, string>> }[] = [];
  return { kept, warn: (message, attributes) => kept.push({ message, attributes }) };
}

describe("createGraph", () => {
  it("draws one box with its label for each node, and one route with an arrow for each edge", () => {
    const host = fakeHost();
    createGraph(host as unknown as HTMLElement, { label: "The services", input: { shape: "graph", data: DATA }, router: graphRoutes() });
    expect(one(host, "visuals-graph").getAttribute("data-state")).toBe("ready");
    expect(host.all("visuals-graph-box")).toHaveLength(3);
    expect(host.all("visuals-graph-label").map((label) => label.textContent)).toEqual(["Web app", "api", "Database"]);
    // The edge from a node to itself has no route.
    expect(host.all("visuals-graph-route")).toHaveLength(2);
    expect(host.all("visuals-graph-arrow")).toHaveLength(2);
    expect(one(host, "visuals-graph-summary").textContent).toBe("A graph of 3 nodes and 2 edges.");
    expect(one(host, "visuals-graph-picture").getAttribute("viewBox")).toMatch(/^0 0 \d/);
    expect(one(host, "visuals-graph-table").hidden).toBe(true);
  });

  it("draws the sign of the state of a node, and tells the states in the legend, in the readout and in the summary", () => {
    const host = fakeHost();
    const logger = keptLogger();
    const nodes: GraphData["nodes"] = [
      { id: "a", state: "done", tone: "good" },
      { id: "b", state: "done", tone: "good" },
      { id: "c", state: "blocked", tone: "critical" },
      { id: "d", tone: "loud" as never },
      { id: "e" },
    ];
    const view = createGraph(host as unknown as HTMLElement, { label: "The jobs", input: { shape: "graph", data: { nodes, edges: [{ source: "a", target: "c" }] } }, logger });
    const signs = one(host, "visuals-graph-picture").all("visuals-graph-sign");
    expect(signs.map((sign) => sign.getAttribute("data-tone"))).toEqual(["good", "good", "critical", "unknown"]);
    expect(new Set(signs.map((sign) => sign.getAttribute("d"))).size).toBe(3);
    expect(host.all("visuals-graph-state").map((word) => word.textContent)).toEqual(["done", "blocked", "unknown"]);
    expect(one(host, "visuals-graph-summary").textContent).toBe("A graph of 5 nodes and 1 edge. done: 2. blocked: 1. unknown: 1.");
    view.setNode(2);
    expect(one(host, "visuals-graph-readout").textContent).toBe("c: 1 edge in, 0 edges out. blocked");
    expect(logger.kept.map(({ attributes }) => JSON.stringify(attributes)).join()).toContain("nodes[3].tone");
    // Data with no state has no legend.
    view.setInput({ shape: "graph", data: DATA });
    expect(one(host, "visuals-graph-legend").hidden).toBe(true);
    expect(host.all("visuals-graph-sign")).toHaveLength(0);
  });

  it("draws a tree with no arrows, and tells the parent and the children of the chosen node", () => {
    const host = fakeHost();
    const view = createGraph(host as unknown as HTMLElement, { label: "The teams", input: { shape: "tree", data: { nodes: [{ id: "a" }, { id: "b", parent: "a" }, { id: "c", parent: "a" }] } } });
    expect(host.all("visuals-graph-route")).toHaveLength(2);
    expect(host.all("visuals-graph-arrow")).toHaveLength(0);
    view.setNode(0);
    expect(one(host, "visuals-graph-readout").textContent).toBe("a: a root, 2 children");
    view.setNode(1);
    expect(one(host, "visuals-graph-readout").textContent).toBe("b: 1 parent, 0 children");
  });

  it("chooses a node with the slider and with a click, and marks the edges of the chosen node", () => {
    const host = fakeHost();
    const chosen: (number | undefined)[] = [];
    createGraph(host as unknown as HTMLElement, { label: "The services", input: { shape: "graph", data: DATA }, onNode: (index) => chosen.push(index) });
    const range = one(host, "visuals-graph-range");
    range.value = "1";
    range.dispatchEvent(new Event("input"));
    expect(chosen).toEqual([1]);
    expect(one(host, "visuals-graph-readout").textContent).toBe("api: 1 edge in, 1 edge out");
    expect(range.getAttribute("aria-valuetext")).toBe("api: 1 edge in, 1 edge out");
    expect(host.all("visuals-graph-edge").map((edge) => edge.getAttribute("data-near"))).toEqual(["true", "true"]);
    host.all("visuals-graph-node")[2]!.dispatchEvent(new Event("click"));
    expect(chosen).toEqual([1, 2]);
    expect(host.all("visuals-graph-node").map((node) => node.getAttribute("data-chosen"))).toEqual(["false", "false", "true"]);
  });

  it("shows the table of data that it cannot draw, and the fault", () => {
    const host = fakeHost();
    const view = createGraph(host as unknown as HTMLElement, { label: "The services", input: { shape: "graph", data: { nodes: [{ id: "a" }], edges: [{ source: "a", target: "z" }] } } });
    expect(one(host, "visuals-graph").getAttribute("data-state")).toBe("fault");
    expect(view.picture()).toBeUndefined();
    expect(host.all("visuals-graph-box")).toHaveLength(0);
    expect(one(host, "visuals-graph-message").textContent).toContain("The target of the edge edges[0] is not a node of the data: z.");
    const table = one(host, "visuals-graph-table");
    expect(table.hidden).toBe(false);
    // The table view has a table for the nodes and a table for the edges.
    expect(table.all("visuals-table-grid")).toHaveLength(2);
    view.setInput({ shape: "graph", data: DATA });
    expect(one(host, "visuals-graph").getAttribute("data-state")).toBe("ready");
    expect(host.all("visuals-table-grid")).toHaveLength(0);
  });

  it("logs the parts that it does not draw and the faults of the data, one time for each change", async () => {
    const host = fakeHost();
    const logger = keptLogger();
    const view = createGraph(host as unknown as HTMLElement, { label: "The services", input: { shape: "graph", data: DATA }, logger });
    await Promise.resolve();
    expect(logger.kept.map((record) => record.attributes["visuals.chart.part"])).toEqual(["edges[2]"]);
    expect(logger.kept[0]?.attributes["visuals.chart.kind"]).toBe("graph");
    view.setInput({ shape: "graph", data: DATA });
    await Promise.resolve();
    expect(logger.kept).toHaveLength(1);
    view.setInput({ shape: "tree", data: { nodes: [{ id: 1, parent: 2 }] } });
    await Promise.resolve();
    expect(logger.kept.map((record) => record.attributes["visuals.chart.part"])).toEqual(["edges[2]", "nodes[0].parent"]);
  });

  it("removes itself from the page", () => {
    const host = fakeHost();
    const view = createGraph(host as unknown as HTMLElement, { label: "The services", input: { shape: "graph", data: DATA } });
    view.dispose();
    expect(host.all("visuals-graph")).toHaveLength(0);
  });
});

describe("mountGraph and mountTree", () => {
  it("send the id of the chosen node with the event pick", () => {
    const host = fakeHost();
    const events: GraphPicked[] = [];
    mountGraph(host as unknown as HTMLElement, { rows: DATA, props: { label: "Services" }, emit: (_, payload) => events.push(payload) });
    host.all("visuals-graph-node")[1]!.dispatchEvent(new Event("click"));
    expect(events).toEqual([{ id: "api" }]);
  });

  it("show new rows and props, and an empty message for no rows", () => {
    const host = fakeHost();
    const mount = mountTree(host as unknown as HTMLElement, { rows: { nodes: [{ id: "a" }] } });
    expect(one(host, "visuals-graph").getAttribute("aria-label")).toBe("A tree of nodes");
    mount.update(null, { label: "Teams" });
    expect(one(host, "visuals-graph").getAttribute("data-state")).toBe("empty");
    expect(one(host, "visuals-graph-message").textContent).toBe("The data has no node.");
    expect(one(host, "visuals-graph").getAttribute("aria-label")).toBe("Teams");
    mount.destroy();
    expect(host.all("visuals-graph")).toHaveLength(0);
  });
});

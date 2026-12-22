import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as entry from "./graph.ts";
import { checkGraph, graphPicture, type GraphData, type TreeData } from "./graph-model.ts";
import { GRAPH_RECORD, TREE_RECORD } from "./graph-record.ts";

// The assignments are a check of the types: each record has each field of a component record.
const GRAPH: ComponentRecord = GRAPH_RECORD;
const TREE: ComponentRecord = TREE_RECORD;

describe("GRAPH_RECORD and TREE_RECORD", () => {
  it("are correct component records for the catalog of splay", () => {
    expect(checkRecord(GRAPH)).toMatchObject({ tag: "ok" });
    expect(checkRecord(TREE)).toMatchObject({ tag: "ok" });
    expect(checkCatalog([GRAPH, TREE])).toMatchObject({ tag: "ok" });
  });

  it("accept their fit fixtures, and give a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(GRAPH)).toEqual([]);
    expect(checkRecordTests(TREE)).toEqual([]);
  });

  it("name the mount functions that the entry of the graph view exports", () => {
    expect(entry).toHaveProperty(GRAPH.module.export);
    expect(entry).toHaveProperty(TREE.module.export);
    expect(GRAPH.module.href).toMatch(/\/charts\/graph\.js$/);
    expect(TREE.module.href).toMatch(/\/charts\/graph\.js$/);
  });

  it("have previews that the view can draw", () => {
    const graph = checkShape(shapeById("graph")!, GRAPH_RECORD.preview.rows);
    const tree = checkShape(shapeById("tree")!, TREE_RECORD.preview.rows);
    if (graph.tag !== "ok" || tree.tag !== "ok") throw new Error("A shape does not accept its preview.");
    expect(checkGraph({ shape: "graph", data: graph.value as unknown as GraphData })).toEqual([]);
    expect(checkGraph({ shape: "tree", data: tree.value as unknown as TreeData })).toEqual([]);
  });

  it("keep the state of a node through the check of the shape", () => {
    const { rows } = GRAPH_RECORD.preview;
    const graph = checkShape(shapeById("graph")!, rows);
    if (graph.tag !== "ok") throw new Error("The shape does not accept its preview.");
    const { picture } = graphPicture({ shape: "graph", data: graph.value as unknown as GraphData });
    expect(picture?.nodes.flatMap((node) => (node.state === undefined ? [] : [[node.key, node.state.word, node.state.tone]]))).toEqual([["queue", "near its limit", "warning"], ["worker", "down", "critical"]]);
  });

  it("come first for their shape and their words", () => {
    expect(rank([GRAPH, TREE], { rows: GRAPH_RECORD.preview.rows, words: ["dependencies"] })[0]?.id).toBe("chart.graph");
    expect(rank([GRAPH, TREE], { rows: TREE_RECORD.preview.rows, words: ["hierarchy"] })[0]?.id).toBe("chart.tree");
    expect(rank([GRAPH, TREE], { shapes: ["categories"] })).toEqual([]);
  });
});

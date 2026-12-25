import { describe, expect, it } from "vitest";
import type { WorkBlock, WorkGraph } from "./blocks.ts";
import { workGraphOf } from "./layout.ts";
import { drawWorkGraph, type WorkGraphColors } from "./still.ts";

const COLORS: WorkGraphColors = { block: "#dbe4ff", route: "#6b7280", text: "#1d1d1b" };
const graph = workGraphOf({
  nodes: [{ id: 1, label: "A < B" }, { id: 2, label: "Two" }, { id: 3, label: "Three" }],
  edges: [{ source: 1, target: 2 }, { source: 2, target: 3 }],
}).graph!;

/** This function gives the names of a still, in the order of the paint. */
const names = (svg: string): readonly string[] => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/gu)].map(([, name]) => name!);

const blockAt = (label: string, z: number): WorkBlock => ({ index: 0, id: label, label, state: "", x: 0, z, w: 100, d: 30, h: 80, needs: 0, waiting: [] });

describe("the still of a work graph", () => {
  it("has the name of each task and the count of the tasks that wait for it, from the side and from above", () => {
    for (const view of ["tilt", "flat"] as const) expect([...names(drawWorkGraph(graph, COLORS, view).svg)].sort()).toEqual(["A &lt; B · 2", "Three", "Two · 1"]);
  });

  it("paints the links first, and then the blocks from the back to the front", () => {
    const rows: WorkGraph = { width: 100, depth: 200, blocks: [blockAt("front", 150), blockAt("back", 0), blockAt("middle", 70)], routes: [{ index: 0, source: 1, target: 2, points: [{ x: 50, z: 30 }, { x: 50, z: 70 }] }] };
    const { svg } = drawWorkGraph(rows, COLORS);
    expect(names(svg)).toEqual(["back", "middle", "front"]);
    expect(svg.indexOf('class="r"')).toBeGreaterThan(0);
    expect(svg.indexOf('class="r"')).toBeLessThan(svg.indexOf('class="b"'));
  });

  it("keeps each point of the picture in its box", () => {
    for (const view of ["tilt", "flat"] as const) {
      const { svg, viewBox: [x, y, w, h] } = drawWorkGraph(graph, COLORS, view);
      const points = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/gu)].map(([, u, v]) => [Number(u), Number(v)] as const);
      expect(points.length).toBeGreaterThan(20);
      for (const [u, v] of points) expect([u >= x, u <= x + w, v >= y, v <= y + h]).toEqual([true, true, true, true]);
    }
  });

  it("has only the tops from above", () => {
    expect(drawWorkGraph(graph, COLORS, "flat").svg).not.toContain('class="f"');
    expect(drawWorkGraph(graph, COLORS).svg).toContain('class="f"');
  });

  it("has no motion and no script, and refuses a color that is not safe", () => {
    for (const part of ["animation", "script"]) expect(drawWorkGraph(graph, COLORS).svg).not.toContain(part);
    expect(() => drawWorkGraph(graph, { ...COLORS, route: "red}svg{display:none" })).toThrow(RangeError);
  });

  it("draws a graph with no task as an empty picture", () => {
    expect(drawWorkGraph({ width: 0, depth: 0, blocks: [], routes: [] }, COLORS).viewBox).toEqual([-12, -12, 24, 24]);
  });
});

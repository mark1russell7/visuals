import { describe, expect, it } from "vitest";
import { drawTerrain, type TerrainColors } from "./still.ts";
import { terrainOf, type TerrainData } from "./terrain.ts";

const COLORS: TerrainColors = { steps: ["#000001", "#000002", "#000003", "#000004", "#000005"], near: "#aa7700", over: "#aa0000", plate: "#cccccc", limit: "#111111" };
const DATA: TerrainData = {
  rows: [{ id: 1, label: "One", limit: 4 }, { id: 2, label: "Two" }],
  columns: [{ id: 1, label: "A" }, { id: 2, label: "B" }],
  cells: [{ row: 1, column: 1, value: 10 }, { row: 1, column: 2, value: 1 }, { row: 2, column: 1, value: 5 }],
};

/** This function gives the classes of the solids and the rails of a still, in the order of the paint. */
const paint = (svg: string): readonly string[] => [...svg.matchAll(/<g class="(\w+)"|<path class="(r)"/gu)].map(([, solid, rail]) => solid ?? rail!);

describe("the still of a terrain", () => {
  it("paints the ridges from the back to the front, each with its plate, its blocks and the rail of its limit", () => {
    const { svg, viewBox } = drawTerrain(terrainOf(DATA), COLORS);
    expect(paint(svg)).toEqual(["p", "over", "s0", "r", "p", "s2"]);
    expect(svg).toContain(`viewBox="${viewBox.join(" ")}"`);
    expect(svg).toContain(".over{fill:#aa0000}");
    expect(svg).toContain("stroke:#111111");
  });

  it("puts the rail at the height of the limit: at the front edge of a block with this value, and below a higher block", () => {
    const edgesOf = (value: number): readonly string[] => {
      const { svg } = drawTerrain(terrainOf({ rows: [{ id: 1, label: "One", limit: 4 }], columns: [{ id: 1, label: "A" }], cells: [{ row: 1, column: 1, value }] }), COLORS);
      const rail = /class="r" d="M([^"]+)"/u.exec(svg)![1]!;
      const front = [...svg.matchAll(/class="f" d="M([^"L]+L[^"L]+)L/gu)].at(-1)![1]!;
      return [rail, front];
    };
    const [rail, front] = edgesOf(4);
    expect(rail).toBe(front);
    const [low, high] = edgesOf(8).map((edge) => Number(/ (-?[\d.]+)L/u.exec(edge)![1]));
    expect(high).toBeLessThan(low! - 40);
  });

  it("keeps each point of the picture in its box", () => {
    for (const view of ["tilt", "flat"] as const) {
      const { svg, viewBox: [x, y, w, h] } = drawTerrain(terrainOf(DATA), COLORS, view);
      const points = [...svg.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[LZ"])/gu)].slice(1).map(([, u, v]) => [Number(u), Number(v)] as const);
      expect(points.length).toBeGreaterThan(10);
      for (const [u, v] of points) expect([u >= x, u <= x + w, v >= y, v <= y + h]).toEqual([true, true, true, true]);
    }
  });

  it("is a heat map from above: only the tops, with a height of the picture that does not depend on the values", () => {
    const flat = drawTerrain(terrainOf(DATA), COLORS, "flat");
    expect(flat.svg).not.toContain('class="f"');
    expect(drawTerrain(terrainOf(DATA), COLORS).svg).toContain('class="f"');
    const low = drawTerrain(terrainOf({ ...DATA, cells: [] }), COLORS, "flat");
    expect(Math.abs(low.viewBox[3] - flat.viewBox[3])).toBeLessThanOrEqual(1);
  });

  it("has no motion and no script, and refuses a color that is not safe", () => {
    for (const part of ["animation", "script"]) expect(drawTerrain(terrainOf(DATA), COLORS).svg).not.toContain(part);
    expect(() => drawTerrain(terrainOf(DATA), { ...COLORS, over: "red}svg{display:none" })).toThrow(RangeError);
  });

  it("draws a terrain with no row as an empty picture", () => {
    expect(drawTerrain(terrainOf({ rows: [], columns: [], cells: [] }), COLORS).viewBox).toEqual([-12, -12, 24, 24]);
  });
});

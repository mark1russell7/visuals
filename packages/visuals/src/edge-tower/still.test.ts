import { describe, expect, it } from "vitest";
import { towerSceneOf } from "./layout.ts";
import type { TowerScene } from "./runs.ts";
import { drawTowers, type TowerColors } from "./still.ts";

const COLORS: TowerColors = { glass: "#1f5fa8", frame: "#a8a498", place: "#d4d1c4", run: "#36424e", text: "#1d1d1b" };
const bundle = (count: number): TowerScene => towerSceneOf({ nodes: [{ id: "a", label: "A < B" }, { id: "b", label: "Two" }], edges: Array.from({ length: count }, (_, id) => ({ id, source: "a", target: "b", color: id === 0 ? "#c9740a" : undefined })) }).scene!;
const OPEN = new Set(["a~b"]);
const all = (svg: string, part: RegExp): number => [...svg.matchAll(part)].length;

describe("the still of the towers", () => {
  it("has the names of the two blocks and the number of the run", () => {
    const { svg } = drawTowers(bundle(20), COLORS);
    expect([...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/gu)].map(([, words]) => words).sort()).toEqual(["20", "A &lt; B", "Two"]);
  });

  it.each([2, 20, 200])("shows each of %i windows and its line in the open tower, and only the front windows in the closed tower", (count) => {
    const scene = bundle(count);
    const [open, closed] = [drawTowers(scene, COLORS, OPEN).svg, drawTowers(scene, COLORS).svg];
    expect([all(open, /stroke="[^"]+" d="[^"]+Z"/gu), all(open, /class="l"/gu)]).toEqual([count, count]);
    expect(all(closed, /class="l"/gu)).toBe(0);
    const front = all(closed, /stroke="[^"]+" d="[^"]+Z"/gu);
    expect([front > 0, count === 2 ? front === 2 : front < count]).toEqual([true, true]);
  });

  it("draws each window with one outline, so its glass has no line in it", () => {
    for (const open of [new Set<string>(), OPEN]) {
      const shapes = [...drawTowers(bundle(20), COLORS, open).svg.matchAll(/stroke="[^"]+" d="([^"]+Z)"/gu)].map(([, d]) => d!);
      expect(shapes.length).toBeGreaterThan(5);
      expect(shapes.map((d) => all(d, /M/gu))).toEqual(shapes.map(() => 1));
    }
  });

  it("keeps each point of the picture in its box", () => {
    for (const open of [new Set<string>(), OPEN]) {
      const { svg, viewBox: [x, y, w, h] } = drawTowers(bundle(68), COLORS, open);
      const points = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/gu)].map(([, u, v]) => [Number(u), Number(v)] as const);
      expect(points.length).toBeGreaterThan(100);
      for (const [u, v] of points) expect([u >= x, u <= x + w, v >= y, v <= y + h]).toEqual([true, true, true, true]);
    }
  });

  it("refuses a color that is not safe, and has no script", () => {
    expect(() => drawTowers(bundle(2), { ...COLORS, run: "red}svg{display:none" })).toThrow(RangeError);
    expect(drawTowers(bundle(2), COLORS).svg).not.toContain("script");
  });

  it("draws an empty graph as an empty picture", () => {
    expect(drawTowers({ places: [], runs: [] }, COLORS).viewBox).toEqual([-8, -8, 16, 16]);
  });
});

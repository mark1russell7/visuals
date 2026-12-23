import { describe, expect, it } from "vitest";
import { SLAB_ANGLES, type SlabBoard, type SlabBox } from "./board.ts";
import { drawStill, stillStyle, type StillColors } from "./still.ts";

const boxes: SlabBox[] = [
  { id: "root", depth: 0, x: 0, y: 0, w: 400, h: 300 },
  { id: "a", depth: 1, x: 24, y: 24, w: 180, h: 120 },
  { id: "b", depth: 1, x: 216, y: 24, w: 160, h: 120 },
  { id: "a1", depth: 2, x: 48, y: 48, w: 60, h: 60 },
];
const board: SlabBoard = { bounds: { width: 400, height: 300 }, boxes, stacks: { root: [1, 2, 3], a: [1, 2], a1: [1], ghost: [1] } };

const light: StillColors = {
  levels: [
    { top: "#ecece8", south: "#d6d6d0", side: "#d6d6d0" },
    { top: "#e0e0db", south: "#c4c4bd", side: "#cfcfc9" },
    { top: "#d2d2cc", south: "#b5b5ad", side: "#c1c1ba" },
  ],
  stack: { top: "#5a76dd", south: "#2346c4", side: "#1a379f" },
  line: { color: "#fbfbfa", opacity: 0.55 },
};
const dark: StillColors = {
  levels: [
    { top: "#2a2a27", south: "#1e1e1c", side: "#1e1e1c" },
    { top: "#373733", south: "#262624", side: "#2e2e2b" },
    { top: "#46463f", south: "#30302d", side: "#3a3a36" },
  ],
  stack: { top: "#d6e6ff", south: "#8ab8ff", side: "#5f8fe0" },
  line: { color: "#161615", opacity: 0.55 },
  edge: { color: "#fff", opacity: 0.08 },
};

/** This function removes the style of a still, so two stills compare by their shapes. */
const shapes = (svg: string): string => svg.replace(/<style>[\s\S]*?<\/style>/u, "");

describe("the still of a board", () => {
  it.each([["wide"], ["tall"], ["flat"]] as const)("draws the %s still as an SVG with each stack that has a box", (name) => {
    const still = drawStill(board, SLAB_ANGLES[name], light);
    expect(still.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(still.svg).toContain(`viewBox="${still.viewBox.join(" ")}"`);
    expect(still.stacks).toBe(3);
    expect(still.svg.match(/<g class="k">/gu)).toHaveLength(3);
    expect(still.paths).toBeGreaterThan(3);
  });

  it("makes the tall still taller than it is wide, and the wide still wider than it is tall, for a wide board", () => {
    const [, , wideW, wideH] = drawStill(board, SLAB_ANGLES.wide, light).viewBox;
    const [, , tallW, tallH] = drawStill(board, SLAB_ANGLES.tall, light).viewBox;
    expect(wideW).toBeGreaterThan(wideH);
    expect(tallH).toBeGreaterThan(tallW);
  });

  it("draws the same shapes in each set of colors, with only those colors", () => {
    const one = drawStill(board, SLAB_ANGLES.wide, light);
    const two = drawStill(board, SLAB_ANGLES.wide, dark);
    expect(shapes(two.svg)).toBe(shapes(one.svg));
    expect(two.viewBox).toEqual(one.viewBox);
    expect(one.svg).toContain("#2346c4");
    expect(one.svg).not.toContain("#8ab8ff");
    expect(two.svg).toContain("stroke-opacity:0.08");
    // A picture of a page cannot see the theme of the page
    expect(two.svg).not.toContain("prefers-color-scheme");
  });

  it("plays the rise of the stacks, except with reduced motion, and has no motion on request", () => {
    expect(stillStyle(light)).toContain("@media (prefers-reduced-motion:reduce){.k{animation:none}}");
    expect(drawStill(board, SLAB_ANGLES.wide, light, { motion: false }).svg).not.toContain("@keyframes");
  });

  it("gives each slab the tone of its depth, or the tone of toneOf, in the range of the levels", () => {
    expect(drawStill(board, SLAB_ANGLES.wide, light).svg).toContain('class="d2 t"');
    const one = drawStill(board, SLAB_ANGLES.wide, light, { toneOf: () => 1 }).svg;
    expect(one).not.toMatch(/class="d[02] /u);
    expect(drawStill(board, SLAB_ANGLES.wide, light, { toneOf: () => 9 }).svg).not.toMatch(/class="d[01] /u);
  });

  it("refuses a color that ends a rule of CSS", () => {
    expect(() => stillStyle({ ...light, stack: { ...light.stack, top: "red}svg{display:none" } })).toThrow(RangeError);
    expect(() => stillStyle({ ...light, line: { color: "</style>", opacity: 1 } })).toThrow(RangeError);
  });

  it("refuses a color that takes the rules after it, or that loads an address", () => {
    for (const top of ["red/*", "rgb(1 2 3", "url(//example.com/a)"]) {
      expect(() => stillStyle({ ...light, stack: { ...light.stack, top } }), top).toThrow(RangeError);
    }
  });

  it("draws an empty board as an empty picture of the size of its pad", () => {
    const still = drawStill({ bounds: { width: 0, height: 0 }, boxes: [], stacks: {} }, SLAB_ANGLES.wide, light);
    expect(still).toMatchObject({ viewBox: [-12, -12, 24, 24], stacks: 0, paths: 0 });
  });
});

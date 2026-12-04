import { Color, InstancedMesh, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import type { SlabBoard, SlabBox } from "./board.ts";
import { slabContent, type SlabTheme } from "./content.ts";

const boxes: SlabBox[] = [
  { id: "root", depth: 0, x: 0, y: 0, w: 400, h: 300 },
  { id: "a", depth: 1, x: 24, y: 24, w: 180, h: 120 },
  { id: "b", depth: 1, x: 216, y: 24, w: 160, h: 120 },
  { id: "a1", depth: 2, x: 48, y: 48, w: 60, h: 60 },
];
const board: SlabBoard<SlabBox, string> = { bounds: { width: 400, height: 300 }, boxes, stacks: { root: ["r1", "r2", "r3"], a: ["a1", "a2"], a1: ["x"] } };
const theme: SlabTheme = { sky: "#ffffff", ground: "#808080", levels: ["#111111", "#222222", "#333333"], stack: "#0000ff", hover: "#ffff00", pick: "#ff00ff" };

/** This function gives a ray straight down from above the point x, z of the ground. */
function down(x: number, z: number): Raycaster {
  return new Raycaster(new Vector3(x, 1000, z), new Vector3(0, -1, 0));
}

/** This function gives the meshes of a content: the slabs and the cubes. */
function meshes(objects: readonly unknown[]): [InstancedMesh, InstancedMesh] {
  const [slabs, cubes] = objects;
  if (!(slabs instanceof InstancedMesh) || !(cubes instanceof InstancedMesh)) throw new Error("the content has two instanced meshes");
  return [slabs, cubes];
}

describe("the content of a board on a stage", () => {
  it("has one slab for each box and each plinth, and one cube for each item", () => {
    const content = slabContent(board, { height: () => 800 });
    const [slabs, cubes] = meshes(content.objects);
    // The stack of a deepest box stands on its own slab, with no plinth
    expect(slabs.count).toBe(boxes.length + 2);
    expect(cubes.count).toBe(6);
    expect(content.has("a1")).toBe(true);
    expect(content.has("ghost")).toBe(false);
    expect(content.extent.center).toEqual({ x: 200, y: 0, z: 150 });
    content.dispose();
  });

  it("picks the stack that a ray hits, with its box and its items", () => {
    const content = slabContent(board, { height: () => 800 });
    const pick = content.pick(down(374, 12));
    expect(pick?.record).toBe("root");
    expect(pick?.value).toMatchObject({ items: ["r1", "r2", "r3"], stack: true });
    expect(pick?.distance).toBeGreaterThan(900);
    expect(content.pick(down(300, 100))?.value).toMatchObject({ box: { id: "b" }, items: [], stack: false });
    expect(content.pick(down(-50, -50))).toBeUndefined();
  });

  // A thin stack is hard to hit: on a small picture, a ray 25 units from its axis is within the pick radius
  it("picks a stack within the pick radius before the slab below the ray", () => {
    const near = slabContent(board, { height: () => 200 }).pick(down(178, 11));
    expect(near?.record).toBe("a");
    expect(near?.value).toMatchObject({ items: ["a1", "a2"], stack: true });
    const far = slabContent(board, { height: () => 2000 }).pick(down(178, 11));
    expect(far?.value).toMatchObject({ box: { id: "root" }, stack: false });
    // A narrow picture of 4 degrees makes the same ray far from the stack
    expect(slabContent(board, { height: () => 200, fieldOfView: 4 }).pick(down(178, 11))?.value.stack).toBe(false);
  });

  it("paints the selected box, its plinth and its stack in the color of the pick", () => {
    const content = slabContent(board, { height: () => 800 });
    const [slabs, cubes] = meshes(content.objects);
    content.paint(theme, (record): Highlight => (record === "a" ? 2 : record === "b" ? 1 : 0));
    const at = (mesh: InstancedMesh, index: number): string => {
      const color = new Color();
      mesh.getColorAt(index, color);
      return `#${color.getHexString()}`;
    };
    expect(at(slabs, 0)).toBe("#111111");
    expect(at(slabs, 1)).toBe(theme.pick);
    expect(at(slabs, 2)).toBe(theme.hover);
    expect(at(slabs, 3)).toBe("#333333");
    // The plinths come after the boxes: the plinth of root, then the plinth of a
    expect(at(slabs, 4)).toBe("#111111");
    expect(at(slabs, 5)).toBe(theme.pick);
    expect([0, 1, 2, 3, 4, 5].map((i) => at(cubes, i))).toEqual(["#0000ff", "#0000ff", "#0000ff", theme.pick, theme.pick, "#0000ff"]);
  });

  it("gives each slab the tone of toneOf, in the range of the levels", () => {
    const content = slabContent(board, { height: () => 800, toneOf: () => 7 });
    const [slabs] = meshes(content.objects);
    content.paint(theme, () => 0);
    const color = new Color();
    slabs.getColorAt(0, color);
    expect(`#${color.getHexString()}`).toBe("#333333");
  });
});

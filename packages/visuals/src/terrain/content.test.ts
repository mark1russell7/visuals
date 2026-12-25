import { Color, InstancedMesh, Matrix4, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import { terrainContent, type TerrainTheme } from "./content.ts";
import { TERRAIN_SIZE, terrainOf } from "./terrain.ts";

const theme: TerrainTheme = { sky: "#ffffff", ground: "#808080", steps: ["#000001", "#000002", "#000003", "#000004", "#000005"], near: "#aa7700", over: "#aa0000", plate: "#cccccc", limit: "#111111", hover: "#ffff00", pick: "#ff00ff" };
const terrain = terrainOf({
  rows: [{ id: 1, label: "One", limit: 4 }, { id: 2, label: "Two" }],
  columns: [{ id: 1, label: "A" }, { id: 2, label: "B" }],
  cells: [{ row: 1, column: 1, value: 10 }, { row: 1, column: 2, value: 0 }, { row: 2, column: 1, value: 5 }],
});

/** This function gives a ray straight down from above the point x, z of the ground. */
const down = (x: number, z: number): Raycaster => new Raycaster(new Vector3(x, 1000, z), new Vector3(0, -1, 0));

/** This function gives the two meshes of a content: the blocks, and the plates with the rails. */
function meshes(objects: readonly unknown[]): readonly [InstancedMesh, InstancedMesh] {
  const [values, frames] = objects;
  if (!(values instanceof InstancedMesh) || !(frames instanceof InstancedMesh)) throw new Error("the content has two instanced meshes");
  return [values, frames];
}

/** This function gives the height of a solid and the height of its center. */
function heightOf(mesh: InstancedMesh, at: number): readonly [number, number] {
  const matrix = new Matrix4();
  mesh.getMatrixAt(at, matrix);
  return [matrix.elements[5]!, matrix.elements[13]!];
}

const colorsOf = (mesh: InstancedMesh): readonly string[] =>
  Array.from({ length: mesh.count }, (_, at) => {
    const color = new Color();
    mesh.getColorAt(at, color);
    return `#${color.getHexString()}`;
  });

describe("the content of a terrain on a stage", () => {
  it("has a block for each value, a plate for each ridge and a rail at the height of each limit", () => {
    const content = terrainContent(terrain);
    const [values, frames] = meshes(content.objects);
    expect([values.count, frames.count]).toEqual([3, 3]);
    expect(heightOf(values, 0)).toEqual([TERRAIN_SIZE.height, TERRAIN_SIZE.height / 2]);
    // The value 0 is a thin plate, and not a gap.
    expect(heightOf(values, 1)[0]).toBeGreaterThan(0);
    expect(heightOf(frames, 2)[1]).toBeCloseTo(0.4 * TERRAIN_SIZE.height, 9);
    content.dispose();
  });

  it("picks the ridge and the column below the pointer, also on a place with no value", () => {
    const content = terrainContent(terrain, { recordOf: ({ id }) => `row ${String(id)}` });
    const [first, second] = terrain.ridges;
    const pick = content.pick(down(100, first!.z + 5));
    expect(pick).toMatchObject({ record: "row 1", value: { ridge: { label: "One" }, column: 0 } });
    expect(pick?.distance).toBeCloseTo(1000 - TERRAIN_SIZE.height, 6);
    expect(content.pick(down(600, second!.z + 5))).toMatchObject({ record: "row 2", value: { column: 1 } });
    // The rail is in front of the first ridge.
    expect(content.pick(down(600, first!.z + first!.d + 1))).toMatchObject({ record: "row 1" });
    expect(content.pick(down(-50, 5))).toBeUndefined();
    expect([content.has("row 2"), content.has("2")]).toEqual([true, false]);
  });

  it("keeps the colors of the values, and gives the highlight to the plate and the rail", () => {
    const content = terrainContent(terrain);
    const [values, frames] = meshes(content.objects);
    content.paint(theme, (record): Highlight => (record === "1" ? 2 : 1));
    expect(colorsOf(values)).toEqual([theme.over, theme.steps[0], theme.steps[2]]);
    expect(colorsOf(frames)).toEqual([theme.pick, theme.hover, theme.pick]);
    content.paint(theme, () => 0);
    expect(colorsOf(frames)).toEqual([theme.plate, theme.plate, theme.limit]);
  });
});

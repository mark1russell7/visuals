import { Color, InstancedMesh, Matrix4, Mesh, Raycaster, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import { workGraphContent, type WorkGraphTheme } from "./content.ts";
import { WORK_SIZE, routeShapes } from "./blocks.ts";
import { workGraphOf } from "./layout.ts";

const theme: WorkGraphTheme = { sky: "#ffffff", ground: "#808080", block: "#0000aa", route: "#00aa00", text: "#111111", waiting: "#aa7700", hover: "#ffff00", pick: "#ff00ff" };
/** One -> Two -> Three, and Four -> Three. */
const graph = workGraphOf({ nodes: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }], edges: [{ source: 1, target: 2 }, { source: 2, target: 3 }, { source: 4, target: 3 }] }).graph!;

/** This function gives the meshes of a content: the blocks, and the floor with the links. */
function meshes([blocks, floor]: readonly unknown[]): readonly [InstancedMesh, BufferGeometry] {
  if (!(blocks instanceof InstancedMesh) || !(floor instanceof Mesh)) throw new Error("the content has the blocks and the floor");
  return [blocks, floor.geometry as BufferGeometry];
}

const hex = (color: Color): string => `#${color.getHexString()}`;
const blockColors = (mesh: InstancedMesh): readonly string[] =>
  Array.from({ length: mesh.count }, (_, at) => {
    const color = new Color();
    mesh.getColorAt(at, color);
    return hex(color);
  });

/** This function gives the colors of each link in the sequence of the data. A link with more than one color gives each of them. */
function linkColors(floor: BufferGeometry): readonly string[] {
  let from = 0;
  const links = graph.routes.map(({ points }) => {
    const end = from + routeShapes(points).reduce((sum, { length }) => sum + 3 * (length - 2), 0);
    const seen = new Set<string>();
    for (; from < end; from += 1) seen.add(hex(new Color().fromBufferAttribute(floor.getAttribute("color") as never, from)));
    return [...seen].join(" ");
  });
  expect(from).toBe(floor.getAttribute("position").count);
  return links;
}

describe("the content of a work graph on a stage", () => {
  it("puts each block on the floor, in its place and with its height", () => {
    const content = workGraphContent(graph);
    const [blocks] = meshes(content.objects);
    const matrix = new Matrix4();
    graph.blocks.forEach(({ x, z, w, d, h }, at) => {
      blocks.getMatrixAt(at, matrix);
      expect(new Vector3(-0.5, -0.5, -0.5).applyMatrix4(matrix).toArray().map((n) => Math.round(n * 100) / 100)).toEqual([x, 0, z].map((n) => Math.round(n * 100) / 100));
      expect(new Vector3(0.5, 0.5, 0.5).applyMatrix4(matrix).y).toBeCloseTo(h, 3);
      expect(new Vector3(0.5, 0.5, 0.5).applyMatrix4(matrix).z).toBeCloseTo(z + d, 3);
      expect(new Vector3(0.5, 0.5, 0.5).applyMatrix4(matrix).x).toBeCloseTo(x + w, 3);
    });
    content.dispose();
  });

  it("picks the task below the pointer, and nothing on the floor", () => {
    const content = workGraphContent(graph, { recordOf: ({ id }) => `task ${String(id)}` });
    const down = (x: number, z: number): Raycaster => new Raycaster(new Vector3(x, 1000, z), new Vector3(0, -1, 0));
    const first = graph.blocks[0]!;
    const pick = content.pick(down(first.x + first.w / 2, first.z + first.d / 2));
    expect(pick).toMatchObject({ record: "task 1", value: { id: 1 } });
    expect(pick?.distance).toBeCloseTo(1000 - WORK_SIZE.high, 3);
    expect(content.pick(down(-50, -50))).toBeUndefined();
    expect([content.has("task 2"), content.has("2")]).toEqual([true, false]);
  });

  it("shows the tasks that wait for the selected task and the links on the way, and no other link", () => {
    const content = workGraphContent(graph);
    const [blocks, floor] = meshes(content.objects);
    content.paint(theme, (record): Highlight => (record === "1" ? 2 : 0));
    expect(blockColors(blocks)).toEqual([theme.pick, theme.waiting, theme.waiting, theme.block]);
    expect(linkColors(floor)).toEqual([theme.waiting, theme.waiting, theme.route]);
    // The selected task goes before the task under the pointer.
    content.paint(theme, (record): Highlight => (record === "2" ? 2 : record === "4" ? 1 : 0));
    expect(blockColors(blocks)).toEqual([theme.block, theme.pick, theme.waiting, theme.hover]);
    expect(linkColors(floor)).toEqual([theme.route, theme.waiting, theme.route]);
    content.paint(theme, () => 0);
    expect(new Set([...blockColors(blocks), ...linkColors(floor)])).toEqual(new Set([theme.block, theme.route]));
  });
});

import { Color, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Raycaster, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import type { StageFrame } from "../stage/stage.ts";
import { TOWER_OPEN_TIME, towerContent, type TowerContent, type TowerTheme } from "./content.ts";
import { towerSceneOf } from "./layout.ts";
import type { PlacedRun, RunEdge, TowerScene } from "./runs.ts";
import { glassPoint, partsOf } from "./shape.ts";

const theme: TowerTheme = { sky: "#ffffff", ground: "#808080", glass: "#0000aa", frame: "#aaaaaa", place: "#cccccc", run: "#333333", text: "#111111", hover: "#ffff00", pick: "#ff00ff" };
const bundle = (count: number): TowerScene => towerSceneOf({ nodes: [{ id: "a" }, { id: "b" }], edges: Array.from({ length: count }, (_, id) => ({ id, source: "a", target: "b", color: id === 1 ? "#00aa00" : undefined })) }).scene!;
const RUN = "a~b";

/** This function gives the three meshes of a content: the glass, the round parts, and the blocks with the lines. */
function meshes([glass, rounds, solids]: readonly unknown[]): readonly [BufferGeometry, InstancedMesh, InstancedMesh] {
  if (!(glass instanceof Mesh) || !(rounds instanceof InstancedMesh) || !(solids instanceof InstancedMesh)) throw new Error("the content has the glass, the round parts and the solid parts");
  return [glass.geometry as BufferGeometry, rounds, solids];
}

const frame = (seconds: number, settle = false): StageFrame => ({ seconds, camera: new PerspectiveCamera(), height: 400, fieldOfView: 40, settle });
const settled = (content: TowerContent, open: boolean): TowerContent => {
  content.setOpen(RUN, open);
  content.step?.(frame(0, true));
  return content;
};

/** This function gives the ray of a person who looks straight at the middle of a window from the outside. */
function at(run: PlacedRun, { window }: RunEdge, open: 0 | 1): Raycaster {
  const target = glassPoint(run, window, 0.5, 0.5, open);
  const angle = (window.from + window.to) / 2;
  const out = open === 1 ? new Vector3(0, 0, 1) : new Vector3(Math.sin(angle), 0, Math.cos(angle));
  const start = new Vector3(target.x, target.y, target.z).addScaledVector(out, open === 1 ? 0.5 : 9);
  return new Raycaster(start, out.negate());
}

/** This function gives the count of the boxes that have a size. A box with no size is not in the picture. */
const visible = (mesh: InstancedMesh, from: number): number =>
  Array.from({ length: mesh.count - from }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(from + index, matrix);
    // A box with a negative determinant shows its inner sides.
    expect(matrix.determinant()).toBeGreaterThanOrEqual(0);
    return matrix.determinant() === 0 ? 0 : 1;
  }).reduce((sum: number, one) => sum + one, 0);

describe("the towers on a stage", () => {
  it.each([2, 20, 200])("have three objects for %i edges, and their glass is one mesh with one window for each edge", (count) => {
    const content = towerContent(bundle(count));
    expect(content.objects).toHaveLength(3);
    for (let id = 0; id < count; id += 1) expect(content.has(String(id))).toBe(true);
    expect([content.has(String(count)), content.has(RUN)]).toEqual([false, false]);
    content.dispose();
  });

  it.each([2, 20, 200])("give the edge of each window of %i edges to a tap, in the closed tower and in the open tower", (count) => {
    const scene = bundle(count);
    const content = towerContent(scene, { recordOf: ({ id }) => `edge ${String(id)}` });
    const run = scene.runs[0]!;
    for (const open of [0, 1, 0] as const) {
      settled(content, open === 1);
      expect(run.edges.map((edge) => content.pick(at(run, edge, open))?.record)).toEqual(run.edges.map(({ id }) => `edge ${String(id)}`));
    }
    content.dispose();
  });

  it("give no edge to a tap beside the tower, on a block, or on a window at the far side", () => {
    const scene = bundle(20);
    const content = towerContent(scene);
    const run = scene.runs[0]!;
    const height = run.tower.windows[0]!.bottom + 1;
    expect(content.pick(new Raycaster(new Vector3(run.x + 200, height, run.z + 200), new Vector3(0, 0, -1)))).toBeUndefined();
    // The ray starts in the tower, so it comes to the inner side of the glass.
    expect(content.pick(new Raycaster(new Vector3(run.x, height, run.z), new Vector3(0, 0, 1)))).toBeUndefined();
    const block = scene.places[0]!;
    const low = run.tower.windows.at(-1)!.bottom + 1;
    const across = new Raycaster(new Vector3(block.x - 100, low, run.z), new Vector3(1, 0, 0));
    expect(low).toBeLessThan(block.height);
    expect(content.pick(across)).toBeUndefined();
    content.dispose();
  });

  it("give no edge to a tap on the frame of a tower that hides a different tower", () => {
    const { places, runs } = bundle(20);
    const front = runs[0]!;
    const floors = [...new Set(front.tower.windows.map(({ bottom }) => bottom))].sort((a, b) => a - b);
    const top = Math.max(...front.tower.windows.filter(({ bottom }) => bottom === floors[0]).map((window) => window.top));
    const between = (top + floors[1]!) / 2;
    // The windows of the tower at the back are higher, so one of them is behind the frame between two floors of the front tower.
    const up = between - (floors[0]! + top) / 2;
    const back: PlacedRun = { ...front, id: "back", z: front.z - 200, edges: front.edges.map((edge) => ({ ...edge, id: `back ${String(edge.id)}`, window: { ...edge.window, bottom: edge.window.bottom + up, top: edge.window.top + up } })) };
    const ray = new Raycaster(new Vector3(front.x + 2, between, front.z + 90), new Vector3(0, 0, -1));
    expect(towerContent({ places, runs: [back] }).pick(ray)?.record).toMatch(/^back /);
    expect(towerContent({ places, runs: [front, back] }).pick(ray)).toBeUndefined();
    // The open tower has no frame, so the way to the back is free.
    expect(towerContent({ places, runs: [front, back] }, { open: new Set([RUN]) }).pick(ray)?.record).toMatch(/^back /);
  });

  it("open and close in a time, and show the line of each edge only while the tower is not closed", () => {
    const scene = bundle(20);
    const content = towerContent(scene);
    const [glass, , solids] = meshes(content.objects);
    const closed = [...glass.getAttribute("position").array];
    const lines = solids.count - scene.places.length;
    const single = lines - 20 * (lines / 21);
    expect(content.step?.(frame(0.1))).toBe(false);
    expect(visible(solids, scene.places.length)).toBe(single);
    content.setOpen(RUN, true);
    expect(content.step?.(frame(TOWER_OPEN_TIME / 2))).toBe(true);
    expect([...glass.getAttribute("position").array]).not.toEqual(closed);
    expect(content.step?.(frame(TOWER_OPEN_TIME))).toBe(false);
    // The open tower has the lines of its edges, and the line of the closed run is away.
    expect(visible(solids, scene.places.length)).toBe(20 * single);
    content.setOpen(RUN, false);
    expect(content.step?.(frame(TOWER_OPEN_TIME / 2))).toBe(true);
    expect(content.step?.(frame(TOWER_OPEN_TIME))).toBe(false);
    expect([...glass.getAttribute("position").array]).toEqual(closed);
    expect(visible(solids, scene.places.length)).toBe(single);
    content.dispose();
  });

  it("show the new state immediately to a person who asks for less motion", () => {
    const content = towerContent(bundle(20));
    content.setOpen(RUN, true);
    expect(content.step?.(frame(0.001, true))).toBe(false);
    const [glass] = meshes(content.objects);
    const open = meshes(towerContent(bundle(20), { open: new Set([RUN]) }).objects)[0];
    expect([...glass.getAttribute("position").array]).toEqual([...open.getAttribute("position").array]);
    content.setOpen("no run", true);
    expect(content.step?.(frame(0.001))).toBe(false);
  });

  it("give a window its own color, the color of the theme, or the color of its highlight, and move the selected window out", () => {
    const scene = bundle(4);
    const content = towerContent(scene);
    const [glass] = meshes(content.objects);
    const order = scene.runs[0]!.edges.map(({ id }) => id);
    // A window of a floor with fewer windows is wider, so it has more corners.
    const first = [0];
    for (const { window } of scene.runs[0]!.edges) first.push(first.at(-1)! + (partsOf(window) + 1) * 2);
    expect(first.at(-1)).toBe(glass.getAttribute("color").count);
    const low = (): readonly string[] => order.map((_, edge) => `#${new Color().fromBufferAttribute(glass.getAttribute("color"), first[edge]!).getHexString()}`);
    content.paint(theme, () => 0);
    expect([order, low()]).toEqual([[0, 1, 2, 3], [theme.glass, "#00aa00", theme.glass, theme.glass]]);
    const still = [...glass.getAttribute("position").array];
    content.paint(theme, (record): Highlight => (record === "2" ? 2 : record === "3" ? 1 : 0));
    expect(low()).toEqual([theme.glass, "#00aa00", theme.pick, theme.hover]);
    const moved = [...glass.getAttribute("position").array];
    const changed = order.map((_, edge) => moved.slice(first[edge]! * 3, first[edge + 1]! * 3).some((value, index) => value !== still[first[edge]! * 3 + index]));
    expect(changed).toEqual([false, false, true, true]);
    content.paint(theme, () => 0);
    expect([...glass.getAttribute("position").array]).toEqual(still);
    content.dispose();
  });

  it("draw a graph with no edge and an empty graph", () => {
    for (const nodes of [[], [{ id: 1 }]]) {
      const content = towerContent(towerSceneOf({ nodes, edges: [] }).scene!);
      content.paint(theme, () => 0);
      expect(content.pick(new Raycaster(new Vector3(0, 100, 0), new Vector3(0, -1, 0)))).toBeUndefined();
      expect(Object.values(content.extent.center).every(Number.isFinite)).toBe(true);
      content.dispose();
    }
  });
});

import { InstancedMesh, Matrix4, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { LinkMark, Mark, PointMark } from "../marks/mark.ts";
import { createMarkers, type MarkersTheme } from "./content.ts";
import { createCubes } from "./cubes.ts";

const THEME: MarkersTheme = { sky: "#ffffff", ground: "#808080", levels: { unknown: "#888888", ok: "#008800", near: "#aa7700", over: "#cc0000" }, halo: "#ffffff", accent: "#0000ff", field: [] };
const node = (record: string, x: number, level: PointMark["level"] = "ok"): PointMark => ({ type: "point", record, kind: "node", level, label: `The ${record}`, frame: { at: { x, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } }, size: 1 });
const NODES = [node("a", 0), node("b", 6, "over")] as const;
const LINK: LinkMark = { type: "link", record: "a-b", kind: "edge", level: "near", label: "From a to b", from: { record: "a", at: NODES[0].frame.at }, to: { record: "b", at: NODES[1].frame.at } };
const MARKS: readonly Mark[] = [...NODES, LINK];

/** This function makes a camera in front of the marks, and a ray through a point of the space. */
const camera = new PerspectiveCamera(40, 2, 0.1, 100);
camera.position.set(3, 4, 14);
camera.lookAt(3, 0, 0);
camera.updateMatrixWorld();
const rayTo = (x: number, y: number, z: number): Raycaster => {
  const at = new Vector3(x, y, z).project(camera);
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2(at.x, at.y), camera);
  return ray;
};
const FRAME = { camera, seconds: 0, settle: true, height: 400, fieldOfView: 40 };

describe("the cubes of marks", () => {
  it("gives the pointer the same mark as the signs do, and a link in the space between two of its cubes", () => {
    const [cubes, markers] = [createCubes(MARKS), createMarkers(MARKS)];
    for (const content of [cubes, markers]) {
      content.paint(THEME, () => 0);
      content.step?.(FRAME);
    }
    for (const mark of NODES) {
      const [cube, sign] = [cubes.pick(rayTo(mark.frame.at.x, 0.1, 0)), markers.pick(rayTo(mark.frame.at.x, 0, 0))];
      expect(cube?.record).toBe(sign?.record);
      expect(cube?.value).toBe(sign?.value);
      expect(cube?.value).toBe(mark);
    }
    const [first, second] = cubes.forms[2]!.cubes;
    expect(cubes.pick(rayTo((first!.center.x + second!.center.x) / 2, first!.center.y, 0))?.value).toBe(LINK);
    expect(cubes.pick(rayTo(3, 5, 0))).toBeUndefined();
    expect(MARKS.map(({ record }) => cubes.has(record))).toEqual([true, true, true]);
    cubes.dispose();
    markers.dispose();
  });

  it("gives the nearer node when one cube is in front of a different cube", () => {
    const front = { ...node("front", 0), frame: { at: { x: 3, y: 0, z: 5 }, out: { x: 0, y: 1, z: 0 } } };
    const cubes = createCubes([{ ...front, record: "back", frame: { ...front.frame, at: { x: 3, y: 0, z: 0 } } }, front]);
    const direction = new Vector3(0, 0, -1);
    const pick = cubes.pick(new Raycaster(new Vector3(3, 0.5, 20), direction));
    expect([pick?.record, pick!.distance! < 15]).toEqual(["front", true]);
    cubes.dispose();
  });

  it("shows a highlight with a larger cube and the color of the highlight, for a node and for an edge", () => {
    const cubes = createCubes(MARKS);
    cubes.paint(THEME, () => 0);
    const [hull, body] = cubes.objects as readonly InstancedMesh[];
    const matrix = new Matrix4();
    const sizeOf = (mesh: InstancedMesh, at: number): number => {
      mesh.getMatrixAt(at, matrix);
      return new Vector3().setFromMatrixScale(matrix).x;
    };
    const before = [sizeOf(body!, 0), sizeOf(body!, 1), sizeOf(body!, 2)];
    cubes.paint(THEME, (record) => (record === "a" ? 2 : record === "a-b" ? 1 : 0));
    expect([sizeOf(body!, 0), sizeOf(body!, 1), sizeOf(body!, 2)]).toEqual([expect.closeTo(before[0]! * 1.3, 5), before[1], expect.closeTo(before[2]! * 1.15, 5)]);
    expect(Array.from(hull!.instanceColor!.array.slice(0, 6))).toEqual([0, 0, 1, 1, 1, 1]);
    cubes.dispose();
  });

  it("draws no box inside out, and has one sign for each level of the nodes", () => {
    const cubes = createCubes([...MARKS, node("c", 3, "unknown")]);
    const [, body, ...signs] = cubes.objects as readonly InstancedMesh[];
    const matrix = new Matrix4();
    for (let at = 0; at < body!.count; at += 1) {
      body!.getMatrixAt(at, matrix);
      expect(matrix.determinant()).toBeGreaterThan(0);
    }
    expect(signs.map(({ count }) => count)).toEqual([1, 1, 1]);
    cubes.dispose();
  });

  it("is an empty picture for a list with no node and no edge", () => {
    const cubes = createCubes([]);
    cubes.paint(THEME, () => 0);
    expect([cubes.objects.some(({ visible }) => visible), cubes.extent.corners, cubes.pick(rayTo(0, 0, 0))]).toEqual([false, [], undefined]);
    cubes.dispose();
  });
});

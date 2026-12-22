import { Color, PerspectiveCamera, Raycaster, Vector3, type InstancedMesh } from "three";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import type { LinkMark } from "../marks/mark.ts";
import type { StageFrame } from "../stage/stage.ts";
import { createArcs, type ArcsTheme } from "./arcs.ts";

const theme: ArcsTheme = {
  sky: "#ffffff",
  ground: "#808080",
  levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" },
  accent: "#f2b705",
  kinds: { waits: "#7a5aa8" },
};
const none = (): Highlight => 0;
const link = (record: string, z: number, kind = "calls"): LinkMark => ({
  type: "link",
  record,
  kind,
  level: "ok",
  label: record,
  from: { record: `${record}:from`, at: { x: 0, y: 0, z } },
  to: { record: `${record}:to`, at: { x: 10, y: 0, z } },
});
/** This function gives a ray that looks along the negative z axis to a point. */
const rayTo = (x: number, y: number): Raycaster => new Raycaster(new Vector3(x, y, 50), new Vector3(0, 0, -1));
const meshOf = (content: { readonly objects: readonly unknown[] }): InstancedMesh => content.objects[0] as InstancedMesh;
const colorOf = (mesh: InstancedMesh, index: number): Color => {
  const color = new Color();
  mesh.getColorAt(index, color);
  return color;
};
/** The width of an instance: the length of the first column of its matrix. */
const widthOf = (mesh: InstancedMesh, index: number): number => new Vector3().fromArray(mesh.instanceMatrix.array, index * 16).length();

describe("createArcs", () => {
  it("is pale at the start and strong at the end", () => {
    const content = createArcs([link("a", 0), link("b", 1, "waits")]);
    content.paint(theme, none);
    const mesh = meshOf(content);
    expect(mesh.count).toBe(20);
    const away = (index: number, hex: string): number => {
      const [one, other] = [colorOf(mesh, index), new Color(hex)];
      return Math.hypot(one.r - other.r, one.g - other.g, one.b - other.b);
    };
    for (let index = 1; index < 10; index += 1) expect(away(index, theme.levels.ok)).toBeLessThan(away(index - 1, theme.levels.ok));
    // A kind with its own color uses it.
    expect(away(19, "#7a5aa8")).toBeLessThan(away(19, theme.levels.ok));
  });

  it("gives the arc in front of two arcs below the pointer, and an arc near the pointer", () => {
    const content = createArcs([link("back", -5), link("front", 5)], { width: 0.2 });
    content.paint(theme, none);
    // The top of the arc is 2.8 above its ends.
    expect(content.pick(rayTo(5, 2.8))?.record).toBe("front");
    expect(content.pick(rayTo(5, 2.8))?.value.label).toBe("front");
    expect(content.pick(rayTo(5, 1))).toBeUndefined();
    content.show((mark) => mark.record !== "front");
    expect(content.pick(rayTo(5, 2.8))?.record).toBe("back");
    expect(content.pick(rayTo(5, 2.93))?.record).toBe("back");
    expect(widthOf(meshOf(content), 0)).toBeGreaterThan(0);
    expect(widthOf(meshOf(content), 10)).toBe(0);
  });

  it("is wide while its record or one of its ends has a highlight", () => {
    const content = createArcs([link("a", 0), link("b", 1)], { width: 1 });
    content.paint(theme, (record) => (record === "a:to" ? 1 : record === "b" ? 2 : 0));
    const mesh = meshOf(content);
    expect(widthOf(mesh, 0)).toBeCloseTo(1.6, 5);
    expect(widthOf(mesh, 10)).toBeCloseTo(2.2, 5);
    expect(content.has("a:from")).toBe(true);
    expect(content.has("c")).toBe(false);
    content.paint(theme, none);
    expect(widthOf(mesh, 0)).toBeCloseTo(1, 5);
  });

  it("uses the style of each link, and the size of a pixel of the stage", () => {
    const content = createArcs([link("a", 0), link("b", 1, "waits")], { width: 0.01, style: (mark) => (mark.kind === "waits" ? "dotted" : "solid") });
    expect(meshOf(content).count).toBe(30);
    content.paint(theme, none);
    const camera = new PerspectiveCamera();
    const frame = { camera, fieldOfView: 32, width: 800, height: 600 } as unknown as StageFrame;
    expect(content.step?.(frame)).toBe(false);
    // 4 pixels at the distance 49 are 0.19 units. The first dot of the step has its middle at 5.25, 4.158 above its ends.
    expect(content.pick(rayTo(5.25, 4.158 + 0.15))?.record).toBe("b");
    expect(content.pick(rayTo(5.25, 4.158 + 0.5))).toBeUndefined();
  });

  it("has an extent around the arcs, and none for no link", () => {
    const content = createArcs([link("a", 0)]);
    expect(content.extent.center.x).toBe(5);
    expect(content.extent.center.y).toBeCloseTo(1.4, 9);
    expect(content.extent.corners).toHaveLength(8);
    content.dispose();
    const empty = createArcs([]);
    empty.paint(theme, none);
    expect(empty.extent.corners).toEqual([]);
    expect(empty.pick(rayTo(0, 0))).toBeUndefined();
  });
});

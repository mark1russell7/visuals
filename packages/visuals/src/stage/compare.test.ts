import { BoxGeometry, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { StageTheme } from "../theme.ts";
import { GHOST, compareContents } from "./compare.ts";
import type { StageContent, StageFrame } from "./stage.ts";

interface Scene extends StageContent<string> {
  readonly material: MeshStandardMaterial;
  readonly calls: string[];
}

/** This function makes a content with one box of one record, at a position on the x axis. */
function scene(name: string, record: string, x: number, opacity = 1): Scene {
  const material = new MeshStandardMaterial({ opacity, transparent: opacity < 1 });
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material);
  mesh.position.x = x;
  mesh.updateMatrixWorld();
  const calls: string[] = [];
  return {
    material,
    calls,
    objects: [mesh],
    extent: { corners: [{ x: x - 0.5, y: 0, z: 0 }], center: { x, y: 0, z: 0 } },
    has: (one) => one === record,
    pick: (ray) => (ray.intersectObject(mesh).length > 0 ? { record, value: name } : undefined),
    paint: (_theme, highlight) => void calls.push(`paint:${String(highlight(record))}`),
    step: () => {
      calls.push("step");
      return name === "before";
    },
    dispose: () => void calls.push("dispose"),
  };
}

const theme: StageTheme = { sky: "#ffffff", ground: "#808080" };
const rayAt = (x: number): Raycaster => new Raycaster(new Vector3(x, 0, 10), new Vector3(0, 0, -1));

describe("compareContents", () => {
  it("shows the first scene as a ghost in a picture of the two scenes", () => {
    const before = scene("before", "desk", 0, 0.8);
    const after = scene("after", "desk", 3);
    const content = compareContents(before, after);
    content.paint(theme, () => 0);
    content.paint(theme, () => 0);
    expect(content.side).toBe("both");
    expect(before.material).toMatchObject({ transparent: true, depthWrite: false });
    expect(before.material.opacity).toBeCloseTo(0.8 * GHOST);
    expect(after.material).toMatchObject({ opacity: 1, transparent: false, depthWrite: true });
  });

  it("gives the first scene its own look again when it is alone", () => {
    const before = scene("before", "desk", 0);
    const after = scene("after", "desk", 3);
    const content = compareContents(before, after);
    content.paint(theme, () => 0);
    content.show("before");
    expect(before.material).toMatchObject({ opacity: 1, transparent: false, depthWrite: true });
    expect([before.objects[0]?.visible, after.objects[0]?.visible]).toEqual([true, false]);
    content.show("after");
    expect([before.objects[0]?.visible, after.objects[0]?.visible]).toEqual([false, true]);
  });

  it("finds only a record of a scene that the picture shows", () => {
    const content = compareContents(scene("before", "desk", 0), scene("after", "shelf", 3));
    const picks = (): (string | undefined)[] => [content.pick(rayAt(0))?.record, content.pick(rayAt(3))?.record];
    expect(picks()).toEqual(["desk", "shelf"]);
    content.show("before");
    expect(picks()).toEqual(["desk", undefined]);
    content.show("after");
    expect(picks()).toEqual([undefined, "shelf"]);
    expect([content.has("desk"), content.has("shelf"), content.has("lamp")]).toEqual([true, true, false]);
  });

  it("has the corners of the two scenes, and gives each call to the two contents", () => {
    const before = scene("before", "desk", 0);
    const after = scene("after", "desk", 3);
    const content = compareContents(before, after, "after");
    expect(content.extent.corners.map((corner) => corner.x)).toEqual([-0.5, 2.5]);
    content.paint(theme, () => 2);
    expect(content.step?.({} as StageFrame)).toBe(true);
    content.dispose();
    for (const { calls } of [before, after]) expect(calls).toEqual(["paint:2", "step", "dispose"]);
  });
});

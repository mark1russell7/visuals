import type { Material, Mesh, Object3D } from "three";
import type { StageTheme } from "../theme.ts";
import type { StageContent } from "./stage.ts";

/** The scene that a comparison shows: the first scene, the second scene, or the two scenes in one picture. */
export type ComparedSide = "before" | "after" | "both";

/** A content that compares two contents. The page changes the side, then it starts `refresh` of the stage. */
export interface ComparedContent<P, T extends StageTheme = StageTheme> extends StageContent<P, T> {
  /** The side that the picture shows. */
  readonly side: ComparedSide;
  /** This function shows one side. The camera does not move, so a person sees each difference at its position. */
  show(side: ComparedSide): void;
}

/** The part of its opacity that the first scene keeps in a picture of the two scenes. */
export const GHOST = 0.25;

/** The parts of a material that a ghost changes. */
type Look = Pick<Material, "opacity" | "transparent" | "depthWrite">;

/** This function gives each material of a list of objects one time, also the materials of the objects in them. */
function materialsOf(objects: readonly Object3D[]): readonly Material[] {
  const materials = new Set<Material>();
  for (const root of objects) {
    root.traverse((object) => {
      const { material } = object as Partial<Mesh>;
      if (material === undefined) return;
      for (const one of Array.isArray(material) ? material : [material]) materials.add(one);
    });
  }
  return [...materials];
}

/**
 * This function makes one content from two contents of the same space, for example a room before and after a change.
 *
 * - The side `both` shows the second scene, with the first scene as a ghost: `GHOST` of its opacity.
 * - The extent has the corners of the two contents. So a view shows each of them, and a change of the side keeps the camera.
 * - A record that the two contents have is one record: each of them gets its highlight.
 * - A pick finds only a record of a scene that the picture shows. In a picture of the two scenes, a record of the second scene is first.
 * - A material with its own shader ignores its opacity, so its mark stays in full in the ghost.
 * - The two contents have no material together. Put HTML layers, for example labels, in a stack on top of the comparison.
 * - The stage disposes the comparison, and the comparison disposes the two contents.
 */
export function compareContents<P, T extends StageTheme = StageTheme>(before: StageContent<P, T>, after: StageContent<P, T>, first: ComparedSide = "both"): ComparedContent<P, T> {
  const materials = materialsOf(before.objects);
  /** The looks of the materials of the first scene, as its content set them. */
  let looks: readonly Look[] = [];
  let side = first;

  const keepLooks = (): void => {
    looks = materials.map(({ opacity, transparent, depthWrite }) => ({ opacity, transparent, depthWrite }));
  };
  const applyLook = (material: Material, look: Look): void => {
    // The renderer makes a different program for a transparent material.
    if (material.transparent !== look.transparent) material.needsUpdate = true;
    Object.assign(material, look);
  };
  const restore = (): void => {
    for (const [at, look] of looks.entries()) {
      const material = materials[at];
      if (material !== undefined) applyLook(material, look);
    }
  };
  const apply = (): void => {
    for (const object of before.objects) object.visible = side !== "after";
    for (const object of after.objects) object.visible = side !== "before";
    if (side !== "both") return;
    for (const [at, look] of looks.entries()) {
      const material = materials[at];
      if (material !== undefined) applyLook(material, { opacity: look.opacity * GHOST, transparent: true, depthWrite: false });
    }
  };
  const corners = [...before.extent.corners, ...after.extent.corners];
  keepLooks();
  apply();

  return {
    objects: [...before.objects, ...after.objects],
    extent: { ...before.extent, corners },
    camera: before.camera,
    get side() {
      return side;
    },
    show(next): void {
      restore();
      side = next;
      apply();
    },
    has: (record) => before.has(record) || after.has(record),
    // A ray also finds an object that is not visible, so the pick asks only the scenes of the picture.
    pick: (ray) => (side === "before" ? undefined : after.pick(ray)) ?? (side === "after" ? undefined : before.pick(ray)),
    paint(theme, highlight): void {
      restore();
      before.paint(theme, highlight);
      after.paint(theme, highlight);
      keepLooks();
      apply();
    },
    step(frame): boolean {
      const active = before.step?.(frame) ?? false;
      return (after.step?.(frame) ?? false) || active;
    },
    dispose(): void {
      before.dispose();
      after.dispose();
    },
  };
}

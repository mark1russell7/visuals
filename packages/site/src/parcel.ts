import { BoxGeometry, Mesh, MeshLambertMaterial } from "three";
import type { StageTheme } from "@mark1russell7/visuals";
import type { StageContent } from "@mark1russell7/visuals/three";
import { PARCEL_BOXES, type ParcelBox } from "./bubble-sample.ts";

/** The colors of the parcel. Each color is a CSS hex color. */
export interface ParcelTheme extends StageTheme {
  readonly parcel: Readonly<Record<ParcelBox["look"], string>>;
  /** The color of a part under the pointer, and of a selected part. */
  readonly accent: string;
}

/** The part of the color of the highlight in a box, for each highlight. */
const TINT: readonly [number, number, number] = [0, 0.2, 0.4];

/** This function makes the content of a stage that shows the parcel as a solid object. A pick gives the part of the parcel. */
export function parcelContent(): StageContent<ParcelBox, ParcelTheme> {
  const meshes = PARCEL_BOXES.map(({ size, center }) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshLambertMaterial());
    mesh.position.set(...center);
    mesh.updateMatrixWorld();
    return mesh;
  });
  const [x, y, z] = PARCEL_BOXES[0]!.size;
  return {
    objects: meshes,
    extent: { center: { x: 0, y: y / 2, z: 0 }, corners: [-1, 1].flatMap((side) => [0, y].flatMap((top) => [-1, 1].map((front) => ({ x: (side * x) / 2, y: top, z: (front * z) / 2 })))) },
    has: (record) => PARCEL_BOXES.some(({ name }) => name === record),
    pick(ray) {
      const [hit] = ray.intersectObjects(meshes, false);
      const box = PARCEL_BOXES[meshes.findIndex((mesh) => mesh === hit?.object)];
      return hit === undefined || box === undefined ? undefined : { record: box.name, value: box, distance: hit.distance };
    },
    paint(theme, highlight): void {
      const accent = new MeshLambertMaterial({ color: theme.accent });
      PARCEL_BOXES.forEach(({ name, look }, at) => meshes[at]!.material.color.set(theme.parcel[look]).lerp(accent.color, TINT[highlight(name)]));
      accent.dispose();
    },
    dispose(): void {
      for (const { geometry, material } of meshes) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}

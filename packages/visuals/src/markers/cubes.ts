import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, ShapeGeometry, Vector2, Vector3, type Object3D } from "three";
import type { Point3 } from "@mark1russell7/layout-contract";
import type { Highlight } from "../highlight.ts";
import { cubeForms, type Cube, type CubeForm, type CubeOptions } from "../marks/cubes.ts";
import { LEVELS, SHAPE_OUTLINES, levelShape, shapeRing, type Level, type LevelShape } from "../marks/levels.ts";
import type { Mark } from "../marks/mark.ts";
import type { StageContent, StagePick } from "../stage/stage.ts";
import type { MarkersTheme } from "./content.ts";

/** The colors of the cube form of marks. They are colors of the other form, so one theme is sufficient for the two. */
export type CubesTheme = Pick<MarkersTheme, "sky" | "ground" | "levels" | "halo" | "accent">;

/** The content of a stage that draws nodes and edges as cubes. The value of a pick is the mark, as for `createMarkers`. */
export interface CubesContent extends StageContent<Mark, CubesTheme> {
  /** The cube form of each mark, with the place of its label. */
  readonly forms: readonly CubeForm[];
}

/** The size of a cube for each highlight, as a multiple of its side. `LINE` is the width of the line around it, as a part of its side. */
const GROW: readonly [number, number, number] = [1, 1.15, 1.3];
const LINE: readonly [number, number, number] = [0.06, 0.1, 0.14];

/** The radius of the sign on a side of a node, as a part of the side of the cube. */
const SIGN = 0.24;

/** The distance around an edge where the pointer finds it, in CSS pixels. */
const PICK_MARGIN = 4;

const outlineOf = (shape: LevelShape, radius: number): Vector2[] => shapeRing(shape, radius).map(([x, y]) => new Vector2(x, y));

/** This function makes the sign of a level on the top and on the four upright sides of a cube with the side 1. */
function signGeometry(level: Level): BufferGeometry {
  const shape = levelShape(level);
  const ring = new Shape(outlineOf(shape, SIGN));
  const { hole } = SHAPE_OUTLINES[shape];
  if (hole > 0) ring.holes.push(new Path(outlineOf(shape, SIGN * hole)));
  const flat = new ShapeGeometry(ring);
  // The sign is a little in front of the side, so the side does not hide it.
  flat.translate(0, 0, 0.504);
  const sides = [0, 1, 2, 3].map((turn) => flat.clone().rotateY((turn * Math.PI) / 2));
  sides.push(flat.clone().rotateX(-Math.PI / 2));
  const count = flat.getAttribute("position").count;
  const index = Array.from(flat.getIndex()!.array);
  const made = new BufferGeometry();
  made.setAttribute("position", new BufferAttribute(Float32Array.from(sides.flatMap((side) => Array.from(side.getAttribute("position").array))), 3));
  made.setIndex(sides.flatMap((_side, at) => index.map((corner) => corner + at * count)));
  for (const side of [flat, ...sides]) side.dispose();
  return made;
}

/**
 * This function makes the content of a stage that draws each node as a cube, and each edge as a row of small cubes.
 *
 * - The marks are the marks of `createMarkers`. A pick gives the same mark, and the highlights use the same record.
 * - The color of a cube tells the level. A node also has the sign of its level on its sides, so the color is not the only signal.
 * - Each link is in the picture. `createMarkers` shows a link only for a highlight of one of its ends.
 * - A list with no point has no extent. A field and a meter have no cube form, so give them to a different content of the stage.
 */
export function createCubes(marks: readonly Mark[], options: CubeOptions = {}): CubesContent {
  const forms = cubeForms(marks, options);
  const known = new Set(forms.map(({ mark }) => mark.record));
  const cubes = forms.flatMap((form, at) => form.cubes.map((cube) => ({ form, at, cube })));
  const lit: Highlight[] = forms.map(() => 0);

  const box = new BoxGeometry(1, 1, 1);
  const solid = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  // The line around a cube is a larger cube that shows only its far sides.
  const line = new MeshBasicMaterial({ side: BackSide });
  const flat = new MeshBasicMaterial();
  const body = new InstancedMesh(box, solid, cubes.length);
  const hull = new InstancedMesh(box, line, cubes.length);
  // The pointer needs the near side of the line, and the line shows only its far sides. The stage does not draw this mesh.
  const both = new MeshBasicMaterial({ side: DoubleSide });
  const target = new InstancedMesh(box, both, cubes.length);
  target.instanceMatrix = hull.instanceMatrix;
  const nodes = forms.flatMap((form, at) => (form.mark.type === "point" ? [{ at, cube: form.cubes[0]!, level: form.mark.level }] : []));
  const signs = LEVELS.flatMap((level) => {
    const parts = nodes.filter((node) => node.level === level);
    return parts.length === 0 ? [] : [{ parts, mesh: new InstancedMesh(signGeometry(level), flat, parts.length) }];
  });
  const meshes: readonly InstancedMesh[] = [hull, body, ...signs.map(({ mesh }) => mesh)];
  for (const mesh of meshes) {
    mesh.matrixAutoUpdate = false;
    mesh.visible = mesh.count > 0;
  }

  const [low, high] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
  for (const { cube } of cubes) {
    const { center, side } = cube;
    low.min(new Vector3(center.x - side / 2, center.y - side / 2, center.z - side / 2));
    high.max(new Vector3(center.x + side / 2, center.y + side / 2, center.z + side / 2));
  }
  const some = cubes.length > 0;
  const corners: readonly Point3[] = some ? [0, 1, 2, 3, 4, 5, 6, 7].map((at) => ({ x: at & 1 ? high.x : low.x, y: at & 2 ? high.y : low.y, z: at & 4 ? high.z : low.z })) : [];
  const center: Point3 = some ? { x: (low.x + high.x) / 2, y: (low.y + high.y) / 2, z: (low.z + high.z) / 2 } : { x: 0, y: 0, z: 0 };

  const matrix = new Matrix4();
  const [along, up, side] = [new Vector3(), new Vector3(), new Vector3()];
  /** This function gives the matrix of a cube with a size, as a multiple of its side. */
  const matrixOf = (cube: Cube, grow: number): Matrix4 => {
    along.set(cube.along.x, cube.along.y, cube.along.z);
    up.set(cube.up.x, cube.up.y, cube.up.z);
    side.crossVectors(along, up);
    const length = cube.side * grow;
    return matrix.makeBasis(along.multiplyScalar(length), up.multiplyScalar(length), side.multiplyScalar(length)).setPosition(cube.center.x, cube.center.y, cube.center.z);
  };
  const place = (): void => {
    cubes.forEach(({ at, cube }, index) => {
      body.setMatrixAt(index, matrixOf(cube, GROW[lit[at]!]));
      hull.setMatrixAt(index, matrixOf(cube, GROW[lit[at]!] * (1 + 2 * LINE[lit[at]!])));
    });
    for (const { parts, mesh } of signs) parts.forEach(({ at, cube }, index) => mesh.setMatrixAt(index, matrixOf(cube, GROW[lit[at]!])));
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    target.computeBoundingSphere();
  };
  place();

  /** The length of one CSS pixel at the distance 1 from the camera. */
  let pixel = 0.001;
  const color = new Color();
  const put = (to: Vector3, { x, y, z }: Point3): Vector3 => to.set(x, y, z);
  const [onRay, start, end] = [new Vector3(), new Vector3(), new Vector3()];
  return {
    forms,
    objects: meshes as readonly Object3D[],
    extent: { center, corners },
    has: (record) => known.has(record),
    pick(ray): StagePick<Mark> | undefined {
      let found: CubeForm | undefined;
      let distance = Infinity;
      // The line around a cube is a part of it for the pointer.
      const hit = target.count === 0 ? undefined : ray.intersectObject(target, false)[0];
      if (hit?.instanceId !== undefined) [found, distance] = [cubes[hit.instanceId]!.form, hit.distance];
      // The space between the cubes of an edge belongs to the edge, so a person does not have to find one small cube.
      for (const form of forms) {
        if (form.mark.type === "point") continue;
        for (let at = 0; at < form.cubes.length; at += 1) {
          const [from, to] = [form.cubes[at]!, form.cubes[Math.min(at + 1, form.cubes.length - 1)]!];
          const squared = ray.ray.distanceSqToSegment(put(start, from.center), put(end, to.center), onRay);
          const away = onRay.distanceTo(ray.ray.origin);
          const reach = from.side / 2 + PICK_MARGIN * pixel * away;
          const near = Math.max(away - reach, 0);
          if (squared <= reach * reach && near < distance) [found, distance] = [form, near];
        }
      }
      return found === undefined ? undefined : { record: found.mark.record, value: found.mark, distance };
    },
    paint(theme, highlight): void {
      let grown = false;
      forms.forEach(({ mark }, at) => {
        const next = highlight(mark.record);
        grown ||= next !== lit[at];
        lit[at] = next;
      });
      if (grown) place();
      cubes.forEach(({ form, at }, index) => {
        body.setColorAt(index, color.set(theme.levels[form.mark.level]));
        hull.setColorAt(index, color.set(lit[at] === 0 ? theme.halo : theme.accent));
      });
      for (const mesh of [body, hull]) if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
      flat.color.set(theme.halo);
    },
    step({ height, fieldOfView }): boolean {
      pixel = (2 * Math.tan((fieldOfView * Math.PI) / 360)) / Math.max(height, 1);
      return false;
    },
    dispose(): void {
      for (const mesh of meshes) mesh.dispose();
      for (const { mesh } of signs) mesh.geometry.dispose();
      box.dispose();
      solid.dispose();
      line.dispose();
      both.dispose();
      flat.dispose();
    },
  };
}

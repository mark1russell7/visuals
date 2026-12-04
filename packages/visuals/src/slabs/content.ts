import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3, type Raycaster } from "three";
import type { Highlight } from "../highlight.ts";
import type { StageContent, StagePick } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import { FIELD_OF_VIEW } from "../view.ts";
import { drawnCorners, placedStacks, SLAB_METRICS, type SlabBoard, type SlabBox, type SlabMetrics } from "./board.ts";

/** The colors of a board on a stage: the tones of the slabs, the stacks, the record under the pointer and the selected record. */
export interface SlabTheme extends StageTheme {
  /** The color of the slabs of each tone. The default tone of a box is its depth, and the last tone is for each deeper box. */
  readonly levels: readonly [string, ...string[]];
  readonly stack: string;
  readonly hover: string;
  readonly pick: string;
}

/** The value of a pick: the box and the items of its stack. The field `stack` is true for a pick on the stack, not on the slab. */
export interface SlabPick<B extends SlabBox = SlabBox, I = unknown> {
  readonly box: B;
  readonly items: readonly I[];
  readonly stack: boolean;
}

/** The options of the content of a board. */
export interface SlabContentOptions<B extends SlabBox> {
  /** This function gives the height of the picture in CSS pixels, for the pick radius of a thin stack. */
  readonly height: () => number;
  /** The vertical angle of the picture in degrees, for the pick radius. The default is `FIELD_OF_VIEW`, the angle of the stage. */
  readonly fieldOfView?: number;
  readonly metrics?: SlabMetrics;
  /** This function gives the tone of a box: an index of the levels of the theme. The default is the depth of the box. */
  readonly toneOf?: (box: B) => number;
}

/** The pick radius of a stack on the screen, in CSS pixels: half of a touch target of 44 pixels. */
export const STACK_PICK_RADIUS = 22;

const DEG = Math.PI / 180;

/** A cube of a stack: its box and its center. */
interface Cube {
  readonly box: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** The axis of a stack, for the pick radius. */
interface Column<B extends SlabBox, I> {
  readonly pick: SlabPick<B, I>;
  readonly bottom: Vector3;
  readonly top: Vector3;
}

/**
 * This function makes the content of a stage for a board: two instanced meshes, the slabs and the cubes of the stacks.
 * - Each box is a slab one level above its parent. A plinth in the tone of its box lifts each stack to one base.
 * - The record of a slab, of its plinth and of its stack is the id of the box.
 * - A ray that passes within `STACK_PICK_RADIUS` pixels of the axis of a stack picks the stack, not the slab below it.
 */
export function slabContent<B extends SlabBox, I>(board: SlabBoard<B, I>, options: SlabContentOptions<B>): StageContent<SlabPick<B, I>, SlabTheme> {
  const metrics = options.metrics ?? SLAB_METRICS;
  const byId = new Map(board.boxes.map((box) => [box.id, box]));
  const stacks = placedStacks(board, metrics);
  const geometry = new BoxGeometry(1, 1, 1);
  const matrix = new Matrix4();
  const level = metrics.level;
  const plinths = stacks.filter((s) => s.from < s.base);
  const slabMaterial = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  const slabs = new InstancedMesh(geometry, slabMaterial, board.boxes.length + plinths.length);
  board.boxes.forEach((box, i) => {
    matrix.makeScale(box.w, level, box.h).setPosition(box.x + box.w / 2, box.depth * level + level / 2, box.y + box.h / 2);
    slabs.setMatrixAt(i, matrix);
  });
  plinths.forEach((s, j) => {
    const f = s.footprint;
    matrix.makeScale(f.w, s.base - s.from, f.d).setPosition(f.x + f.w / 2, s.from + (s.base - s.from) / 2, f.z + f.d / 2);
    slabs.setMatrixAt(board.boxes.length + j, matrix);
  });

  const cubes: Cube[] = [];
  const columns: Column<B, I>[] = [];
  for (const s of stacks) {
    const x = s.footprint.x + s.footprint.w / 2;
    const z = s.footprint.z + s.footprint.d / 2;
    s.items.forEach((_, k) => cubes.push({ box: s.box.id, x, y: s.base + k * metrics.step + metrics.step / 2, z }));
    columns.push({ pick: { box: s.box, items: s.items, stack: true }, bottom: new Vector3(x, s.base, z), top: new Vector3(x, s.top, z) });
  }
  const stackMaterial = new MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  const cubeMesh = new InstancedMesh(geometry, stackMaterial, cubes.length);
  cubes.forEach((c, i) => {
    matrix.makeScale(metrics.stack.w, Math.max(0, metrics.step - metrics.gap), metrics.stack.d).setPosition(c.x, c.y, c.z);
    cubeMesh.setMatrixAt(i, matrix);
  });

  const pickOf = (box: B, stack: boolean): SlabPick<B, I> => ({ box, items: board.stacks[box.id] ?? [], stack });
  const last = (theme: SlabTheme): number => theme.levels.length - 1;
  const toneOf = (box: B, theme: SlabTheme): string => {
    const tone = Math.max(0, Math.min(last(theme), Math.round(options.toneOf?.(box) ?? box.depth)));
    return theme.levels[tone] ?? theme.levels[0];
  };
  const near = new Vector3();
  const color = new Color();
  return {
    objects: [slabs, cubeMesh],
    // The corners of each drawn solid. A fit to them leaves no empty space above the board.
    extent: { corners: drawnCorners(board, metrics), center: { x: board.bounds.width / 2, y: 0, z: board.bounds.height / 2 } },
    has: (record) => byId.has(record),
    pick(ray: Raycaster): StagePick<SlabPick<B, I>> | undefined {
      const cube = ray.intersectObject(cubeMesh)[0];
      const hit = cube?.instanceId === undefined ? undefined : cubes[cube.instanceId];
      const hitBox = hit === undefined ? undefined : byId.get(hit.box);
      if (cube !== undefined && hitBox !== undefined) return { record: hitBox.id, value: pickOf(hitBox, true), distance: cube.distance };
      // A thin stack is hard to hit. Each stack whose axis passes within the pick radius of the ray wins over a slab.
      const perPixel = ((options.fieldOfView ?? FIELD_OF_VIEW) * DEG) / Math.max(1, options.height());
      let best: { column: Column<B, I>; angle: number; along: number } | undefined;
      for (const column of columns) {
        const squared = ray.ray.distanceSqToSegment(column.bottom, column.top, undefined, near);
        const along = near.distanceTo(ray.ray.origin);
        if (along <= 0) continue;
        const angle = Math.sqrt(squared) / along;
        if (angle <= STACK_PICK_RADIUS * perPixel && (best === undefined || angle < best.angle)) best = { column, angle, along };
      }
      if (best !== undefined) return { record: best.column.pick.box.id, value: best.column.pick, distance: best.along };
      const slab = ray.intersectObject(slabs)[0];
      if (slab?.instanceId === undefined) return undefined;
      const box = slab.instanceId < board.boxes.length ? board.boxes[slab.instanceId] : plinths[slab.instanceId - board.boxes.length]?.box;
      return box === undefined ? undefined : { record: box.id, value: pickOf(box, false), distance: slab.distance };
    },
    paint(theme: SlabTheme, highlight: (record: string) => Highlight) {
      const tone = (record: string, rest: string): Color => {
        const level = highlight(record);
        return color.set(level === 2 ? theme.pick : level === 1 ? theme.hover : rest);
      };
      board.boxes.forEach((box, i) => slabs.setColorAt(i, tone(box.id, toneOf(box, theme))));
      plinths.forEach((s, j) => slabs.setColorAt(board.boxes.length + j, tone(s.box.id, toneOf(s.box, theme))));
      cubes.forEach((c, i) => cubeMesh.setColorAt(i, tone(c.box, theme.stack)));
      if (slabs.instanceColor !== null) slabs.instanceColor.needsUpdate = true;
      if (cubeMesh.instanceColor !== null) cubeMesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      slabMaterial.dispose();
      stackMaterial.dispose();
      slabs.dispose();
      cubeMesh.dispose();
    },
  };
}

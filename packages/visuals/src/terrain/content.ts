import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshStandardMaterial, type Raycaster } from "three";
import type { Highlight } from "../highlight.ts";
import type { StageContent, StagePick } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import { blockColor, type TerrainColors } from "./still.ts";
import { terrainCorners, TERRAIN_SIZE, type Terrain, type TerrainRidge } from "./terrain.ts";

/** The colors of a terrain on a stage: the colors of its still, the ridge under the pointer and the selected ridge. */
export interface TerrainTheme extends StageTheme, TerrainColors {
  readonly hover: string;
  readonly pick: string;
}

/** The value of a pick: the ridge, and the index of the column below the pointer. */
export interface TerrainPick {
  readonly ridge: TerrainRidge;
  readonly column: number;
}

/** The options of the content of a terrain. */
export interface TerrainContentOptions {
  /** This function gives the record of a ridge. The default is the id of the ridge as a text. */
  readonly recordOf?: ((ridge: TerrainRidge) => string) | undefined;
}

/** The smallest height of a block on the stage. A block with the value 0 is thus a thin plate, and not a gap. */
const THIN = 0.6;

/**
 * This function makes the content of a stage for a terrain: one mesh of blocks and one mesh of plates and rails.
 *
 * - Each block has the height of its value. A pair with no value shows the plate of its ridge.
 * - A rail crosses the front of a ridge at the height of its limit, so a value over the limit goes above the rail.
 * - A pick gives the ridge and the column. The highlight colors the plate and the rail, so the blocks keep the colors of their values.
 */
export function terrainContent(terrain: Terrain, options: TerrainContentOptions = {}): StageContent<TerrainPick, TerrainTheme> {
  const { plate, rail } = TERRAIN_SIZE;
  const { ridges, blocks, width, columns } = terrain;
  const records = ridges.map((ridge) => options.recordOf?.(ridge) ?? String(ridge.id));
  const known = new Set(records);
  const limits = ridges.flatMap((ridge, at) => (ridge.rail === undefined ? [] : [{ at, y: ridge.rail }]));
  const geometry = new BoxGeometry(1, 1, 1);
  const material = new MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const matrix = new Matrix4();
  const put = (mesh: InstancedMesh, at: number, x: number, z: number, w: number, d: number, y0: number, y1: number): void => {
    mesh.setMatrixAt(at, matrix.makeScale(w, y1 - y0, d).setPosition(x + w / 2, (y0 + y1) / 2, z + d / 2));
  };
  const values = new InstancedMesh(geometry, material, blocks.length);
  blocks.forEach(({ ridge, x, w, h }, at) => put(values, at, x, ridges[ridge]!.z, w, ridges[ridge]!.d, 0, Math.max(h, THIN)));
  const frames = new InstancedMesh(geometry, material, ridges.length + limits.length);
  ridges.forEach(({ z, d }, at) => put(frames, at, 0, z, width, d, -plate, 0));
  limits.forEach(({ at: ridge, y }, at) => put(frames, ridges.length + at, 0, ridges[ridge]!.z + ridges[ridge]!.d, width, rail, y - rail / 2, y + rail / 2));

  const pickOf = (at: number, x: number, distance: number): StagePick<TerrainPick> => ({
    record: records[at]!,
    value: { ridge: ridges[at]!, column: Math.min(Math.max(columns.length - 1, 0), Math.max(0, Math.floor((x / width) * columns.length))) },
    distance,
  });
  const color = new Color();
  return {
    objects: [values, frames],
    extent: { corners: terrainCorners(terrain), center: { x: width / 2, y: 0, z: terrain.depth / 2 } },
    has: (record) => known.has(record),
    pick(ray: Raycaster) {
      const value = ray.intersectObject(values)[0];
      const frame = ray.intersectObject(frames)[0];
      if (value?.instanceId !== undefined && !(frame !== undefined && frame.distance < value.distance)) return pickOf(blocks[value.instanceId]!.ridge, value.point.x, value.distance);
      if (frame?.instanceId === undefined) return undefined;
      return pickOf(frame.instanceId < ridges.length ? frame.instanceId : limits[frame.instanceId - ridges.length]!.at, frame.point.x, frame.distance);
    },
    paint(theme: TerrainTheme, highlight: (record: string) => Highlight) {
      const tone = (ridge: number, rest: string): Color => {
        const level = highlight(records[ridge]!);
        return color.set(level === 2 ? theme.pick : level === 1 ? theme.hover : rest);
      };
      blocks.forEach((block, at) => values.setColorAt(at, color.set(blockColor(block, theme))));
      ridges.forEach((_, at) => frames.setColorAt(at, tone(at, theme.plate)));
      limits.forEach(({ at: ridge }, at) => frames.setColorAt(ridges.length + at, tone(ridge, theme.limit)));
      if (values.instanceColor !== null) values.instanceColor.needsUpdate = true;
      if (frames.instanceColor !== null) frames.instanceColor.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      values.dispose();
      frames.dispose();
    },
  };
}

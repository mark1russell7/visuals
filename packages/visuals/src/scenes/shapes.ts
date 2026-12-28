/**
 * The data shapes of the scenes, as plain data. A shape names the parts of the data, and the fields of each row.
 * The types fit the shapes of `@mark1russell7/splay/shapes`, so a host adds `SCENE_SHAPES` to its registry of shapes.
 * The check of splay reads the common rules of a field. `checkScene` also reads the rules `max`, `whole` and `oneOf`.
 *
 * This module loads the shape of each scene. A scene imports only its own shape, from its module in `shapes/`.
 */
import { readScene, type SceneFault } from "./rows.ts";
import { CAPACITY_SHAPE } from "./shapes/capacity.ts";
import type { SceneShape } from "./shapes/fields.ts";
import { FLOOR_SHAPE } from "./shapes/floor.ts";
import { GLOBE_SHAPE } from "./shapes/globe.ts";
import { LENS_SHAPE } from "./shapes/lens.ts";
import { MARKS_SHAPE } from "./shapes/marks.ts";
import { MOMENTS_SHAPE } from "./shapes/moments.ts";
import { ORBITS_SHAPE } from "./shapes/orbits.ts";
import { PICTURE_SHAPE } from "./shapes/picture.ts";
import { SLABS_SHAPE } from "./shapes/slabs.ts";
import { TERRAIN_SHAPE } from "./shapes/terrain.ts";
import { TOWERS_SHAPE } from "./shapes/towers.ts";

/**
 * The shapes of the scenes. A host adds them to the shapes of splay, for example `[...SHAPES, ...SCENE_SHAPES]`,
 * and gives the list to `validate`, `checkCatalog` and `rank` of `@mark1russell7/splay/catalog`.
 */
export const SCENE_SHAPES: readonly SceneShape[] = [MARKS_SHAPE, GLOBE_SHAPE, ORBITS_SHAPE, FLOOR_SHAPE, SLABS_SHAPE, CAPACITY_SHAPE, LENS_SHAPE, PICTURE_SHAPE, MOMENTS_SHAPE, TERRAIN_SHAPE, TOWERS_SHAPE];

/**
 * This function gives the faults of the rows of a scene. A good list of rows gives an empty list.
 * `shape` is the id of a shape of `SCENE_SHAPES`. The function throws a `RangeError` for a different id.
 */
export function checkScene(shape: string, rows: unknown): readonly SceneFault[] {
  const found = SCENE_SHAPES.find((one) => one.id === shape);
  if (found === undefined) throw new RangeError(`No scene has the shape ${shape}. The shapes are ${SCENE_SHAPES.map((one) => one.id).join(", ")}.`);
  return readScene(found, rows).faults;
}

// The entry `./scenes/terrain`: the mount of a terrain. It imports three.js, and its record is in `./catalog`.
import { createLabels, type StageLabel } from "../labels/layer.ts";
import { levelRank } from "../marks/levels.ts";
import { slabViews } from "../slabs/board.ts";
import { stackContents } from "../stage/stack.ts";
import { terrainContent, type TerrainPick, type TerrainTheme } from "../terrain/content.ts";
import type { Terrain, TerrainRidge } from "../terrain/terrain.ts";
import { MOST_LABELS, openStage } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { TERRAIN_SHAPE } from "./shapes/terrain.ts";
import { mountScene, recordName, type SceneMount, type SceneMountInput } from "./shell.ts";
import { terrainColors, terrainModel, terrainStill, type TerrainSceneProps } from "./terrain-model.ts";

export type { TerrainSceneProps } from "./terrain-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The largest count of the names of the columns at the front of the terrain. */
const MOST_COLUMNS = 8;

/** The two views of a terrain. */
const VIEWS = slabViews(false);

const rowRecord = ({ id }: TerrainRidge): string => recordName("rows", id);

/** This function gives the names of a terrain: each ridge at its left end, and a part of the columns at the front. */
function namesOf(terrain: Terrain): readonly StageLabel[] {
  const { ridges, columns, width, depth } = terrain;
  const rows = mostWanted(ridges, ({ level }) => levelRank(level), MOST_LABELS).map((ridge): StageLabel => ({ record: rowRecord(ridge), text: ridge.label, rank: 1 + levelRank(ridge.level), at: { x: 0, y: 0, z: ridge.z + ridge.d / 2 }, sides: ["left", "above", "below"] }));
  const every = Math.ceil(columns.length / MOST_COLUMNS);
  const steps = columns.flatMap((text, at): StageLabel[] => (at % every === 0 ? [{ record: `columns:${String(at)}`, text, at: { x: ((at + 0.5) * width) / columns.length, y: 0, z: depth }, sides: ["below"] }] : []));
  return [...rows, ...steps];
}

/**
 * This function puts a terrain in an element for a host of components. The shape `scene-terrain` has rows, columns and a value for each pair.
 * `TERRAIN_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen row.
 * The key `t` shows the terrain from above, as a heat map. A browser with no WebGL 2 shows the still of the same terrain.
 */
export function mountTerrain(element: HTMLElement, input: SceneMountInput<TerrainSceneProps>): SceneMount<TerrainSceneProps> {
  return mountScene<Terrain, TerrainSceneProps>(
    {
      kind: "scene.terrain",
      label: "Ridges of values",
      shapes: [TERRAIN_SHAPE],
      model: terrainModel,
      open: (box, look, pick) =>
        openStage<Terrain, TerrainSceneProps, TerrainPick, TerrainTheme>(box, look, pick, {
          kind: "scene.terrain",
          input,
          content({ model, props }, at) {
            const ridges = terrainContent(model, { recordOf: rowRecord });
            return props.names === false ? ridges : stackContents<TerrainPick, TerrainTheme>([ridges, createLabels(at, { labels: namesOf(model), edge: 4 })]);
          },
          theme: (palette) => ({ ...palette.lights, ...terrainColors(palette), hover: palette.hovered, pick: palette.selected }),
          views: { tilt: () => VIEWS.tilt, flat: () => VIEWS.flat },
          home: ({ props }) => (props.view === "flat" ? "flat" : "tilt"),
          keys: { t: "flat", s: "tilt" },
          record: ({ ridge }) => rowRecord(ridge),
        }),
      still: terrainStill,
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

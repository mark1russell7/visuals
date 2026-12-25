/** The model of the terrain: the ridges from the rows, the columns and the cells. It needs no browser and no three.js. */
import { drawTerrain, type TerrainColors } from "../terrain/still.ts";
import { repeatedCells, ridgeText, terrainOf, type Terrain, type TerrainColumn } from "../terrain/terrain.ts";
import { SCENE_PALETTES, type ScenePalette } from "./palette.ts";
import { itemOf, keyIn, numberIn, textIn } from "./row-values.ts";
import type { SceneRead, SceneRow } from "./rows.ts";
import { rowFault } from "./marks-model.ts";
import type { SceneLook, SceneModel, SceneProps } from "./shell.ts";

/** The props of the terrain. */
export interface TerrainSceneProps extends SceneProps {
  /** The first view: from the side (`tilt`), or from above (`flat`). The default is `tilt`. */
  readonly view?: "tilt" | "flat" | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
  /** The unit of the values and of the limits. */
  readonly unit?: string | undefined;
}

/** This function makes the terrain from its rows. The second cell of one pair is a fault, and the terrain does not have it. */
export function terrainModel(parts: SceneRead["parts"], props: TerrainSceneProps): SceneModel<Terrain> {
  const { rows = [], columns = [], cells = [] } = parts;
  const named = (row: SceneRow): TerrainColumn => ({ id: keyIn(row), label: textIn(row, "label") });
  const pairs = cells.map((cell) => ({ row: keyIn(cell, "row"), column: keyIn(cell, "column"), value: numberIn(cell, "value") }));
  const repeated = repeatedCells(pairs);
  const terrain = terrainOf({
    rows: rows.map((row) => ({ ...named(row), limit: row.values["limit"] === undefined ? undefined : numberIn(row, "limit") })),
    columns: columns.map(named),
    cells: pairs.filter((_, at) => !repeated.has(at)),
    unit: props.unit,
  });
  return {
    model: terrain,
    items: rows.map((row, at) => itemOf("rows", row, ridgeText(terrain.ridges[at]!, terrain.unit))),
    marks: rows.length,
    faults: [...repeated].map((at) => rowFault("cells", cells[at]!, "an earlier cell has this row and this column")),
  };
}

/** This function gives the colors of a terrain from the colors of the scenes. */
export const terrainColors = (palette: ScenePalette): TerrainColors => ({ steps: palette.field as TerrainColors["steps"], near: palette.levels.near, over: palette.levels.over, plate: palette.ground, limit: palette.ink });

/** This function draws the still of the terrain. */
export const terrainStill = (look: SceneLook<Terrain, TerrainSceneProps>): readonly string[] => [drawTerrain(look.model, terrainColors(SCENE_PALETTES[look.scheme]), look.props.view).svg];

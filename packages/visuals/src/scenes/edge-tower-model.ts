/** The model of the towers of a graph: its runs with their places. It needs no browser and no three.js. */
import { towerSceneOf } from "../edge-tower/layout.ts";
import { edgeText, type RunEdge, type TowerScene } from "../edge-tower/runs.ts";
import { drawTowers, type TowerColors } from "../edge-tower/still.ts";
import { SCENE_PALETTES, type ScenePalette } from "./palette.ts";
import { keyIn, textIn } from "./row-values.ts";
import type { SceneFault, SceneRead, SceneRow } from "./rows.ts";
import { recordName, type SceneLook, type SceneModel, type SceneProps } from "./shell.ts";

/** The props of the towers of a graph. */
export interface EdgeTowerSceneProps extends SceneProps {
  /** The ids of the runs that are open. The event `split` has the id of a run. With no value, each tower is closed. */
  readonly open?: readonly string[] | undefined;
  /** This value is false for a picture with no names of the blocks. The default is true. */
  readonly names?: boolean | undefined;
}

/** This function gives the record of an edge in the picture. */
export const towerRecord = ({ id }: Pick<RunEdge, "id">): string => recordName("edges", id);

const maybe = (row: SceneRow, name: string): string | undefined => (row.values[name] === undefined ? undefined : textIn(row, name));

/** This function makes the towers from the rows. An edge with a bad color or with its two ends in one group is a fault, and the picture leaves it out. */
export function edgeTowerModel(parts: SceneRead["parts"]): SceneModel<TowerScene> {
  const { nodes = [], edges = [] } = parts;
  const { scene, faults } = towerSceneOf({
    nodes: nodes.map((row) => ({ id: keyIn(row), label: maybe(row, "label"), group: maybe(row, "group") })),
    edges: edges.map((row) => ({ id: keyIn(row), source: keyIn(row, "source"), target: keyIn(row, "target"), label: maybe(row, "label"), color: maybe(row, "color") })),
  });
  if (scene === undefined) throw new RangeError(faults.at(-1)?.message ?? "The graph has no layout.");
  return {
    model: scene,
    items: scene.runs.flatMap((run) => run.edges.map((edge) => ({ record: towerRecord(edge), id: edge.id, text: edgeText(edge) }))),
    marks: scene.places.length + scene.runs.reduce((sum, run) => sum + run.edges.length, 0),
    faults: faults.map(({ part, message }): SceneFault => {
      // The model reads only the good rows, so the index of a fault goes back to the row of the data.
      const match = /^(nodes|edges)\[(\d+)\](?:\.(\w+))?$/.exec(part);
      if (match === null) return { pointer: `/${part}`, part, message };
      const [, name = "", at = "0", field] = match;
      const index = String((name === "nodes" ? nodes : edges)[Number(at)]?.index ?? at);
      return { pointer: `/${name}/${index}${field === undefined ? "" : `/${field}`}`, part: `${name}[${index}]${field === undefined ? "" : `.${field}`}`, message };
    }),
  };
}

/** This function gives the colors of the towers from the colors of the scenes. */
export const towerColors = (palette: ScenePalette): TowerColors => ({ glass: palette.levels.ok, frame: palette.capacity.free, place: palette.ground, run: palette.levels.unknown, text: palette.ink });

/** This function draws the still of the towers. */
export const edgeTowerStill = (look: SceneLook<TowerScene, EdgeTowerSceneProps>): readonly string[] => [drawTowers(look.model, towerColors(SCENE_PALETTES[look.scheme]), new Set(look.props.open)).svg];

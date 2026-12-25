/** The model of the work graph: the blocks from the nodes and the edges of the shape `graph`. It needs no browser and no three.js. */
import { GRAPH_NODE_LIMIT, type GraphKey } from "../charts/graph-model.ts";
import { blockText, type WorkGraph } from "../work-graph/blocks.ts";
import { workGraphOf } from "../work-graph/layout.ts";
import { drawWorkGraph, type WorkGraphColors } from "../work-graph/still.ts";
import { SCENE_PALETTES, type ScenePalette } from "./palette.ts";
import { itemOf, keyIn, textIn } from "./row-values.ts";
import type { SceneRead } from "./rows.ts";
import type { SceneLook, SceneModel, SceneProps } from "./shell.ts";

/** The props of the work graph. */
export interface WorkGraphSceneProps extends SceneProps {
  /** The first view: from the side (`tilt`), or from above (`flat`). The default is `tilt`. */
  readonly view?: "tilt" | "flat" | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

/** This function makes the work graph from its rows. More nodes than `GRAPH_NODE_LIMIT` give a `RangeError`, and the scene then shows the table. */
export function workGraphModel(parts: SceneRead["parts"]): SceneModel<WorkGraph> {
  const { nodes = [], edges = [] } = parts;
  if (nodes.length === 0) return { model: { width: 0, depth: 0, blocks: [], routes: [] }, items: [], marks: 0 };
  const { graph, faults } = workGraphOf({
    nodes: nodes.map((row) => ({ id: keyIn(row), label: row.values["label"] === undefined ? undefined : textIn(row, "label") })),
    edges: edges.map((row) => ({ source: keyIn(row, "source") as GraphKey, target: keyIn(row, "target") as GraphKey })),
  });
  if (graph === undefined) throw new RangeError(faults[0]?.message ?? `A work graph has ${String(GRAPH_NODE_LIMIT)} tasks or fewer.`);
  return { model: graph, items: nodes.map((row, at) => itemOf("nodes", row, blockText(graph.blocks[at]!))), marks: graph.blocks.length + graph.routes.length };
}

/** This function gives the colors of a work graph from the colors of the scenes. */
export const workGraphColors = (palette: ScenePalette): WorkGraphColors => ({ block: palette.ground, route: palette.levels.unknown, text: palette.ink });

/** This function draws the still of the work graph. */
export const workGraphStill = (look: SceneLook<WorkGraph, WorkGraphSceneProps>): readonly string[] => [drawWorkGraph(look.model, workGraphColors(SCENE_PALETTES[look.scheme]), look.props.view).svg];

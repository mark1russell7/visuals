// The entry `./scenes/work-graph`: the mount of a work graph. It imports three.js, and its record is in `./catalog`.
import { createLabels, type StageLabel } from "../labels/layer.ts";
import { slabViews } from "../slabs/board.ts";
import { stackContents } from "../stage/stack.ts";
import type { WorkBlock, WorkGraph } from "../work-graph/blocks.ts";
import { workGraphContent, type WorkGraphTheme } from "../work-graph/content.ts";
import { MOST_LABELS, openStage } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { GRAPH_SHAPE } from "./shapes/picture.ts";
import { mountScene, recordName, type SceneMount, type SceneMountInput } from "./shell.ts";
import { workGraphColors, workGraphModel, workGraphStill, type WorkGraphSceneProps } from "./work-graph-model.ts";

export type { WorkGraphSceneProps } from "./work-graph-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The two views of a work graph. */
const VIEWS = slabViews(false);

const taskRecord = ({ id }: WorkBlock): string => recordName("nodes", id);

/** This function gives the names of the blocks. A task that more tasks wait for gets its place first. */
const namesOf = ({ blocks }: WorkGraph): readonly StageLabel[] =>
  mostWanted(blocks, ({ waiting }) => waiting.length, MOST_LABELS).map((block): StageLabel => ({ record: taskRecord(block), text: block.label, rank: block.waiting.length, at: { x: block.x + block.w / 2, y: block.h, z: block.z + block.d / 2 } }));

/**
 * This function puts a work graph in an element for a host of components. The data has the shape `graph` of splay: the target of an edge waits for its source.
 * `WORK_GRAPH_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen task.
 * A chosen task shows each task that waits for it. The key `t` shows the graph from above. A browser with no WebGL 2 shows the still of the same graph.
 */
export function mountWorkGraph(element: HTMLElement, input: SceneMountInput<WorkGraphSceneProps>): SceneMount<WorkGraphSceneProps> {
  return mountScene<WorkGraph, WorkGraphSceneProps>(
    {
      kind: "scene.work-graph",
      label: "A graph of tasks",
      shapes: [GRAPH_SHAPE],
      model: workGraphModel,
      open: (box, look, pick) =>
        openStage<WorkGraph, WorkGraphSceneProps, WorkBlock, WorkGraphTheme>(box, look, pick, {
          kind: "scene.work-graph",
          input,
          content({ model, props }, at) {
            const blocks = workGraphContent(model, { recordOf: taskRecord });
            return props.names === false ? blocks : stackContents<WorkBlock, WorkGraphTheme>([blocks, createLabels(at, { labels: namesOf(model), edge: 4 })]);
          },
          theme: (palette) => ({ ...palette.lights, ...workGraphColors(palette), waiting: palette.levels.near, hover: palette.hovered, pick: palette.selected }),
          views: { tilt: () => VIEWS.tilt, flat: () => VIEWS.flat },
          home: ({ props }) => (props.view === "flat" ? "flat" : "tilt"),
          keys: { t: "flat", s: "tilt" },
          record: taskRecord,
        }),
      still: workGraphStill,
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

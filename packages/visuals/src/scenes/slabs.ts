// The entry `./scenes/slabs`: the mount of a board of slabs. It imports three.js, and its record is in `./catalog`.
import { createLabels } from "../labels/layer.ts";
import { stackBase } from "../slabs/board.ts";
import { slabContent, type SlabPick, type SlabTheme } from "../slabs/content.ts";
import { stackContents } from "../stage/stack.ts";
import { MOST_LABELS, openStage } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { SLABS_SHAPE } from "./shapes/slabs.ts";
import { mountScene, type SceneMount, type SceneMountInput } from "./shell.ts";
import { slabsModel, slabsStill, type SceneBox, type SlabsModel, type SlabsSceneProps } from "./slabs-model.ts";

export type { SlabsSceneProps } from "./slabs-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/**
 * This function puts a board of slabs in an element for a host of components. The shape `scene-slabs` has nested boxes, with a stack of items on each box.
 * `SLABS_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen box.
 * A browser with no WebGL 2 shows the still of the same board.
 */
export function mountSlabs(element: HTMLElement, input: SceneMountInput<SlabsSceneProps>): SceneMount<SlabsSceneProps> {
  return mountScene<SlabsModel, SlabsSceneProps>(
    {
      kind: "scene.slabs",
      label: "Boxes with stacks",
      shapes: [SLABS_SHAPE],
      model: (parts) => slabsModel(parts),
      open: (box, look, pick) =>
        openStage<SlabsModel, SlabsSceneProps, SlabPick<SceneBox, string>, SlabTheme>(box, look, pick, {
          kind: "scene.slabs",
          input,
          content({ model, props }, at) {
            const { board, metrics } = model;
            const slabs = slabContent<SceneBox, string>(board, { height: () => at.clientHeight, metrics });
            if (props.names === false) return slabs;
            const base = stackBase(board, metrics);
            const items = (one: SceneBox): number => board.stacks[one.id]?.length ?? 0;
            // The name of a box with a stack is above the stack. The name of each other box is at its front edge.
            const labels = mostWanted(board.boxes, items, MOST_LABELS).map((one) => ({
              record: one.id,
              text: one.label,
              rank: items(one) * 100 + one.depth,
              at: items(one) > 0 ? { x: one.x + one.w - metrics.stack.dx - metrics.stack.w / 2, y: base + items(one) * metrics.step, z: one.y + metrics.stack.dz + metrics.stack.d / 2 } : { x: one.x + one.w / 2, y: (one.depth + 1) * metrics.level, z: one.y + one.h * 0.85 },
            }));
            return stackContents<SlabPick<SceneBox, string>, SlabTheme>([slabs, createLabels(at, { labels, edge: 4 })]);
          },
          theme: (palette) => ({ ...palette.lights, levels: palette.slabs.levels, stack: palette.slabs.stack, hover: palette.hovered, pick: palette.selected }),
          views: { tilt: ({ model }) => model.tilt, flat: ({ model }) => model.flat },
          home: ({ props }) => (props.view === "flat" ? "flat" : "tilt"),
          keys: { t: "flat", s: "tilt" },
          record: ({ box: { id } }) => id,
        }),
      still: slabsStill,
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

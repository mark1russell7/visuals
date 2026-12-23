// The entry `./scenes/lens`: the mount of a stack of lenses in space. It imports three.js, and its record is in `./catalog`.
import { lensAxis } from "../lens/axis.ts";
import { createLensStack, type LensStackPick, type LensStackTheme } from "../lens/content.ts";
import { lensLabels } from "../lens/stack.ts";
import { createLabels } from "../labels/layer.ts";
import { fitView } from "../extent.ts";
import { stackContents } from "../stage/stack.ts";
import { lensSceneModel, lensTime, type LensSceneModel } from "./lens-model.ts";
import { groundContent, openStage } from "./live.ts";
import { LENS_SHAPE } from "./shapes/lens.ts";
import { mountScene, type SceneMount, type SceneMountInput, type SceneProps } from "./shell.ts";
import { markersTheme } from "./stage.ts";

export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The props of the stack of lenses. */
export interface LensSceneProps extends SceneProps {
  /** The time of the picture, in seconds from the start of the story. The default is 0. */
  readonly time?: number | undefined;
  /** The first view: from the side (`tilt`), or from the front (`front`). The default is `tilt`. */
  readonly view?: "tilt" | "front" | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

type Theme = LensStackTheme & { readonly line: string };

/**
 * This function puts a stack of lenses in an element for a host of components. The shape `scene-lens` has the levels, the hosts and the lanes.
 * The prop `time` moves the picture, and the camera stays. The event `time` of `mountLensLanes` of the entry `./scenes/lens-lanes` gives it.
 *
 * `LENS_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen row.
 * A browser with no WebGL 2 shows the table of the data.
 */
export function mountLens(element: HTMLElement, input: SceneMountInput<LensSceneProps>): SceneMount<LensSceneProps> {
  return mountScene<LensSceneModel, LensSceneProps>(
    {
      kind: "scene.lens",
      label: "The levels of a system and a fault",
      shapes: [LENS_SHAPE],
      model: (parts, props) => lensSceneModel(parts, lensTime(props.time)),
      open: (box, look, pick) =>
        openStage<LensSceneModel, LensSceneProps, LensStackPick, Theme>(box, look, pick, {
          kind: "scene.lens",
          input,
          content({ model: { stack, lanes, fault }, props }, at) {
            const content = createLensStack(stack, lanes, { fault, place: lensAxis(lanes, { fault }).place });
            content.setTime(lensTime(props.time));
            const names = props.names === false ? [] : [createLabels(at, { labels: lensLabels(stack), edge: 4 })];
            return stackContents<LensStackPick, Theme>([content, groundContent(content.extent, (theme) => theme.line), ...names]);
          },
          theme: (palette) => ({ ...markersTheme(palette), ...palette.capacity }),
          views: { tilt: () => fitView({ polar: 1.2, azimuth: 0.3 }, 1.15), front: () => fitView({ polar: 1.5, azimuth: 0 }, 1.15) },
          home: ({ props }) => (props.view === "front" ? "front" : "tilt"),
          keys: { f: "front", s: "tilt" },
          // The sign of the fault has the name of its wire and a mark of exclamation. A person who chooses it gets the wire.
          record: (mark) => (mark.type === "point" && mark.kind === "fault" ? mark.record.slice(0, -1) : mark.record),
        }),
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

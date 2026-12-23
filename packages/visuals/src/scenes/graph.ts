// The entry `./scenes/graph`: the mount of the picture of a graph. It imports no three.js and needs no WebGL. Its record is in `./catalog`.
import { createPictureContent } from "../graph/content.ts";
import { plainLooks, type PictureTheme } from "../graph/looks.ts";
import type { PictureRecord } from "../graph/records.ts";
import { createPictureStage } from "../graph/stage.ts";
import { SCENE_PALETTES } from "./palette.ts";
import { pictureModel, type GraphModel, type GraphSceneProps } from "./picture-model.ts";
import { GRAPH_SHAPE, PICTURE_SHAPE } from "./shapes/picture.ts";
import { mountScene, type SceneLook, type SceneMount, type SceneMountInput } from "./shell.ts";

export type { GraphSceneProps } from "./picture-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/**
 * This function puts the picture of a graph in an element for a host of components. The data has the shape `scene-picture` with places, or the shape `graph` of splay.
 * A person moves the picture with a drag, and changes the zoom with the wheel, with two fingers or with the keys.
 * `GRAPH_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen box or route.
 */
export function mountGraph(element: HTMLElement, input: SceneMountInput<GraphSceneProps>): SceneMount<GraphSceneProps> {
  return mountScene<GraphModel, GraphSceneProps>(
    {
      kind: "scene.graph",
      label: "A graph",
      shapes: [PICTURE_SHAPE, GRAPH_SHAPE],
      model: pictureModel,
      open(box, look, pick) {
        const contentOf = ({ model }: SceneLook<GraphModel, GraphSceneProps>) => createPictureContent<PictureTheme>(model.picture, { looks: plainLooks({ end: { shape: "arrow", size: 9 } }) });
        let shown = look();
        const stage = createPictureStage<PictureRecord, PictureTheme>(box, {
          content: contentOf(shown),
          theme: SCENE_PALETTES[shown.scheme].picture,
          label: shown.label,
          onSelect: (record) => pick(record === undefined ? undefined : record.type === "box" ? record.box.id : record.route.id),
        });
        if (stage === undefined) return undefined;
        return {
          show(next) {
            if (next.scheme !== shown.scheme) stage.setTheme(SCENE_PALETTES[next.scheme].picture);
            if (next.label !== shown.label) stage.canvas.setAttribute("aria-label", next.label);
            if (next.model !== shown.model) stage.setContent(contentOf(next));
            shown = next;
          },
          select: (record) => stage.select(record),
          dispose: () => stage.dispose(),
        };
      },
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

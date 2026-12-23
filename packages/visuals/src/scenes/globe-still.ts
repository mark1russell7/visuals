// The entry `./scenes/globe-still`: the mount of the still of a globe. It imports no three.js and needs no WebGL. Its record is in `./catalog`.
import { globeModel, globeStill, type GlobeModel, type GlobeSceneProps } from "./globe-model.ts";
import { GLOBE_SHAPE, PLACES_SHAPE } from "./shapes/globe.ts";
import { mountScene, type SceneMount, type SceneMountInput } from "./shell.ts";

export type { GlobeSceneProps } from "./globe-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/**
 * This function puts the still of a globe in an element for a host of components. It is a picture with no motion and no 3D code, for a small page.
 * It accepts the same data as `mountGlobe`. `GLOBE_STILL_SCENE_RECORD` of `./catalog` names this function as the live component.
 */
export function mountGlobeStill(element: HTMLElement, input: SceneMountInput<GlobeSceneProps>): SceneMount<GlobeSceneProps> {
  return mountScene<GlobeModel, GlobeSceneProps>(
    { kind: "scene.globe-still", label: "Places and areas on a globe", shapes: [GLOBE_SHAPE, PLACES_SHAPE], model: globeModel, still: globeStill },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

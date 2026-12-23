// The entry `./scenes/globe`: the mount of a globe with points and areas. It imports three.js, and its record is in `./catalog`.
import { createGlobe, pointRadius } from "../globe/content.ts";
import { globePoint, globeView, inSight } from "../globe/space.ts";
import type { GlobeTheme } from "../globe/types.ts";
import { createLabels } from "../labels/layer.ts";
import { stackContents } from "../stage/stack.ts";
import { globeModel, globeStill, type GlobeModel, type GlobeSceneProps } from "./globe-model.ts";
import { MOST_LABELS, openStage } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { GLOBE_SHAPE, PLACES_SHAPE } from "./shapes/globe.ts";
import { mountScene, type SceneMount, type SceneMountInput } from "./shell.ts";

export type { GlobeSceneProps } from "./globe-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The cap of the Earth that shows a record that a person chose with the slider, in degrees. */
const CLOSE = 40;

/**
 * This function puts a globe in an element for a host of components. It shows the points and the areas of the shape `scene-globe`, or the shape `places` of splay.
 * `GLOBE_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen point or area.
 * A place of the shape `places` has its index as its id. A browser with no WebGL 2 shows the still of the same globe.
 */
export function mountGlobe(element: HTMLElement, input: SceneMountInput<GlobeSceneProps>): SceneMount<GlobeSceneProps> {
  return mountScene<GlobeModel, GlobeSceneProps>(
    {
      kind: "scene.globe",
      label: "Places and areas on a globe",
      shapes: [GLOBE_SHAPE, PLACES_SHAPE],
      model: globeModel,
      open: (box, look, pick) =>
        openStage<GlobeModel, GlobeSceneProps, string, GlobeTheme>(box, look, pick, {
          kind: "scene.globe",
          input,
          content({ model, props }, at) {
            const { points } = model;
            const globe = createGlobe<string>({ areas: model.areas.map((area) => ({ ...area, value: area.record })), points: points.map(({ record, place, kind, size }) => ({ record, place, kind, size, value: record })) });
            if (props.names === false) return globe;
            const labels = mostWanted(points, (point) => point.rank, MOST_LABELS).map((point) => ({ record: point.record, at: globePoint(point.place), text: point.label, rank: point.rank, clear: pointRadius(point.size) }));
            return stackContents<string, GlobeTheme>([globe, createLabels(at, { labels, edge: 4, visible: (from, eye) => inSight(from, eye, 1) })]);
          },
          theme: (palette) => ({ ...palette.lights, ...palette.globe, hovered: palette.hovered, selected: palette.selected }),
          views: { all: ({ model }) => model.home },
          home: () => "all",
          record: (record) => record,
          reveal(record, { model }) {
            const point = model.points.find((one) => one.record === record);
            return point === undefined ? undefined : globeView(point.place, CLOSE);
          },
        }),
      still: globeStill,
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

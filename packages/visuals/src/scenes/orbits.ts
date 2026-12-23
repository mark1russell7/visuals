// The entry `./scenes/orbits`: the mount of a globe with counts in orbit. It imports three.js, and its record is in `./catalog`.
import { createGlobe } from "../globe/content.ts";
import { globePoint, globeView, inSight } from "../globe/space.ts";
import type { GlobeTheme } from "../globe/types.ts";
import { createLabels } from "../labels/layer.ts";
import type { OrbitTheme } from "../orbits/anchor.ts";
import { createComets } from "../orbits/comets.ts";
import { createCups } from "../orbits/cups.ts";
import { createSatellites } from "../orbits/satellites.ts";
import type { StageContent } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import { globeStill, orbitsModel, type GlobeSceneProps, type OrbitsModel } from "./globe-model.ts";
import { MOST_LABELS, openStage } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { ORBITS_SHAPE } from "./shapes/orbits.ts";
import { mountScene, type SceneMount, type SceneMountInput } from "./shell.ts";

export type { GlobeSceneProps } from "./globe-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

type Theme = GlobeTheme & OrbitTheme;

/**
 * This function puts a globe with counts in an element for a host of components: the shape `scene-orbits`.
 * Each place has its count of marks that circle above it, and each comet flies around the ball. A person who asks for less motion sees them with no motion.
 * `ORBITS_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen place.
 */
export function mountOrbits(element: HTMLElement, input: SceneMountInput<GlobeSceneProps>): SceneMount<GlobeSceneProps> {
  return mountScene<OrbitsModel, GlobeSceneProps>(
    {
      kind: "scene.orbits",
      label: "Counts around a globe",
      shapes: [ORBITS_SHAPE],
      model: orbitsModel,
      open: (box, look, pick) =>
        openStage<OrbitsModel, GlobeSceneProps, string, Theme>(box, look, pick, {
          kind: "scene.orbits",
          input,
          content({ model, props }, at) {
            const { anchors, points, tails } = model;
            const globe = createGlobe<string>({ points: points.map(({ record, place, kind, size }) => ({ record, place, kind, size, value: record })) });
            const anchorsOf = (count: (one: OrbitsModel["anchors"][number]) => number) => anchors.map((one) => ({ record: one.record, at: globePoint(one.place), count: count(one), value: one.record }));
            const parts: StageContent<string, Theme>[] = [createSatellites<string>({ radius: 1, anchors: anchorsOf(({ count }) => count) })];
            if (anchors.some(({ landed }) => landed > 0)) parts.push(createCups<string>({ radius: 1, anchors: anchorsOf(({ landed }) => landed) }));
            if (tails.length > 0) parts.push(createComets({ radius: 1, tails }));
            if (props.names !== false) {
              const labels = mostWanted(points, (point) => point.rank, MOST_LABELS).map((point) => ({ record: point.record, at: globePoint(point.place), text: point.label, rank: point.rank, clear: point.size }));
              parts.push(createLabels(at, { labels, edge: 4, visible: (from, eye) => inSight(from, eye, 1) }));
            }
            return stackContents<string, Theme>([globe, ...parts]);
          },
          theme: (palette) => ({ ...palette.lights, ...palette.globe, ...palette.orbits, hovered: palette.hovered, selected: palette.selected }),
          views: { all: ({ model }) => model.home },
          home: () => "all",
          record: (record) => record,
          reveal(record, { model }) {
            const anchor = model.anchors.find((one) => one.record === record);
            return anchor === undefined ? undefined : globeView(anchor.place, 90, 1.35);
          },
        }),
      still: globeStill,
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

// The entry `./scenes/capacity`: the mount of the capacity stage. It imports three.js, and its record is in `./catalog`.
import { createCapacity, type CapacityTheme } from "../capacity/content.ts";
import type { CapacityMark } from "../capacity/mark.ts";
import { capacityAnchor, capacitySigns, capacityView } from "../capacity/solids.ts";
import { createLabels } from "../labels/layer.ts";
import { createMarkers, signReach, type MarkersTheme } from "../markers/content.ts";
import { levelRank } from "../marks/levels.ts";
import type { Mark } from "../marks/mark.ts";
import { lessMotion } from "../motion.ts";
import { stackContents } from "../stage/stack.ts";
import type { StageContent } from "../stage/stage.ts";
import { capacityModel, capacityStills, type CapacityModel, type CapacitySceneProps } from "./capacity-model.ts";
import { groundContent, MOST_LABELS, openStage } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { CAPACITY_SHAPE } from "./shapes/capacity.ts";
import { mountScene, type SceneMount, type SceneMountInput } from "./shell.ts";
import { markersTheme } from "./stage.ts";

export type { CapacitySceneProps } from "./capacity-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

type Theme = MarkersTheme & CapacityTheme & { readonly line: string };

/**
 * This function puts the capacity stage in an element for a host of components: blocks, grids, dials, belts and beams of the shape `scene-capacity`.
 * The items of the belts and the pulses of the beams move. The belts start again after their last item. A person who asks for less motion sees them with no motion.
 *
 * `CAPACITY_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen row.
 * A browser with no WebGL 2 shows a flat picture of each mark.
 */
export function mountCapacity(element: HTMLElement, input: SceneMountInput<CapacitySceneProps>): SceneMount<CapacitySceneProps> {
  return mountScene<CapacityModel, CapacitySceneProps>(
    {
      kind: "scene.capacity",
      label: "Capacity and its work",
      shapes: [CAPACITY_SHAPE],
      model: (parts) => capacityModel(parts),
      open: (box, look, pick) =>
        openStage<CapacityModel, CapacitySceneProps, CapacityMark | Mark, Theme>(box, look, pick, {
          kind: "scene.capacity",
          input,
          content({ model, props }, at) {
            const { marks, period } = model;
            const start = performance.now();
            const clock = (): number => {
              if (lessMotion()) return 0;
              const seconds = (performance.now() - start) / 1000;
              return period > 0 ? seconds % period : seconds;
            };
            const capacity = createCapacity(marks, { clock });
            const parts: StageContent<CapacityMark | Mark, Theme>[] = [groundContent(capacity.extent, (theme) => theme.line), createMarkers(capacitySigns(marks))];
            if (props.names !== false) {
              const labels = mostWanted(marks, (mark) => levelRank(mark.level), MOST_LABELS).map((mark) => ({ record: mark.record, at: capacityAnchor(mark), text: mark.label, rank: levelRank(mark.level), clear: signReach(mark.level) }));
              parts.push(createLabels(at, { labels, edge: 4 }));
            }
            return stackContents<CapacityMark | Mark, Theme>([capacity, ...parts]);
          },
          theme: (palette) => ({ ...markersTheme(palette), ...palette.capacity }),
          views: { tilt: ({ model }) => capacityView(model.marks, { polar: 1.05, azimuth: 0.5 }), front: ({ model }) => capacityView(model.marks, { polar: 1.45, azimuth: 0 }) },
          home: ({ props }) => (props.view === "front" ? "front" : "tilt"),
          keys: { f: "front", s: "tilt" },
          record: (mark) => mark.record,
        }),
      still: capacityStills,
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

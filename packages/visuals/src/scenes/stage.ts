// The entry `./scenes/stage`: the mount of a stage with marks as data. It imports three.js, and its record is in `./catalog`.
import { fitView } from "../extent.ts";
import { createLabels } from "../labels/layer.ts";
import { createMarkers, signReach, type MarkersTheme } from "../markers/content.ts";
import { levelRank } from "../marks/levels.ts";
import type { Mark } from "../marks/mark.ts";
import type { StageContent } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import { groundContent, MOST_LABELS, openStage } from "./live.ts";
import { marksModel, type MarksModel } from "./marks-model.ts";
import type { ScenePalette } from "./palette.ts";
import { mostWanted } from "./row-values.ts";
import { MARKS_SHAPE } from "./shapes/marks.ts";
import { mountScene, type SceneLook, type SceneMount, type SceneMountInput, type SceneProps } from "./shell.ts";

export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The props of the stage. */
export interface StageSceneProps extends SceneProps {
  /** The first view: from the side (`tilt`), or from above (`top`). The default is `tilt`. */
  readonly view?: "tilt" | "top" | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

/** The colors of the marks and of the ground. */
interface GroundTheme extends MarkersTheme {
  readonly line: string;
}

/** This function gives the colors of the marks of a palette. */
export const markersTheme = (palette: ScenePalette): GroundTheme => ({ ...palette.lights, levels: palette.levels, halo: palette.paper, accent: palette.selected, field: palette.field, line: palette.ground });

/** This function makes the content of the marks: the marks, the ground below them and their names. */
export function marksContent(marks: readonly Mark[], box: HTMLElement, names: boolean): StageContent<Mark, GroundTheme> {
  const markers = createMarkers(marks);
  const points = marks.filter((mark) => mark.type === "point" && mark.label !== "").filter((mark) => mark.type === "point");
  const labels = names
    ? [createLabels(box, { edge: 4, labels: mostWanted(points, (mark) => levelRank(mark.level), MOST_LABELS).map((mark) => ({ record: mark.record, at: mark.frame.at, text: mark.label, rank: levelRank(mark.level), clear: signReach(mark.level) })) })]
    : [];
  return stackContents<Mark, GroundTheme>([markers, groundContent(markers.extent, (theme) => theme.line), ...labels]);
}

/**
 * This function puts a stage with marks in an element for a host of components: points, links, runs and fields of the shape `scene-marks`.
 * `STAGE_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the chosen mark.
 */
export function mountStageScene(element: HTMLElement, input: SceneMountInput<StageSceneProps>): SceneMount<StageSceneProps> {
  return mountScene<MarksModel, StageSceneProps>(
    {
      kind: "scene.stage",
      label: "Marks in space",
      shapes: [MARKS_SHAPE],
      model: (parts) => marksModel(parts),
      open: (box, look, pick) =>
        openStage(box, look, pick, {
          kind: "scene.stage",
          input,
          content: ({ model, props }: SceneLook<MarksModel, StageSceneProps>, at) => marksContent(model.marks, at, props.names !== false),
          theme: markersTheme,
          views: { tilt: () => fitView({ polar: 0.95, azimuth: 0.55 }), top: () => fitView({ polar: 0.01, azimuth: 0 }) },
          home: ({ props }) => (props.view === "top" ? "top" : "tilt"),
          keys: { t: "top", s: "tilt" },
          record: (mark) => mark.record,
        }),
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

// The entry `./scenes/floor`: the mount of marks with panels on their floor. It imports three.js, and its record is in `./catalog`.
import type { Point3 } from "@mark1russell7/layout-contract";
import { adoptStyle, compactStyle } from "../adopt-style.ts";
import { fitView, type StageView } from "../extent.ts";
import { createFloorPanels, type FloorPanelOptions, type FloorPanels } from "../floor/layer.ts";
import type { FloorTone } from "../floor/sheet.ts";
import type { MarkersTheme } from "../markers/content.ts";
import type { Mark, PointMark } from "../marks/mark.ts";
import { stackContents } from "../stage/stack.ts";
import FLOOR_CSS from "../../styles/floor.css?raw";
import { openStage } from "./live.ts";
import { pointMarks } from "./marks-model.ts";
import { amountIn, itemOf, keyIn, LEVEL_WORDS, levelIn, pointIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneRead } from "./rows.ts";
import { FLOOR_SHAPE } from "./shapes/floor.ts";
import { mountScene, recordName, type SceneModel, type SceneMount, type SceneMountInput, type SceneProps } from "./shell.ts";
import { marksContent, markersTheme } from "./stage.ts";

export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The props of the floor. */
export interface FloorSceneProps extends SceneProps {
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

/** The model of the floor. */
interface FloorModel {
  readonly marks: readonly PointMark[];
  /** The input of the panel of each mark, by the name of its record. */
  readonly panels: ReadonlyMap<string, FloorPanelOptions>;
  /** The height of the floor. */
  readonly level: number;
  /** The length of one CSS pixel of a panel in the space of the marks. */
  readonly unit: number;
}

const FLOOR_STYLE = compactStyle(FLOOR_CSS);

/** The width of the space of the marks in the CSS pixels of a panel. A panel is approximately a third of it. */
const FLOOR_PIXELS = 1000;

/** The width of the part of a wide picture that a mark and its panel use, in CSS pixels. A wider part makes the text of the panel too large. */
const NEAR_WIDTH = 640;

/** This function makes the model of the floor from its rows. */
function floorModel(parts: SceneRead["parts"]): SceneModel<FloorModel> {
  const { marks = [], facts = [] } = parts;
  const places = marks.map(pointIn);
  const spanOf = (axis: keyof Point3): number => Math.max(...places.map((at) => at[axis])) - Math.min(...places.map((at) => at[axis]));
  const span = Math.max(spanOf("x"), spanOf("z")) || 1;
  const size = span / 24;
  const factsOf = rowsBy(facts, "mark");
  const panels = new Map(
    marks.map((row): [string, FloorPanelOptions] => {
      const { x, y, z } = pointIn(row);
      const half = size / 2;
      const record = recordName("marks", keyIn(row));
      const rows = (factsOf.get(keyIn(row)) ?? []).map((fact) => {
        const unit = textIn(fact, "unit");
        return { label: textIn(fact, "label"), value: keyIn(fact, "value"), ...(unit === "" ? {} : { unit }), tone: (fact.values["tone"] as FloorTone | undefined) ?? "none" };
      });
      const corners = [
        { x: x - half, y, z: z - half },
        { x: x + half, y, z: z - half },
        { x: x + half, y, z: z + half },
        { x: x - half, y, z: z + half },
      ];
      return [record, { anchor: { record, corners }, title: textIn(row, "label"), body: { rows: [{ label: "Level", value: LEVEL_WORDS[levelIn(row)] }, ...rows] } }];
    }),
  );
  return {
    model: { marks: pointMarks("marks", marks, size), panels, level: Math.min(...places.map((at) => at.y)), unit: span / FLOOR_PIXELS },
    items: marks.map((row) => itemOf("marks", row, LEVEL_WORDS[levelIn(row)], ...(factsOf.get(keyIn(row)) ?? []).slice(0, 4).map((fact) => `${textIn(fact, "label")} ${amountIn(fact)}`))),
    marks: marks.length,
  };
}

/**
 * This function puts marks with panels in an element for a host of components: the shape `scene-floor`.
 * A person chooses a mark, and its panel of facts opens on the floor next to it.
 * `FLOOR_SCENE_RECORD` of `./catalog` names this function as the live component. The event `pick` has the id of the mark, or `null` after its panel closes.
 */
export function mountFloor(element: HTMLElement, input: SceneMountInput<FloorSceneProps>): SceneMount<FloorSceneProps> {
  return mountScene<FloorModel, FloorSceneProps>(
    {
      kind: "scene.floor",
      label: "Marks with panels",
      shapes: [FLOOR_SHAPE],
      model: floorModel,
      open(box, look, pick) {
        adoptStyle(box.getRootNode() as Document | ShadowRoot, FLOOR_STYLE);
        let floor: FloorPanels | undefined;
        let move: ((view: StageView | string) => void) | undefined;
        /** The mark that the camera shows with its panel. New data opens the panel again, and then the camera stays where the person left it. */
        let near: string | undefined;
        return openStage<FloorModel, FloorSceneProps, Mark, MarkersTheme & { readonly line: string }>(box, look, pick, {
          kind: "scene.floor",
          input,
          content({ model, props }, at) {
            const marks = marksContent(model.marks, at, props.names !== false);
            const panels = createFloorPanels(at, {
              level: model.level,
              unit: model.unit,
              gap: model.unit * 24,
              glide: (view) => move?.(view),
              insets() {
                const side = Math.max(0, (box.clientWidth - NEAR_WIDTH) / 2);
                return { left: side, right: side };
              },
              avoid: (record) => [...model.panels].flatMap(([name, { anchor }]) => (name === record ? [] : [anchor.corners])),
              onClose(_panel, cause, open) {
                // A person closed the last panel, so no mark is chosen.
                if (open === 0 && (cause === "button" || cause === "escape")) pick(undefined);
              },
            });
            floor = panels;
            // The content of the panels stays after a stage disposes it. Here each content has its own panels, so they go with it.
            return stackContents<Mark, MarkersTheme & { readonly line: string }>([marks, { ...panels.content, dispose: () => panels.dispose() }]);
          },
          theme: markersTheme,
          views: { tilt: () => fitView({ polar: 0.8, azimuth: 0.2 }), top: () => fitView({ polar: 0.01, azimuth: 0 }) },
          home: () => "tilt",
          keys: { t: "top", s: "tilt" },
          record: (mark) => mark.record,
          chosen(record, setView) {
            if (floor === undefined) return;
            move = setView;
            const panel = record === undefined ? undefined : look().model.panels.get(record);
            if (panel === undefined) {
              floor.closeLoose();
              if (near !== undefined && floor.panels.length === 0) setView("home");
              near = undefined;
            }
            // The focus stays in the picture or in the slider, so a person continues from there. The panel is next in the sequence of the focus.
            else {
              if (floor.panelOf(panel.anchor.record) === undefined) floor.open({ ...panel, focus: false, glide: near !== panel.anchor.record });
              near = panel.anchor.record;
            }
          },
        });
      },
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

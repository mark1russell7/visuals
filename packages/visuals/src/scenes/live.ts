/** The live picture of a scene on a stage of three.js. Each scene gives its content, its colors and its views. */
import { Box3, BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments, Vector3 } from "three";
import type { StageExtent, StageView } from "../extent.ts";
import type { StageContent } from "../stage/stage.ts";
import { createStage } from "../stage/stage.ts";
import { reachOf } from "../extent.ts";
import type { StageTheme } from "../theme.ts";
import { adoptStyle, compactStyle } from "../adopt-style.ts";
import LABELS_CSS from "../../styles/labels.css?raw";
import { STAGE_CONTEXT_MESSAGE, type StageTelemetry } from "../stage/telemetry.ts";
import type { SceneLive, SceneLook, SceneMountInput, SceneProps } from "./shell.ts";
import { SCENE_PALETTES, type ScenePalette } from "./palette.ts";

const LABELS_STYLE = compactStyle(LABELS_CSS);

/** The largest count of the names in a picture. The slider and the table give the other names. */
export const MOST_LABELS = 120;

/** The telemetry and the logger of the input of a mount. */
export type SceneSignals = Pick<SceneMountInput, "telemetry" | "logger">;

/**
 * This function gives the telemetry of the stage of a scene. The error records of the stage go to the logger of the scene.
 * The scene records the loss of its graphics context by itself, so the logger does not get that record of the stage.
 */
export function signalsOf(kind: string, { telemetry, logger }: SceneSignals): StageTelemetry | undefined {
  if (telemetry === undefined && logger === undefined) return undefined;
  return {
    ...telemetry,
    kind,
    logger: logger && {
      error(message, error, attributes): void {
        if (message === STAGE_CONTEXT_MESSAGE) return;
        const all = error === undefined ? attributes : { ...attributes, "exception.message": error instanceof Error ? error.message : String(error) };
        if (logger.error === undefined) logger.warn(message, all);
        else logger.error(message, all);
      },
    },
  };
}

/** The parts of a scene on a stage. `V` is the type of the value of a pick, and `T` is the type of the theme. */
export interface StageScene<M, P extends SceneProps, V, T extends StageTheme> {
  /** The kind of the scene on each signal of the stage, for example `scene.globe`. */
  readonly kind: string;
  /** The input of the mount. The stage uses its telemetry and its logger. */
  readonly input: SceneSignals;
  /** This function makes the content for a model. The stage disposes the content before it. */
  content(look: SceneLook<M, P>, box: HTMLElement): StageContent<V, T>;
  theme(palette: ScenePalette): T;
  /** The views of the stage. A view reads the newest look, because the stage keeps the function. */
  readonly views: Readonly<Record<string, (look: SceneLook<M, P>) => StageView>>;
  /** The name of the view that the props ask for. */
  home(look: SceneLook<M, P>): string;
  readonly keys?: Readonly<Record<string, string>> | undefined;
  /** This function gives the record of the value of a pick. */
  record(value: V): string;
  /** This function gives the view that shows a record that a person chose with the slider. */
  reveal?(record: string, look: SceneLook<M, P>): StageView | undefined;
  /** This function starts after a selection, for example to open a panel. `setView` moves the camera to a view, or to the view with a name. */
  chosen?(record: string | undefined, setView: (view: StageView | string) => void): void;
}

/** A live picture on a stage. */
export interface StageLive<M, P extends SceneProps> extends SceneLive<M, P> {
  /** This function paints the content again and asks for a picture. Use it after a change of the content that a person made out of the canvas. */
  refresh(): void;
  /** This function moves the camera to a view. */
  setView(view: StageView): void;
}

/** This function opens a stage for a scene. It gives `undefined` for a browser with no WebGL 2. */
export function openStage<M, P extends SceneProps, V, T extends StageTheme>(box: HTMLElement, look: () => SceneLook<M, P>, pick: (record: string | undefined) => void, scene: StageScene<M, P, V, T>): StageLive<M, P> | undefined {
  adoptStyle(box.getRootNode() as Document | ShadowRoot, LABELS_STYLE);
  const first = look();
  const content = scene.content(first, box);
  const views = Object.fromEntries(Object.entries(scene.views).map(([name, view]): [string, StageView] => [name, (frame) => view(look())(frame)]));
  /** The view of the keys Home and 0 follows the props, so it reads the name of the view from the newest look. */
  const home: StageView = (frame) => (views[scene.home(look())] ?? Object.values(views)[0]!)(frame);
  let scheme = first.scheme;
  let label = first.label;
  let asked = scene.home(first);
  const stage = createStage<V, T>(box, {
    content,
    theme: scene.theme(SCENE_PALETTES[scheme]),
    label,
    views: { ...views, home },
    home: "home",
    keys: scene.keys,
    telemetry: signalsOf(scene.kind, scene.input),
    // A slow graphics card gets fewer pixels while a part moves, and a sharp picture after it.
    budget: {},
    onSelect: (value) => pick(value === undefined ? undefined : scene.record(value)),
  });
  if (stage === undefined) {
    content.dispose();
    return undefined;
  }
  let shown = first;
  return {
    canvas: stage.canvas,
    show(next): void {
      if (next.scheme !== scheme) {
        scheme = next.scheme;
        stage.setTheme(scene.theme(SCENE_PALETTES[scheme]));
      }
      if (next.label !== label) {
        label = next.label;
        stage.canvas.setAttribute("aria-label", label);
      }
      // A new color scheme keeps the model, and then the content also stays.
      if (next.model !== shown.model) stage.setContent(scene.content(next, box));
      shown = next;
      const view = scene.home(next);
      if (view !== asked) {
        asked = view;
        stage.setView("home");
      }
    },
    select(record, reveal): void {
      stage.select(record);
      const view = reveal && record !== undefined ? scene.reveal?.(record, look()) : undefined;
      if (view !== undefined) stage.setView(view);
      scene.chosen?.(record, (next) => stage.setView(next));
    },
    refresh: () => stage.refresh(),
    setView: (view) => stage.setView(view),
    dispose: () => stage.dispose(),
  };
}

/** The count of the cells of the ground along the longer side of the marks. */
const GROUND_CELLS = 10;

/** This function gives a round length for a cell of the ground: 1, 2 or 5 times a power of 10. */
export function groundCell(span: number): number {
  const rough = Math.max(span, 1e-6) / GROUND_CELLS;
  const power = 10 ** Math.floor(Math.log10(rough));
  const part = rough / power;
  return power * (part <= 1 ? 1 : part <= 2 ? 2 : part <= 5 ? 5 : 10);
}

/** This function makes a flat grid below the marks, so a person sees where each mark is in the space. It has no record, and it does not change the space of the marks. */
export function groundContent<V, T extends StageTheme>(extent: StageExtent, color: (theme: T) => string): StageContent<V, T> {
  const corners = extent.corners.length > 0 ? extent.corners : [extent.center];
  const { min, max } = new Box3().setFromPoints(corners.map(({ x, y, z }) => new Vector3(x, y, z)));
  const level = min.y;
  const cell = groundCell(Math.max(max.x - min.x, max.z - min.z, reachOf(extent) / 2));
  const edges = (low: number, high: number): readonly [number, number] => [Math.floor(low / cell) * cell - cell, Math.ceil(high / cell) * cell + cell];
  const [x0, x1] = edges(min.x, max.x);
  const [z0, z1] = edges(min.z, max.z);
  const points: number[] = [];
  for (let at = 0; at <= Math.round((x1 - x0) / cell); at += 1) points.push(x0 + at * cell, level, z0, x0 + at * cell, level, z1);
  for (let at = 0; at <= Math.round((z1 - z0) / cell); at += 1) points.push(x0, level, z0 + at * cell, x1, level, z0 + at * cell);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  const material = new LineBasicMaterial({ depthWrite: false });
  const lines = new LineSegments(geometry, material);
  lines.renderOrder = -1;
  return {
    objects: [lines],
    extent,
    has: () => false,
    pick: () => undefined,
    paint: (theme) => void material.color.set(color(theme)),
    dispose(): void {
      geometry.dispose();
      material.dispose();
    },
  };
}

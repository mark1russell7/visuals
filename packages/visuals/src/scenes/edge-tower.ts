// The entry `./scenes/edge-tower`: the mount of the towers of a graph. It imports three.js, and its record is in `./catalog`.
import EDGE_TOWER_CSS from "../../styles/edge-tower.css?raw";
import { adoptStyle, compactStyle } from "../adopt-style.ts";
import { towerContent, type TowerContent, type TowerTheme } from "../edge-tower/content.ts";
import { createTowerNumbers, type TowerNumbersContent } from "../edge-tower/numbers.ts";
import { runText, type PlacedRun, type RunEdge, type TowerScene } from "../edge-tower/runs.ts";
import { numberPoint, runCorners } from "../edge-tower/shape.ts";
import { TOWER_ANGLES } from "../edge-tower/still.ts";
import { towerTelemetry } from "../edge-tower/telemetry.ts";
import { FIT_MARGIN, fitView, type StageView } from "../extent.ts";
import { createLabels, type StageLabel } from "../labels/layer.ts";
import { stackContents } from "../stage/stack.ts";
import { fitDistance, type ViewAngles } from "../view.ts";
import { edgeTowerModel, edgeTowerStill, towerColors, towerRecord, type EdgeTowerSceneProps } from "./edge-tower-model.ts";
import { MOST_LABELS, openStage, type StageLive } from "./live.ts";
import { mostWanted } from "./row-values.ts";
import { TOWERS_SHAPE } from "./shapes/towers.ts";
import { mountScene, type SceneMount, type SceneMountInput, type ScenePicked } from "./shell.ts";

export type { EdgeTowerSceneProps } from "./edge-tower-model.ts";
export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The payload of the event `split`: a person opened or closed the tower of a run. */
export interface TowerSplit {
  /** The id of the run: the ids of its two blocks with `~` between them. The prop `open` takes it. */
  readonly run: string;
  readonly open: boolean;
  /** The count of the edges of the run. */
  readonly edges: number;
}

/** The function that gets the events of the towers. */
export interface TowerEmit {
  (event: "pick", payload: ScenePicked): void;
  (event: "split", payload: TowerSplit): void;
}

/** The input of the mount of the towers of a graph. */
export type EdgeTowerInput = SceneMountInput<EdgeTowerSceneProps, TowerEmit>;

const KIND = "scene.edge-tower";

const TOWER_STYLE = compactStyle(EDGE_TOWER_CSS);

/** The two views: from the side, and from above. */
const VIEWS = { side: fitView(TOWER_ANGLES), above: fitView({ polar: 0.35, azimuth: 0 }) };

/** A run, and the side from which the camera shows it. */
interface RunSide {
  readonly run: PlacedRun;
  readonly angles: ViewAngles;
}

/**
 * This function gives the view of one run. The stage keeps a view and uses it again for new data and for a new size.
 * So `find` gives the run of the newest data. With no such run, the view shows all the towers.
 */
const runView = (find: () => RunSide | undefined): StageView => (frame) => {
  const found = find();
  if (found === undefined) return VIEWS.side(frame);
  const { run, angles } = found;
  const target = { x: run.x, y: numberPoint(run).y / 2, z: run.z };
  return { target, ...angles, distance: fitDistance(runCorners(run), target, angles, frame.fieldOfView, frame.aspect) * FIT_MARGIN };
};

/** This function gives the names of the blocks. A block with more nodes gets its place first. */
const namesOf = ({ places }: TowerScene): readonly StageLabel[] =>
  mostWanted(places, ({ nodes }) => nodes, MOST_LABELS).map(({ id, label, nodes, x, z, height, depth }): StageLabel => ({ record: `place ${id}`, text: label, rank: nodes, at: { x, y: height, z: z - depth / 2 } }));

/**
 * This function puts the towers of a graph in an element for a host of components. `EDGE_TOWER_SCENE_RECORD` of `./catalog` names this function as the live component.
 *
 * - All the edges between two groups are one run, and a run is one glass tower with one window for each edge.
 * - The number above a tower is a button. It shows the single edges, and a second press joins them again. The event `split` has the run and its state.
 * - A window opens the record of its edge: the scene shows its name and its two ends. The event `pick` has the id of the edge.
 * - The slider goes to each window with the keyboard, and the camera turns to it. A screen reader says the two ends of the edge.
 *
 * A browser with no WebGL 2 shows the still of the same towers.
 */
export function mountEdgeTower(element: HTMLElement, input: EdgeTowerInput): SceneMount<EdgeTowerSceneProps> {
  const record = towerTelemetry(KIND, input.telemetry, input.logger);
  let open = new Set<string>();
  /** The prop `open` that the set above has. New props with the same list keep the towers that a person opened. */
  let given: string | undefined;
  let towers: TowerContent | undefined;
  let numbers: TowerNumbersContent | undefined;
  let live: StageLive<TowerScene, EdgeTowerSceneProps> | undefined;
  /** The newest model, with the text of its rows. The same rows keep the model, so the picture keeps its parts, its motion and the focus of a number. */
  let made: { readonly rows: string; readonly result: ReturnType<typeof edgeTowerModel> } | undefined;

  /** This function shows the state of each run on the picture. */
  const showOpen = (): void => {
    for (const { id } of made?.result.model.runs ?? []) towers?.setOpen(id, open.has(id));
    numbers?.refresh();
    live?.refresh();
  };

  const press = (scene: TowerScene, id: string): void => {
    const run = scene.runs.find((one) => one.id === id);
    if (run === undefined) return;
    const next = !open.has(id);
    record(next, run.edges.length, () => {
      if (next) open.add(id);
      else open.delete(id);
      showOpen();
      input.emit?.("split", { run: id, open: next, edges: run.edges.length });
    });
  };

  return mountScene<TowerScene, EdgeTowerSceneProps>(
    {
      kind: KIND,
      label: "The runs of a graph as towers",
      shapes: [TOWERS_SHAPE],
      model(parts, props) {
        const asked = JSON.stringify(props.open ?? []);
        const fresh = asked !== given;
        if (fresh) open = new Set(props.open);
        given = asked;
        const text = JSON.stringify([parts, props.names !== false]);
        if (made?.rows !== text) made = { rows: text, result: edgeTowerModel(parts) };
        else if (fresh) showOpen();
        return made.result;
      },
      open: (box, look, pick) => {
        adoptStyle(box.getRootNode() as Document | ShadowRoot, TOWER_STYLE);
        const stage = openStage<TowerScene, EdgeTowerSceneProps, RunEdge, TowerTheme>(box, look, pick, {
          kind: KIND,
          input,
          content({ model, props }, at) {
            towers = towerContent(model, { recordOf: towerRecord, open });
            const counts = createTowerNumbers(at, {
              numbers: model.runs.map((run) => ({ run: run.id, text: run.edges.length.toLocaleString("en-US"), name: runText(model, run), at: numberPoint(run) })),
              focused: numbers?.focused(),
              isOpen: (run) => open.has(run),
              onPress: (run) => press(model, run),
              onSeek: (id) =>
                live?.setView(
                  runView(() => {
                    const run = made?.result.model.runs.find((one) => one.id === id);
                    return run && { run, angles: TOWER_ANGLES };
                  }),
                ),
            });
            numbers = counts;
            // The numbers get their places first, so the names of the blocks stay off them.
            return stackContents<RunEdge, TowerTheme>([towers, counts, ...(props.names === false ? [] : [createLabels(at, { labels: namesOf(model), edge: 4, taken: () => counts.boxes() })])]);
          },
          theme: (palette) => ({ ...palette.lights, ...towerColors(palette), hover: palette.hovered, pick: palette.selected }),
          views: { side: () => VIEWS.side, above: () => VIEWS.above },
          home: () => "side",
          keys: { s: "side", t: "above" },
          record: towerRecord,
          reveal: (name) =>
            runView(() => {
              for (const run of made?.result.model.runs ?? []) {
                const edge = run.edges.find((one) => towerRecord(one) === name);
                // The camera goes to the side of the window. A window of an open tower looks to the front.
                if (edge !== undefined) return { run, angles: open.has(run.id) ? TOWER_ANGLES : { polar: TOWER_ANGLES.polar, azimuth: (edge.window.from + edge.window.to) / 2 } };
              }
              return undefined;
            }),
        });
        live = stage;
        return (
          stage && {
            ...stage,
            dispose() {
              // A press or new data after this time must not use the old picture.
              live = towers = numbers = undefined;
              stage.dispose();
            },
          }
        );
      },
      still: ({ props, ...look }) => edgeTowerStill({ ...look, props: { ...props, open: [...open] } }),
    },
    element,
    input,
    (item) => input.emit?.("pick", { id: item?.id ?? null }),
  );
}

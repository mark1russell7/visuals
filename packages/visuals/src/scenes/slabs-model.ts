/** The model of the slabs: a board from nested boxes and their items. It needs no browser and no three.js. */
import type { StageView } from "../extent.ts";
import { SLAB_ANGLES, SLAB_METRICS, slabViews, type SlabBoard, type SlabBox, type SlabMetrics } from "../slabs/board.ts";
import { drawStill } from "../slabs/still.ts";
import { SCENE_PALETTES } from "./palette.ts";
import { itemOf, keyIn, numberIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneRead } from "./rows.ts";
import { recordName, type SceneLook, type SceneModel, type SceneProps } from "./shell.ts";

/** The props of the slabs. */
export interface SlabsSceneProps extends SceneProps {
  /** The first view: from the side (`tilt`), or from above (`flat`). The default is `tilt`. */
  readonly view?: "tilt" | "flat" | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

/** A box of the board with its name. The id is the name of its record. */
export interface SceneBox extends SlabBox {
  readonly label: string;
}

/** The model of the slabs. */
export interface SlabsModel {
  readonly board: SlabBoard<SceneBox, string>;
  readonly metrics: SlabMetrics;
  readonly tilt: StageView;
  readonly flat: StageView;
}

/** The length of the longer side of a board. The sizes of the slabs and the stacks are for a board of this length. */
const BOARD = 640;

/** The largest height of a stack. */
const TALLEST = 360;

/** This function makes the model of the slabs from its rows. The boxes keep their proportions, and the longer side of the board gets one length. */
export function slabsModel(parts: SceneRead["parts"]): SceneModel<SlabsModel> {
  const { boxes: rows = [], items = [] } = parts;
  const parentOf = new Map(rows.map((row) => [keyIn(row), row.values["parent"] === undefined ? undefined : keyIn(row, "parent")]));
  const depthOf = (id: string | number): number => {
    let depth = 0;
    // The reader refuses a chain with a loop, so the walk ends at a root.
    for (let at = parentOf.get(id); at !== undefined; at = parentOf.get(at)) depth += 1;
    return depth;
  };
  const left = Math.min(...rows.map((row) => numberIn(row, "x")));
  const top = Math.min(...rows.map((row) => numberIn(row, "y")));
  const width = Math.max(0, ...rows.map((row) => numberIn(row, "x") + numberIn(row, "w") - left));
  const height = Math.max(0, ...rows.map((row) => numberIn(row, "y") + numberIn(row, "h") - top));
  const scale = BOARD / (Math.max(width, height) || 1);
  const itemsOf = rowsBy(items, "box");
  const boxes = rows.map((row): SceneBox => ({ id: recordName("boxes", keyIn(row)), label: textIn(row, "label"), depth: depthOf(keyIn(row)), x: (numberIn(row, "x") - left) * scale, y: (numberIn(row, "y") - top) * scale, w: numberIn(row, "w") * scale, h: numberIn(row, "h") * scale }));
  const stacks = Object.fromEntries(rows.flatMap((row) => (itemsOf.has(keyIn(row)) ? [[recordName("boxes", keyIn(row)), (itemsOf.get(keyIn(row)) ?? []).map((item) => textIn(item, "label"))]] : [])));
  // A stack stays on its box, also on a small box, and a stack with many items does not go out of the picture.
  const under = boxes.filter((box) => stacks[box.id] !== undefined);
  const { level, stack } = SLAB_METRICS;
  const w = Math.min(stack.w, ...under.map((box) => box.w * 0.6));
  const d = Math.min(stack.d, ...under.map((box) => box.h * 0.6));
  const step = Math.min(SLAB_METRICS.step, TALLEST / Math.max(1, ...Object.values(stacks).map((list) => list.length)));
  const metrics: SlabMetrics = { level, step, gap: Math.min(SLAB_METRICS.gap, step * 0.15), stack: { w, d, dx: Math.min(stack.dx, w * 0.25), dz: Math.min(stack.dz, d * 0.25) } };
  return {
    model: { board: { bounds: { width: width * scale, height: height * scale }, boxes, stacks }, metrics, ...slabViews(height > width) },
    items: rows.map((row) => {
      const names = (itemsOf.get(keyIn(row)) ?? []).map((item) => textIn(item, "label"));
      const shown = names.slice(0, 8).join(", ");
      return itemOf("boxes", row, names.length === 0 ? "no item" : `${String(names.length)} ${names.length === 1 ? "item" : "items"} (${shown}${names.length > 8 ? ", …" : ""})`);
    }),
    marks: rows.length,
  };
}

/** This function draws the still of the slabs. */
export function slabsStill(look: SceneLook<SlabsModel, SlabsSceneProps>): readonly string[] {
  const { board, metrics } = look.model;
  const angles = look.props.view === "flat" ? SLAB_ANGLES.flat : board.bounds.height > board.bounds.width ? SLAB_ANGLES.tall : SLAB_ANGLES.wide;
  return [drawStill(board, angles, SCENE_PALETTES[look.scheme].slabs.still, { metrics, motion: false }).svg];
}

/** The model of the capacity stage: the marks of capacity from the rows. It needs no browser and no three.js. */
import type { Point3 } from "@mark1russell7/layout-contract";
import { slotStates, type BeamMark, type BeltItem, type BeltMark, type BlockMark, type CapacityMark, type DialMark, type SlotsMark } from "../capacity/mark.ts";
import { beltLeave } from "../capacity/model.ts";
import { drawCapacity } from "../capacity/picture.ts";
import { capacityText } from "../capacity/words.ts";
import { pathIn, rowFault } from "./marks-model.ts";
import { SCENE_PALETTES } from "./palette.ts";
import { keyIn, levelIn, numberIn, pointIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneFault, SceneRead, SceneRow } from "./rows.ts";
import { recordName, type SceneLook, type SceneModel, type SceneProps } from "./shell.ts";

/** The props of the capacity stage. */
export interface CapacitySceneProps extends SceneProps {
  /** The first view: from the side (`tilt`), or from the front (`front`). The default is `tilt`. */
  readonly view?: "tilt" | "front" | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

/** The model of the capacity stage. */
export interface CapacityModel {
  readonly marks: readonly CapacityMark[];
  /** The time after which the belts start again, in seconds. It is 0 for a scene with no item. */
  readonly period: number;
}

const UP: Point3 = { x: 0, y: 1, z: 0 };

/** The time between the last item and the new start of the belts, in seconds. */
const PAUSE = 1;

/** This function gives the direction to the front and to the right of a row with a turn around the axis y. */
function facingOf(row: SceneRow): { readonly front: Point3; readonly across: Point3 } {
  const angle = (numberIn(row, "turn") * Math.PI) / 180;
  return { front: { x: Math.sin(angle), y: 0, z: Math.cos(angle) }, across: { x: Math.cos(angle), y: 0, z: -Math.sin(angle) } };
}

const baseOf = (part: string, row: SceneRow) => ({ record: recordName(part, keyIn(row)), kind: part, level: levelIn(row), label: textIn(row, "label") });

/** This function makes the marks of the capacity stage from its rows. */
export function capacityModel(parts: SceneRead["parts"]): SceneModel<CapacityModel> {
  const { blocks = [], grids = [], dials = [], belts = [], steps = [], items = [], beams = [] } = parts;
  const faults: SceneFault[] = [];
  const marks: CapacityMark[] = [];
  const ids: (string | number)[] = [];
  const add = (row: SceneRow, mark: CapacityMark): void => {
    marks.push(mark);
    ids.push(keyIn(row));
  };
  const positive = (part: string, row: SceneRow, ...names: readonly string[]): boolean => {
    const flat = names.find((name) => numberIn(row, name) <= 0);
    if (flat !== undefined) faults.push({ pointer: `/${part}/${String(row.index)}/${flat}`, part: `${part}[${String(row.index)}].${flat}`, message: "expected a number more than 0, found 0" });
    return flat === undefined;
  };
  const middle = new Map<string | number, Point3>();
  for (const row of blocks) {
    if (!positive("blocks", row, "width", "depth", "height", "capacity")) continue;
    const at = pointIn(row);
    const height = numberIn(row, "height");
    middle.set(keyIn(row), { ...at, y: at.y + height / 2 });
    const block: BlockMark = { ...baseOf("blocks", row), type: "block", frame: { at, out: UP }, across: facingOf(row).across, width: numberIn(row, "width"), depth: numberIn(row, "depth"), height, capacity: numberIn(row, "capacity"), used: numberIn(row, "used"), held: numberIn(row, "held"), unit: textIn(row, "unit") };
    add(row, block);
  }
  for (const row of grids) {
    if (!positive("grids", row, "cell")) continue;
    const { front, across } = facingOf(row);
    const total = numberIn(row, "total");
    const slots: SlotsMark = { ...baseOf("grids", row), type: "slots", frame: { at: pointIn(row), out: front }, across, cell: numberIn(row, "cell"), columns: numberIn(row, "columns"), slots: slotStates({ total, used: numberIn(row, "used"), held: numberIn(row, "held") }) };
    add(row, slots);
  }
  for (const row of dials) {
    if (!positive("dials", row, "radius")) continue;
    const { front, across } = facingOf(row);
    const limit = row.values["limit"] === undefined ? {} : { limit: numberIn(row, "limit") };
    const dial: DialMark = { ...baseOf("dials", row), type: "dial", frame: { at: pointIn(row), out: front }, across, radius: numberIn(row, "radius"), value: numberIn(row, "value"), ...limit };
    add(row, dial);
  }
  const pathOf = rowsBy(steps, "belt");
  const itemsOf = rowsBy(items, "belt");
  let last = 0;
  for (const row of belts) {
    const path = pathIn(pathOf.get(keyIn(row)));
    if (path.length < 2) {
      faults.push(rowFault("belts", row, "the belt has fewer than 2 steps"));
      continue;
    }
    if (!positive("belts", row, "width")) continue;
    const names = new Set<string>();
    const own: BeltItem[] = [];
    for (const item of itemsOf.get(keyIn(row)) ?? []) {
      const id = String(item.values["name"]);
      if (names.has(id)) {
        faults.push(rowFault("items", item, `the belt has a different item with the name ${id}`));
        continue;
      }
      names.add(id);
      own.push({ id, enter: numberIn(item, "enter") });
    }
    own.sort((a, b) => a.enter - b.enter);
    const belt: BeltMark = { ...baseOf("belts", row), type: "belt", path, width: numberIn(row, "width"), speed: numberIn(row, "speed"), items: own };
    for (const item of own) last = Math.max(last, beltLeave(belt, item));
    add(row, belt);
  }
  for (const row of beams) {
    const [from, to] = [middle.get(keyIn(row, "from")), middle.get(keyIn(row, "to"))];
    if (from === undefined || to === undefined || keyIn(row, "from") === keyIn(row, "to")) {
      faults.push(rowFault("beams", row, "the beam needs two different blocks that are in the picture"));
      continue;
    }
    if (!positive("beams", row, "width")) continue;
    const beam: BeamMark = { ...baseOf("beams", row), type: "beam", from: { record: recordName("blocks", keyIn(row, "from")), at: from }, to: { record: recordName("blocks", keyIn(row, "to")), at: to }, width: numberIn(row, "width"), rate: numberIn(row, "rate") };
    add(row, beam);
  }
  return {
    model: { marks, period: last > 0 ? last + PAUSE : 0 },
    items: marks.map((mark, index) => ({ record: mark.record, id: ids[index] ?? "", text: capacityText(mark).line })),
    marks: marks.length,
    faults,
  };
}

/** This function draws one flat picture for each mark. */
export function capacityStills(look: SceneLook<CapacityModel, CapacitySceneProps>): readonly string[] {
  const { marks } = look.model;
  const widest = Math.max(0, ...marks.map((mark) => (mark.type === "beam" ? mark.width : 0)));
  return marks.map((mark) => drawCapacity(mark, SCENE_PALETTES[look.scheme].capacity, widest > 0 ? { widest } : {}).svg);
}

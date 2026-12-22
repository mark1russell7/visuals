/**
 * The read of the speed gate of the marks of capacity. It times the work of one picture in the base build and in the build
 * of the pull request, each arm in a fresh child (`capacity-step.ts` and `capacity-step-child.ts`).
 *
 * The gate has two cases, and each case has the two claims of the gate of the bars (`bars-draw-gate.ts`):
 * - `belt-1000`: the time goes on, and 1000 items of a belt move.
 * - `blocks-500`: the camera moves, and 500 blocks get their gaps again.
 */
import { gateOf, limitVerdict, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import type { BeltMark, BlockMark, CapacityMark } from "../src/capacity/mark.ts";
import { AA_PAIR, DRAW_LIMIT, FLIP_ARM, HEAD_ARM, drawRead, type DrawRead } from "./bars-draw-gate.ts";

export const BELT_CASE = "belt-1000";
export const BLOCKS_CASE = "blocks-500";
export const STEP_CASES: readonly string[] = [BELT_CASE, BLOCKS_CASE];

/** The count of the items of the belt. Each item is on the belt at each time of the run. */
export const BELT_ITEMS = 1000;
/** The count of the blocks. */
export const BLOCKS = 500;

const UP = { x: 0, y: 1, z: 0 };
const EAST = { x: 1, y: 0, z: 0 };

/** This function gives a belt with `BELT_ITEMS` items. The belt has a corner, and an item is on it for 1000 seconds. */
function beltMark(): BeltMark {
  const next = mulberry32(seedOf("capacity belt"));
  const items = Array.from({ length: BELT_ITEMS }, (_, at) => ({ id: `job-${String(at)}`, enter: -500 * next() })).sort((a, b) => a.enter - b.enter);
  const path = [{ x: 0, z: 0 }, { x: 600, z: 0 }, { x: 600, z: 400 }].map(({ x, z }) => ({ at: { x, y: 0, z }, out: UP }));
  return { type: "belt", record: "queue", kind: "queue", level: "ok", label: "Queue", path, width: 0.5, speed: 1, items };
}

/** This function gives `BLOCKS` blocks on a floor, with seeded values. */
function blockMarks(): readonly BlockMark[] {
  const next = mulberry32(seedOf("capacity blocks"));
  return Array.from({ length: BLOCKS }, (_, at): BlockMark => {
    const used = Math.round(next() * 60);
    const held = Math.round(next() * 20);
    const place = { x: (at % 25) * 2, y: 0, z: Math.floor(at / 25) * 2 };
    return { type: "block", record: `block-${String(at)}`, kind: "memory", level: "ok", label: `Memory ${String(at)}`, frame: { at: place, out: UP }, across: EAST, width: 1, depth: 1, height: 2, capacity: 100, used, held, unit: "GB" };
  });
}

/** This function gives the marks of a case. */
export function stepMarks(id: string): readonly CapacityMark[] {
  if (id === BELT_CASE) return [beltMark()];
  if (id === BLOCKS_CASE) return blockMarks();
  throw new RangeError(`${id} is not a case of the gate. The cases are ${STEP_CASES.join(" and ")}.`);
}

/** This function reads the pairs of a run. Each case must pass by itself, and the flip of each case must read beyond the limit. */
export function stepRead(pairs: Readonly<Record<string, readonly PairedTime[]>>): DrawRead {
  const cases = STEP_CASES.flatMap((id) => {
    const one = Object.fromEntries(Object.entries(pairs).map(([pair, records]) => [pair, records.filter((record) => record.case === id)]));
    return drawRead(one, id).cases;
  });
  const whole = (arm: string): DrawRead["head"] => limitVerdict(pairs[arm] ?? [], pairs[AA_PAIR] ?? [], { limit: DRAW_LIMIT, aaFrom: "rounds" });
  return { head: whole(HEAD_ARM), flip: whole(FLIP_ARM), cases, gate: gateOf(cases) };
}

/**
 * The read of the speed gate of the bubbles. It times one picture of a stage with bubbles in the base build and in the build
 * of the pull request, each arm in a fresh child (`bubble-step.ts` and `bubble-step-child.ts`).
 *
 * In each picture, the camera turns. So the live bubbles draw their scenes again, and the far bubbles get new pictures.
 * - `bubbles-1`, `bubbles-10` and `bubbles-100`: a scene with that count of bubbles, and `SMALL_MARKS` marks in each bubble.
 * - `marks-1000`: one bubble with 1000 marks in it.
 *
 * Each case has the two claims of the gate of the bars (`bars-draw-gate.ts`), and one claim more:
 * - The slowest round of the head arm is in the frame time of a stage, `STAGE_BUDGET.frame`. The time has no graphics card in it:
 *   it is the time of the code of the stage, of the bubbles and of three.js.
 */
import { gateOf, limitVerdict, type GateCaseOutcome, type PairedTime } from "@mark1russell7/rigor-bench";
import type { SceneBubble } from "../src/bubble/model.ts";
import type { Mark } from "../src/marks/mark.ts";
import { STAGE_BUDGET } from "../src/stage/frame-budget.ts";
import { AA_PAIR, DRAW_LIMIT, FLIP_ARM, HEAD_ARM, drawRead, type DrawRead } from "./bars-draw-gate.ts";

/** The count of the marks in each bubble of the cases of bubbles. */
export const SMALL_MARKS = 11;

/** The cases: the count of the bubbles, and the count of the marks in each bubble. */
const CASES: Readonly<Record<string, { readonly bubbles: number; readonly marks: number }>> = {
  "bubbles-1": { bubbles: 1, marks: SMALL_MARKS },
  "bubbles-10": { bubbles: 10, marks: SMALL_MARKS },
  "bubbles-100": { bubbles: 100, marks: SMALL_MARKS },
  "marks-1000": { bubbles: 1, marks: 1000 },
};
export const BUBBLE_CASES: readonly string[] = Object.keys(CASES);

/** This function gives the name of the case of the claim about the frame time. */
export const frameCase = (id: string): string => `${id} (frame of ${String(STAGE_BUDGET.frame)} ms)`;

const UP = { x: 0, y: 1, z: 0 };
/** The distance between two nodes, and between the centers of two bubbles. */
const GAP = 2;

/** The data of a case: the bubbles of the first scene, and the marks in each bubble. */
export interface BubbleCase {
  readonly bubbles: readonly SceneBubble[];
  readonly marks: readonly Mark[];
}

/** This function gives a graph with a count of marks: nodes on a square floor, and a link from each node to the next node. */
function graphMarks(count: number): readonly Mark[] {
  const nodes = Math.ceil(count / 2);
  const side = Math.ceil(Math.sqrt(nodes));
  const points = Array.from({ length: nodes }, (_, at) => ({ x: (at % side) * GAP, y: 0, z: Math.floor(at / side) * GAP }));
  const marks: Mark[] = points.map((at, index) => ({ type: "point", record: `node-${String(index)}`, kind: "task", level: "ok", label: `Node ${String(index)}`, frame: { at, out: UP } }));
  for (let at = 0; marks.length < count; at += 1) {
    const next = (at + 1) % nodes;
    marks.push({ type: "link", record: `link-${String(at)}`, kind: "flow", level: "ok", label: `Link ${String(at)}`, from: { record: `node-${String(at)}`, at: points[at]! }, to: { record: `node-${String(next)}`, at: points[next]! } });
  }
  return marks;
}

/** This function gives the data of a case. */
export function bubbleCase(id: string): BubbleCase {
  const found = CASES[id];
  if (found === undefined) throw new RangeError(`${id} is not a case of the gate. The cases are ${BUBBLE_CASES.join(", ")}.`);
  const side = Math.ceil(Math.sqrt(found.bubbles));
  const bubbles = Array.from({ length: found.bubbles }, (_, at): SceneBubble => {
    const name = `bubble-${String(at)}`;
    return { record: name, label: `The bubble ${String(at)}`, center: { x: (at % side) * GAP, y: 1, z: Math.floor(at / side) * GAP }, radius: 0.8, content: { kind: "graph", id: name } };
  });
  return { bubbles, marks: graphMarks(found.marks) };
}

/** This function reads the pairs of a run. Each case must pass by itself, and the flip of each case must read beyond the limit. */
export function bubbleRead(pairs: Readonly<Record<string, readonly PairedTime[]>>): DrawRead {
  const cases = BUBBLE_CASES.flatMap((id): readonly GateCaseOutcome[] => {
    const one = Object.fromEntries(Object.entries(pairs).map(([pair, records]) => [pair, records.filter((record) => record.case === id)]));
    const times = (one[HEAD_ARM] ?? []).map(({ b }) => b);
    const known = times.length > 0 && times.every((ms) => Number.isFinite(ms));
    return [...drawRead(one, id).cases, { case: frameCase(id), outcome: !known ? "cannot decide" : Math.max(...times) <= STAGE_BUDGET.frame ? "within" : "beyond" }];
  });
  const whole = (arm: string): DrawRead["head"] => limitVerdict(pairs[arm] ?? [], pairs[AA_PAIR] ?? [], { limit: DRAW_LIMIT, aaFrom: "rounds" });
  return { head: whole(HEAD_ARM), flip: whole(FLIP_ARM), cases, gate: gateOf(cases) };
}

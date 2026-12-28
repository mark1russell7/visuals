/**
 * The read of the speed gate of the towers of edges. It times the work of one picture in the base build and in the build
 * of the pull request, each arm in a fresh child (`tower-step.ts` and `tower-step-child.ts`).
 *
 * The one case is `tower-200`: a run of 200 edges opens and closes, so each picture moves each window and each line.
 * The gate has the two claims of the gate of the bars (`bars-draw-gate.ts`), and one claim more:
 * - The slowest round of the head arm is in the frame time of a stage, `STAGE_BUDGET.frame`. The time has no graphics card in it.
 *   The count of the draw calls is a different gate: the test of the scene in `src/scenes/edge-tower.test.ts`.
 */
import { gateOf, type GateCaseOutcome, type PairedTime } from "@mark1russell7/rigor-bench";
import type { TowerData } from "../src/edge-tower/runs.ts";
import { STAGE_BUDGET } from "../src/stage/frame-budget.ts";
import { HEAD_ARM, drawRead, type DrawRead } from "./bars-draw-gate.ts";

export const TOWER_CASE = "tower-200";
/** The name of the case of the claim about the frame time. */
export const FRAME_CASE: string = `${TOWER_CASE} (frame of ${String(STAGE_BUDGET.frame)} ms)`;

/** The count of the edges of the run. */
export const TOWER_EDGES = 200;

/** This function gives the graph of the case: one run of `TOWER_EDGES` edges between two nodes. */
export const towerData = (): TowerData => ({ nodes: [{ id: "a" }, { id: "b" }], edges: Array.from({ length: TOWER_EDGES }, (_, id) => ({ id, source: "a", target: "b" })) });

/** This function reads the pairs of a run. */
export function towerRead(pairs: Readonly<Record<string, readonly PairedTime[]>>): DrawRead {
  const read = drawRead(pairs, TOWER_CASE);
  const times = (pairs[HEAD_ARM] ?? []).map(({ b }) => b);
  const known = times.length > 0 && times.every((ms) => Number.isFinite(ms));
  const frame: GateCaseOutcome = { case: FRAME_CASE, outcome: !known ? "cannot decide" : Math.max(...times) <= STAGE_BUDGET.frame ? "within" : "beyond" };
  const cases = [...read.cases, frame];
  return { ...read, cases, gate: gateOf(cases) };
}

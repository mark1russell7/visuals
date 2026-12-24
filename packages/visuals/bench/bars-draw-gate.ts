/**
 * The read of the speed gate of the bar chart. It times a draw of 1000 bars in the base build and in the build of the
 * pull request, each arm in a fresh child (`bars-draw.ts` and `bars-draw-child.ts`).
 *
 * The gate has two claims:
 * - The head arm takes at most `DRAW_LIMIT` times the time of the base arm. A head that is slower beyond it blocks.
 * - The flip arm, the head with each sample `FLIP_SLOW` times slower, reads beyond the limit. Else the run cannot see
 *   a draw that gets 2 times slower, and the read is a no read. A no read is not a pass.
 */
import { gateOf, limitRecordCases, limitVerdict, type Gate, type GateCaseOutcome, type GateRecordCase, type LimitVerdict, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import type { BarsData } from "../src/charts/bars-model.ts";

/** The one case of the gate: a draw of `DRAW_BARS` bars. */
export const DRAW_CASE = "bars-1000";

/** The count of the bars of a draw. */
export const DRAW_BARS = 1000;

/** The largest ratio of the head arm over the base arm that passes. A draw that gets 2 times slower is beyond it. */
export const DRAW_LIMIT = 1.5;

/** The slowdown of the flip arm. The gate must read it beyond the limit, so the run can see a draw that gets 2 times slower. */
export const FLIP_SLOW = 2;

/** The ids of the arms. */
export const BASE_ARM = "base";
export const HEAD_ARM = "head";
export const FLIP_ARM = "head-slow";

/** The id of the A/A pair of the base arm in a run of `freshRun`. */
export const AA_PAIR = `${BASE_ARM}~aa`;

/** This function gives the name of the case of the flip claim of a case. */
export const flipCase = (id: string): string => `${id} (flip ${String(FLIP_SLOW)}x)`;

/** The name of the case of the flip claim in the gate of the bars. */
export const FLIP_CASE: string = flipCase(DRAW_CASE);

/** This function gives the data of a draw: `DRAW_BARS` bars with seeded values, and one data set for each seed. */
export function drawData(seed: string): BarsData {
  const next = mulberry32(seedOf(seed));
  return { items: Array.from({ length: DRAW_BARS }, (_, at) => ({ name: `Step ${String(at + 1).padStart(4, "0")}`, value: Math.round(next() * 1000) / 10 })) };
}

/** The read of one run of the gate. */
export interface DrawRead {
  /** The limit verdict of the head arm over the base arm. */
  readonly head: LimitVerdict;
  /** The limit verdict of the flip arm over the base arm. */
  readonly flip: LimitVerdict;
  /** The case outcomes of the gate: the case of the head, and the flip case when the flip does not read beyond. */
  readonly cases: readonly GateCaseOutcome[];
  readonly gate: Gate;
}

/** This function reads the pairs of a run with one case. The A/A rounds of the base give the noise of each claim. */
export function drawRead(pairs: Readonly<Record<string, readonly PairedTime[]>>, id: string = DRAW_CASE): DrawRead {
  const aa = pairs[AA_PAIR] ?? [];
  const options = { limit: DRAW_LIMIT, aaFrom: "rounds" } as const;
  const head = limitVerdict(pairs[HEAD_ARM] ?? [], aa, options);
  const flip = limitVerdict(pairs[FLIP_ARM] ?? [], aa, options);
  const headCases: GateCaseOutcome[] = head.cases.length > 0 ? head.cases.map((each) => ({ case: each.case, outcome: each.outcome })) : [{ case: id, outcome: "cannot decide" }];
  const cases = flip.outcome === "beyond" ? headCases : [...headCases, { case: flipCase(id), outcome: "cannot decide" as const }];
  return { head, flip, cases, gate: gateOf(cases) };
}

/**
 * This function gives the cases of the gate record: each case of the gate, in its order. A case of the head has its ratio, the
 * interval and the limit. A flip case has no numbers. A number that is not finite stays out, because a record cannot hold it.
 */
export function recordCases(read: DrawRead): GateRecordCase[] {
  const measured = new Map(limitRecordCases(read.head).map((one) => [one.case, one]));
  return read.cases.map((one) => {
    const { value, low, high, limit, unit } = measured.get(one.case) ?? {};
    const numbers = Object.entries({ value, low, high, limit }).filter(([, number]) => Number.isFinite(number));
    return { case: one.case, outcome: one.outcome, ...Object.fromEntries(numbers), ...(unit !== undefined && { unit }) };
  });
}

/**
 * The read of the speed gate of the thread picture. It times `threadPicture` for a dense document in the base build and in
 * the build of the pull request, each arm in a fresh child (`thread-picture.ts` and `thread-picture-child.ts`).
 *
 * The gate has two claims for each case:
 * - The head arm takes at most `PICTURE_LIMIT` times the time of the base arm. A head that is slower beyond it blocks.
 * - The flip arm, the head with each sample `FLIP_SLOW` times slower, reads beyond the limit against the head. Else the
 *   run cannot see a picture that gets 2 times slower, and the case is a no read. A no read is not a pass. The flip is not
 *   read against the base, because the flip of a head that is faster than the base can be at the limit.
 *
 * The run also compares the nested view with the flat view at each size (`nestedReads`). That part is a report, not a gate.
 */
import { caseIntervals, gateLine, gateOf, gateRecord, gateRunPlace, limitRecordCases, limitVerdict, writeGateLine, writeGateRecord, writeGateVerdict, type Gate, type GateCaseOutcome, type GateRecordCase, type JobModel, type LimitVerdict, type PairedTime } from "@mark1russell7/rigor-bench";

/** The counts of the boxes of the documents. */
export const SIZES = [100, 200, 400, 800] as const;

/** The count of the boxes of the document of a push. */
export const PUSH_BOXES = 500;

/** The entry of the panel of a push. Its panel pushes a few boxes of one column, as most panels do. */
export const PUSH_OF = "e5-5";

/** The topics of one group of a document. A group has 25 boxes: its frame, 8 topics and 16 entries. */
export const TOPICS = 8;
const GROUP_BOXES = 25;

/** The work that a case times: a new nested picture, a new flat picture, the picture after a new grouping, or the picture after a panel pushes boxes. */
export const WORKS = ["nested", "flat", "regroup", "push"] as const;
export type Work = (typeof WORKS)[number];

/** One case of the gate. */
export interface PictureCase {
  readonly id: string;
  readonly work: Work;
  readonly boxes: number;
  /** The count of the groups of its document. */
  readonly groups: number;
}

/** The sizes of each work. The new grouping has the smallest and the largest size only, because its time follows the nested picture. */
const SIZES_OF: Readonly<Record<Work, readonly number[]>> = { nested: SIZES, flat: SIZES, regroup: [100, 800], push: [PUSH_BOXES] };

/** The cases of the gate. */
export const CASES: readonly PictureCase[] = WORKS.flatMap((work) => SIZES_OF[work].map((boxes) => ({ id: `${work}-${String(boxes)}`, work, boxes, groups: boxes / GROUP_BOXES })));

/** This function gives the case with the id `id`. An id that is not in `CASES` is an error. */
export function caseOf(id: string | undefined): PictureCase {
  const found = CASES.find((one) => one.id === id);
  if (found === undefined) throw new RangeError(`There is no case ${String(id)}. The cases are: ${CASES.map((one) => one.id).join(", ")}.`);
  return found;
}

/** The largest ratio of the head arm over the base arm that passes. A picture that gets 2 times slower is beyond it. */
export const PICTURE_LIMIT = 1.5;

/** The slowdown of the flip arm. */
export const FLIP_SLOW = 2;

/** The ids of the arms. */
export const BASE_ARM = "base";
export const HEAD_ARM = "head";
export const FLIP_ARM = "head-slow";

/** The id of the A/A pair of the base arm in a run of `freshRun`. */
export const AA_PAIR = `${BASE_ARM}~aa`;

/** The claim that the run prints before its first round. The report after the run tells if it is true. */
export const PREDICTION = "From 200 boxes, the nested picture takes less time than the flat picture of the same document.";

/** The smallest size that the prediction tells about. */
const PREDICTED_FROM = 200;

/** The records of a run, by the id of the pair. */
export type Pairs = Readonly<Record<string, readonly PairedTime[]>>;

/** The read of one run of the gate. */
export interface PictureRead {
  /** The limit verdict of the head arm over the base arm. */
  readonly head: LimitVerdict;
  /** The limit verdict of the flip arm over the head arm. */
  readonly flip: LimitVerdict;
  /** The outcomes of the gate: one for each case, and one more for each case where the flip does not read beyond. */
  readonly cases: readonly GateCaseOutcome[];
  readonly gate: Gate;
}

/** This function gives the name of the case of the flip claim in the gate. */
export const flipCase = (id: string): string => `${id} (flip ${String(FLIP_SLOW)}x)`;

/**
 * This function gives the times of the flip arm over the times of the head arm. The run pairs each arm with the base, so
 * the two times of a record come from the same round of two pairs. A round that one of the pairs does not have is left out.
 */
function flipOverHead(pairs: Pairs): PairedTime[] {
  const keyOf = (record: PairedTime): string => JSON.stringify([record.case, record.round]);
  const head = new Map((pairs[HEAD_ARM] ?? []).map((record) => [keyOf(record), record.b]));
  return (pairs[FLIP_ARM] ?? []).flatMap((record): PairedTime[] => {
    const a = head.get(keyOf(record));
    return a === undefined ? [] : [{ case: record.case, round: record.round, first: record.first, a, b: record.b }];
  });
}

/** This function reads the pairs of a run. The A/A rounds of the base give the noise of each claim. A case with no record cannot decide. */
export function pictureRead(pairs: Pairs): PictureRead {
  const aa = pairs[AA_PAIR] ?? [];
  const options = { limit: PICTURE_LIMIT, aaFrom: "rounds" } as const;
  const head = limitVerdict(pairs[HEAD_ARM] ?? [], aa, options);
  const flip = limitVerdict(flipOverHead(pairs), aa, options);
  const outcomeOf = (verdict: LimitVerdict, id: string): GateCaseOutcome["outcome"] => verdict.cases.find((one) => one.case === id)?.outcome ?? "cannot decide";
  const cases = CASES.flatMap(({ id }): GateCaseOutcome[] => [
    { case: id, outcome: outcomeOf(head, id) },
    ...(outcomeOf(flip, id) === "beyond" ? [] : [{ case: flipCase(id), outcome: "cannot decide" as const }]),
  ]);
  return { head, flip, cases, gate: gateOf(cases) };
}

/**
 * This function gives the rounds of the second read, or undefined when the first read is the verdict.
 *
 * Only a no read has a second read, and that read has two times the rounds. A failure stays a failure. A second no read
 * is not a pass.
 */
export function secondRounds(outcome: PictureRead["gate"]["outcome"], rounds: number): number | undefined {
  return outcome === "no read" ? rounds * 2 : undefined;
}

/**
 * This function gives the cases of the gate record: each case of the gate, in its order. A case of the head has its ratio, the
 * interval and the limit. A flip case has no numbers. A number that is not finite stays out, because a record cannot hold it.
 */
export function recordCases(read: PictureRead): GateRecordCase[] {
  const measured = new Map(limitRecordCases(read.head).map((one) => [one.case, one]));
  return read.cases.map((one) => {
    const { value, low, high, limit, unit } = measured.get(one.case) ?? {};
    const numbers = Object.entries({ value, low, high, limit }).filter(([, number]) => Number.isFinite(number));
    return { case: one.case, outcome: one.outcome, ...Object.fromEntries(numbers), ...(unit !== undefined && { unit }) };
  });
}

/**
 * This function writes the read of the gate: its line, its verdict and its gate record. A pass gives no line, but it gives a
 * record. The record goes into the folder `GATE_RECORD_DIR`. Without that folder, the function writes no record.
 */
export function writeRead(read: PictureRead, models: readonly JobModel[]): void {
  const title = "The speed gate of the thread picture";
  writeGateLine(gateLine(read.cases, { title, enforced: true, reason: read.gate.reason, models }));
  writeGateVerdict(read.gate.outcome);
  writeGateRecord(gateRecord({ gate: "thread-picture", title, enforced: true, at: new Date(), ...gateRunPlace(process.env), cases: recordCases(read) }));
}

/** The time of the nested picture over the time of the flat picture at one size, with the interval of its median. */
export interface NestedRead {
  readonly boxes: number;
  readonly ratio: number;
  readonly low: number;
  readonly high: number;
  /** `true` when the interval agrees with the prediction, `false` when it is against it, and `undefined` when it does not decide or when the prediction does not tell about the size. */
  readonly holds: boolean | undefined;
}

/**
 * This function compares the two views at each size, from the times of the head arm in the pair of the head.
 * The two times of a record come from the same round, so a change of the load of the computer between the rounds stays out.
 */
export function nestedReads(pairs: Pairs): NestedRead[] {
  const head = pairs[HEAD_ARM] ?? [];
  const timesOf = (work: Work, boxes: number): Map<number, PairedTime> => new Map(head.filter((record) => record.case === `${work}-${String(boxes)}`).map((record) => [record.round, record]));
  return SIZES.flatMap((boxes): NestedRead[] => {
    const flat = timesOf("flat", boxes);
    const records = [...timesOf("nested", boxes).values()].flatMap((nested): PairedTime[] => {
      const other = flat.get(nested.round);
      return other === undefined ? [] : [{ case: String(boxes), round: nested.round, first: nested.first, a: other.b, b: nested.b }];
    });
    const [read] = records.length === 0 ? [] : caseIntervals(records);
    if (read === undefined) return [];
    const { ratio, low, high } = read;
    const holds = boxes < PREDICTED_FROM ? undefined : high < 1 ? true : low > 1 ? false : undefined;
    return [{ boxes, ratio, low, high, holds }];
  });
}

/** This function gives the lines of the report of `nestedReads`. */
export function nestedLines(reads: readonly NestedRead[]): string[] {
  if (reads.length === 0) return ["The run has no times of the two views."];
  return reads.map(({ boxes, ratio, low, high, holds }) => {
    const word = boxes < PREDICTED_FROM ? "no prediction" : holds === undefined ? "the run cannot decide" : holds ? "as predicted" : "against the prediction";
    return `${String(boxes)} boxes: nested / flat ${ratio.toFixed(2)} [${low.toFixed(2)}, ${high.toFixed(2)}], ${word}.`;
  });
}

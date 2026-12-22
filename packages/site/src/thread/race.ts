import { checkProperties, curveAgreement, falseJoins, routePairCrossings } from "@mark1russell7/highways";
import type { LineStrategy } from "./lines.ts";
import { lineGround, type ThreadPicture } from "./picture.ts";
import { routeCurves } from "./route.ts";

/** The measures of the lines of one picture. A lower value is better for each of them. */
export interface LineMeasures {
  /** The share of the ink where lines of different bundles read as one line, from 0 to 1. The lines to one top box are one bundle. */
  readonly falseJoins: number;
  /** The length of the drawn legs, in units of the picture. A leg that several lines share counts one time. */
  readonly ink: number;
  /** The count of the crossings of two lines. */
  readonly crossings: number;
  /** The share of the shared runs where the curves of one bundle show as more than one line, from 0 to 1. */
  readonly apart: number;
}

/** The lines of one strategy on one picture: the measures, and the count of the broken hard rules. */
export interface LineRead extends LineMeasures {
  /** The count of the broken hard rules of `highways`. A line through a box breaks a rule. */
  readonly broken: number;
}

/** This function gives the measures of the lines as a short text for a person, for example `Mixed lines 13 %, 19 crossings, split trunks 1 %`. */
export function linesText(read: LineRead): string {
  const percent = (share: number): string => `${String(Math.round(share * 100))} %`;
  return `Mixed lines ${percent(read.falseJoins)}, ${String(read.crossings)} ${read.crossings === 1 ? "crossing" : "crossings"}, split trunks ${percent(read.apart)}${read.broken === 0 ? "" : `, ${String(read.broken)} through a box`}`;
}

/** The measures of a race, in the order of a table. */
export const LINE_MEASURES = ["falseJoins", "ink", "crossings", "apart"] as const satisfies readonly (keyof LineMeasures)[];

/** One row of the result of a race. */
export interface RaceRow {
  readonly strategy: LineStrategy;
  /** The mean over each board and each measure, from 0 to 1. A lower score is better. */
  readonly score: number;
  /** The mean over the boards, for each measure. A value on a board is its share of the largest value of the race on that board. */
  readonly parts: LineMeasures;
  /** The measures on each board, in the order of the boards. */
  readonly boards: readonly LineRead[];
}

/** The result of a race. */
export interface Race {
  /** The strategies that keep the hard rules on each board. The best strategy is first. */
  readonly rows: readonly RaceRow[];
  /** The strategies that break a hard rule on a board, for example with a line through a box. They have no score. */
  readonly out: readonly LineStrategy[];
}

/** This function makes the reader of the lines of one picture. It routes one time for each router, so a race of many curves costs one route. */
function lineReader(thread: ThreadPicture): (strategy: LineStrategy) => LineRead {
  const { boxes, edges } = lineGround(thread);
  const routed = new Map<string, { readonly base: Omit<LineRead, "apart">; readonly apart: (curve: LineStrategy["curve"]) => number }>();
  const read = (router: string): { readonly base: Omit<LineRead, "apart">; readonly apart: (curve: LineStrategy["curve"]) => number } => {
    const lines = routeCurves(thread.plain.id, boxes, edges, { router, bundle: true });
    if (lines === undefined) return { base: { falseJoins: 0, ink: 0, crossings: 0, broken: 0 }, apart: () => 0 };
    const { graph, result } = lines;
    const joins = falseJoins(graph, result.routes);
    return {
      base: { falseJoins: joins.share, ink: joins.ink, crossings: routePairCrossings(result.routes).pairs, broken: checkProperties(graph, result, Number.POSITIVE_INFINITY).length },
      apart: (curve) => {
        const curves = lines.curves(curve);
        return curveAgreement(result.routes, (route) => curves.get(route.edge) ?? []).share;
      },
    };
  };
  return ({ router, curve }) => {
    const known = routed.get(router) ?? read(router);
    routed.set(router, known);
    return { ...known.base, apart: known.apart(curve) };
  };
}

/**
 * This function measures the lines that a strategy gives a picture. The boxes keep their places, so only the lines differ.
 * It reads the main lines. A proposal has its own router, and a panel has its own line.
 */
export function measureLines(thread: ThreadPicture, strategy: LineStrategy): LineRead {
  return lineReader(thread)(strategy);
}

/** This function gives the mean of a list with one value or more. */
const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * This function runs a race of line strategies on some pictures: each strategy routes each picture, and the measures give its rank.
 *
 * - A strategy that breaks a hard rule on a picture is out. Thus a strategy cannot win with lines through the boxes.
 * - The score is the mean over the pictures and the measures of `LINE_MEASURES`. Each value is a share of the largest value on its picture.
 *   Thus a score has no unit, and the length of the ink does not hide the other measures.
 * - A rank is not in the score. The rank of a router changes when the list has more curves of a different router.
 * - Two strategies with one score stay in the order of the caller.
 */
export function raceLines(pictures: readonly ThreadPicture[], strategies: readonly LineStrategy[]): Race {
  const readers = pictures.map(lineReader);
  const reads = strategies.map((strategy) => ({ strategy, boards: readers.map((read) => read(strategy)) }));
  const kept = reads.filter(({ boards }) => boards.every((board) => board.broken === 0));
  const out = reads.filter((read) => !kept.includes(read)).map(({ strategy }) => strategy);
  if (pictures.length === 0) return { rows: [], out };
  const most = pictures.map((_, board): LineMeasures => {
    const top = (measure: keyof LineMeasures): number => Math.max(...kept.map(({ boards }) => boards[board]?.[measure] ?? 0));
    return { falseJoins: top("falseJoins"), ink: top("ink"), crossings: top("crossings"), apart: top("apart") };
  });
  const rows = kept.map(({ strategy, boards }): RaceRow => {
    // A measure that is 0 for each strategy tells nothing, so its part is 0.
    const part = (measure: keyof LineMeasures): number => mean(boards.map((read, board) => (read[measure] === 0 ? 0 : read[measure] / (most[board]?.[measure] ?? 1))));
    const parts: LineMeasures = { falseJoins: part("falseJoins"), ink: part("ink"), crossings: part("crossings"), apart: part("apart") };
    return { strategy, score: mean(LINE_MEASURES.map((measure) => parts[measure])), parts, boards };
  });
  return { rows: rows.sort((a, b) => a.score - b.score), out };
}

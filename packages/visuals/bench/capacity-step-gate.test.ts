import { firstArm, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { checkCapacity } from "../src/capacity/check.ts";
import { beltPlaces } from "../src/capacity/model.ts";
import { AA_PAIR, FLIP_ARM, HEAD_ARM, flipCase } from "./bars-draw-gate.ts";
import { BELT_CASE, BELT_ITEMS, BLOCKS, BLOCKS_CASE, STEP_CASES, stepMarks, stepRead } from "./capacity-step-gate.ts";

const ROUNDS = 8;

/** This function gives the records of one pair: a base of 2 ms and a candidate of `ratio` times it, with a seeded noise of 3 % or less. */
const pair = (name: string, ratios: Readonly<Record<string, number>>): PairedTime[] =>
  STEP_CASES.flatMap((id) => {
    const next = mulberry32(seedOf(`${name} ${id}`));
    const noise = (): number => 1 + (next() - 0.5) * 0.06;
    return Array.from({ length: ROUNDS }, (_, round) => ({ case: id, round, first: firstArm(round, 0), a: 2 * noise(), b: 2 * (ratios[id] ?? 1) * noise() }));
  });
const both = (ratio: number): Readonly<Record<string, number>> => ({ [BELT_CASE]: ratio, [BLOCKS_CASE]: ratio });
const run = (head: Readonly<Record<string, number>>, flip: Readonly<Record<string, number>>): Record<string, PairedTime[]> => ({ [AA_PAIR]: pair("aa", both(1)), [HEAD_ARM]: pair("head", head), [FLIP_ARM]: pair("flip", flip) });

describe("the speed gate of a picture of the capacity marks", () => {
  it("passes a head with the time of the base", () => {
    expect(stepRead(run(both(1), both(2))).gate.outcome).toBe("pass");
  });

  it.each(STEP_CASES)("blocks a head with a picture of %s that is 2 times slower", (id) => {
    const { gate } = stepRead(run({ [id]: 2 }, both(4)));
    expect([gate.outcome, gate.blocks]).toEqual(["block", [id]]);
  });

  it.each(STEP_CASES)("gives no read when the flip of %s does not read beyond the limit", (id) => {
    const read = stepRead(run(both(1), { ...both(2), [id]: 1 }));
    expect(read.gate.outcome).toBe("no read");
    expect(read.cases).toContainEqual({ case: flipCase(id), outcome: "cannot decide" });
  });

  it("gives no read for a run with no records", () => {
    expect(stepRead({}).gate.outcome).toBe("no read");
  });
});

describe("stepMarks", () => {
  it("gives a belt with each item on it for the full run, and the blocks", () => {
    const [belt] = stepMarks(BELT_CASE);
    if (belt?.type !== "belt") throw new Error("the case has no belt");
    expect([beltPlaces(belt, 0).length, beltPlaces(belt, 100).length]).toEqual([BELT_ITEMS, BELT_ITEMS]);
    expect(stepMarks(BLOCKS_CASE)).toHaveLength(BLOCKS);
    for (const id of STEP_CASES) expect(checkCapacity(stepMarks(id))).toEqual([]);
    expect(() => stepMarks("other")).toThrow(RangeError);
  });
});

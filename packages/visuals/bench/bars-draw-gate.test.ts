import { firstArm, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { AA_PAIR, DRAW_BARS, DRAW_CASE, FLIP_ARM, FLIP_CASE, HEAD_ARM, drawData, drawRead } from "./bars-draw-gate.ts";

const ROUNDS = 8;

/** This function gives the records of one pair: a base of 10 ms and a candidate of `ratio` times it, with a seeded noise of 3 % or less. */
function pair(name: string, ratio: number): PairedTime[] {
  const next = mulberry32(seedOf(name));
  const noise = (): number => 1 + (next() - 0.5) * 0.06;
  return Array.from({ length: ROUNDS }, (_, round) => ({ case: DRAW_CASE, round, first: firstArm(round, 0), a: 10 * noise(), b: 10 * ratio * noise() }));
}

/** This function gives the pairs of a run with a head of `head` times the base and a flip of `flip` times the base. */
const run = (head: number, flip: number): Record<string, PairedTime[]> => ({ [AA_PAIR]: pair("aa", 1), [HEAD_ARM]: pair("head", head), [FLIP_ARM]: pair("flip", flip) });

describe("the speed gate of a draw of bars", () => {
  it("passes a head with the time of the base", () => {
    const read = drawRead(run(1, 2));
    expect(read.flip.outcome).toBe("beyond");
    expect(read.gate.outcome).toBe("pass");
  });

  it("blocks a head that draws 2 times slower than the base", () => {
    const read = drawRead(run(2, 4));
    expect(read.head.outcome).toBe("beyond");
    expect(read.gate.outcome).toBe("block");
    expect(read.gate.blocks).toEqual([DRAW_CASE]);
  });

  it("gives no read when the flip arm does not read beyond the limit", () => {
    const read = drawRead(run(1, 1));
    expect(read.gate.outcome).toBe("no read");
    expect(read.cases).toContainEqual({ case: FLIP_CASE, outcome: "cannot decide" });
  });

  it("gives no read for a run with no records", () => {
    expect(drawRead({}).gate.outcome).toBe("no read");
  });
});

describe("drawData", () => {
  it("gives the same 1000 bars for one seed, with different names", () => {
    const data = drawData("one");
    expect(data.items).toHaveLength(DRAW_BARS);
    expect(new Set(data.items.map((item) => item.name)).size).toBe(DRAW_BARS);
    expect(drawData("one")).toEqual(data);
    expect(drawData("two")).not.toEqual(data);
  });
});

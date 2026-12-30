import { firstArm, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { STAGE_BUDGET } from "../src/stage/frame-budget.ts";
import { readGate } from "./arms.ts";
import { AA_PAIR, FLIP_ARM, HEAD_ARM, flipCase, recordCases } from "./bars-draw-gate.ts";
import { BUBBLE_CASES, SMALL_MARKS, bubbleCase, bubbleRead, frameCase } from "./bubble-step-gate.ts";

const ROUNDS = 8;
const SLOW_CASE = "bubbles-100";

/** This function gives the records of one pair: a base of `ms` and a candidate of `ratioOf` times it, with a seeded noise of 3 % or less. */
const pair = (name: string, ratioOf: (id: string) => number, ms: number): PairedTime[] =>
  BUBBLE_CASES.flatMap((id) => {
    const next = mulberry32(seedOf(`${name} ${id}`));
    const noise = (): number => 1 + (next() - 0.5) * 0.06;
    return Array.from({ length: ROUNDS }, (_, round) => ({ case: id, round, first: firstArm(round, 0), a: ms * noise(), b: ms * ratioOf(id) * noise() }));
  });
const run = (head: (id: string) => number, flip = 2, ms = 1): Record<string, PairedTime[]> => ({ [AA_PAIR]: pair("aa", () => 1, ms), [HEAD_ARM]: pair("head", head, ms), [FLIP_ARM]: pair("flip", () => flip, ms) });

describe("the speed gate of the bubbles", () => {
  it("passes a head with the time of the base", () => {
    expect(bubbleRead(run(() => 1)).gate.outcome).toBe("pass");
  });

  it("blocks a head that is 2 times slower in one case, and names that case", () => {
    const { gate } = bubbleRead(run((id) => (id === SLOW_CASE ? 2 : 1)));
    expect([gate.outcome, gate.blocks]).toEqual(["block", [SLOW_CASE]]);
  });

  it("blocks each picture that is longer than the frame of a stage, also when the base has the same time", () => {
    const { gate } = bubbleRead(run(() => 1, 2, STAGE_BUDGET.frame * 1.2));
    expect([gate.outcome, gate.blocks]).toEqual(["block", BUBBLE_CASES.map(frameCase)]);
  });

  it("gives no read for a flip that the run cannot see, and for a run with no records", () => {
    const read = bubbleRead(run(() => 1, 1));
    expect([read.gate.outcome, read.cases.map((one) => one.case)]).toEqual(["no read", BUBBLE_CASES.flatMap((id) => [id, flipCase(id), frameCase(id)])]);
    expect(bubbleRead({}).gate.outcome).toBe("no read");
    expect(recordCases(bubbleRead({})).map(({ case: name }) => name)).toContain(frameCase("marks-1000"));
  });

  it("gives a second read with two times the rounds only to a no read, and the second read is the verdict", async () => {
    const [pass, block, none] = [run(() => 1), run(() => 2), run(() => 1, 1)];
    const env = { cpu: "a", cores: 1, os: "linux", arch: "x64", node: "24" };
    /** This function reads the gate over some runs, one for each start. It gives the rounds of each start and the outcome. */
    const readOf = async (...runs: Record<string, PairedTime[]>[]): Promise<[number[], string]> => {
      const starts: number[] = [];
      const { read } = await readGate({ read: bubbleRead }, ROUNDS, async (rounds) => ({ env, pairs: runs[starts.push(rounds) - 1] ?? {} }), () => {});
      return [starts, read.gate.outcome];
    };
    expect(await readOf(pass)).toEqual([[ROUNDS], "pass"]);
    expect(await readOf(block, pass)).toEqual([[ROUNDS], "block"]);
    expect(await readOf(none, pass)).toEqual([[ROUNDS, 2 * ROUNDS], "pass"]);
    expect(await readOf(none, block)).toEqual([[ROUNDS, 2 * ROUNDS], "block"]);
    expect(await readOf(none, none)).toEqual([[ROUNDS, 2 * ROUNDS], "no read"]);
  });

  it("has 1, 10 and 100 bubbles, and one bubble with 1000 marks", () => {
    const counts = BUBBLE_CASES.map((id) => [bubbleCase(id).bubbles.length, bubbleCase(id).marks.length]);
    expect(counts).toEqual([[1, SMALL_MARKS], [10, SMALL_MARKS], [100, SMALL_MARKS], [1, 1000]]);
    const names = bubbleCase("marks-1000").marks.map(({ record }) => record);
    expect(new Set(names).size).toBe(names.length);
    expect(() => bubbleCase("bubbles-3")).toThrow("bubbles-3 is not a case of the gate");
  });
});

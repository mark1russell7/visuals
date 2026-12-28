import { firstArm, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { towerSceneOf } from "../src/edge-tower/layout.ts";
import { STAGE_BUDGET } from "../src/stage/frame-budget.ts";
import { AA_PAIR, FLIP_ARM, HEAD_ARM, flipCase, recordCases } from "./bars-draw-gate.ts";
import { FRAME_CASE, TOWER_CASE, TOWER_EDGES, towerData, towerRead } from "./tower-step-gate.ts";

const ROUNDS = 8;

/** This function gives the records of one pair: a base of `ms` and a candidate of `ratio` times it, with a seeded noise of 3 % or less. */
const pair = (name: string, ratio: number, ms: number): PairedTime[] => {
  const next = mulberry32(seedOf(name));
  const noise = (): number => 1 + (next() - 0.5) * 0.06;
  return Array.from({ length: ROUNDS }, (_, round) => ({ case: TOWER_CASE, round, first: firstArm(round, 0), a: ms * noise(), b: ms * ratio * noise() }));
};
const run = (head: number, flip = 2, ms = 1): Record<string, PairedTime[]> => ({ [AA_PAIR]: pair("aa", 1, ms), [HEAD_ARM]: pair("head", head, ms), [FLIP_ARM]: pair("flip", flip, ms) });

describe("the speed gate of the towers", () => {
  it("passes a head with the time of the base", () => {
    expect(towerRead(run(1)).gate.outcome).toBe("pass");
  });

  it("blocks a head that is 2 times slower", () => {
    const { gate } = towerRead(run(2, 4));
    expect([gate.outcome, gate.blocks]).toEqual(["block", [TOWER_CASE]]);
  });

  it("blocks a picture that is longer than the frame of a stage, also when the base has the same time", () => {
    const { gate } = towerRead(run(1, 2, STAGE_BUDGET.frame * 1.2));
    expect([gate.outcome, gate.blocks]).toEqual(["block", [FRAME_CASE]]);
  });

  it("gives no read for a flip that the run cannot see, and for a run with no records", () => {
    const read = towerRead(run(1, 1));
    expect([read.gate.outcome, read.cases.map((one) => one.case)]).toEqual(["no read", [TOWER_CASE, flipCase(TOWER_CASE), FRAME_CASE]]);
    expect(towerRead({}).gate.outcome).toBe("no read");
    expect(recordCases(towerRead({})).map(({ case: name }) => name)).toContain(FRAME_CASE);
  });

  it("has one run with 200 edges", () => {
    expect(towerSceneOf(towerData()).scene?.runs.map(({ edges }) => edges.length)).toEqual([TOWER_EDGES]);
  });
});

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { firstArm, readGateRecord, type PairedTime } from "@mark1russell7/rigor-bench";
import { mulberry32, seedOf } from "@mark1russell7/rigor-generators";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeAdvance } from "../src/thread/advance.test-util.ts";
import { denseSample } from "../src/thread/dense.test-util.ts";
import { withPanels } from "../src/thread/panel.test-util.ts";
import { threadPicture } from "../src/thread/picture.ts";
import { AA_PAIR, CASES, caseOf, FLIP_ARM, flipCase, HEAD_ARM, nestedLines, nestedReads, pictureRead, PUSH_BOXES, PUSH_OF, recordCases, secondRounds, TOPICS, writeRead, type PictureCase } from "./thread-picture-gate.ts";

const ROUNDS = 8;

/** This function gives the records of one pair: a base of 10 ms and a candidate of `ratioOf` times it for each case, with a seeded noise of 3 % or less. */
function pair(name: string, ratioOf: (one: PictureCase) => number): PairedTime[] {
  const next = mulberry32(seedOf(name));
  const noise = (): number => 1 + (next() - 0.5) * 0.06;
  return CASES.flatMap((one, at) => Array.from({ length: ROUNDS }, (_, round) => ({ case: one.id, round, first: firstArm(round, at), a: 10 * noise(), b: 10 * ratioOf(one) * noise() })));
}

/** This function gives the pairs of a run. */
const run = (head: (one: PictureCase) => number, flip: (one: PictureCase) => number): Record<string, PairedTime[]> => ({ [AA_PAIR]: pair("aa", () => 1), [HEAD_ARM]: pair("head", head), [FLIP_ARM]: pair("flip", flip) });

describe("the cases of the speed gate of the thread picture", () => {
  it("has a document with the count of the boxes of its name", () => {
    for (const one of CASES) expect(denseSample(one.groups, TOPICS).boxes, one.id).toHaveLength(one.boxes);
    expect(CASES.map((one) => one.id)).toContain("regroup-800");
  });

  it("has a push that moves some boxes and gives a new route to a small part of the lines", () => {
    const document = denseSample(caseOf(`push-${String(PUSH_BOXES)}`).groups, TOPICS);
    const shown = threadPicture(document, fakeAdvance);
    const next = threadPicture(withPanels(document, PUSH_OF), fakeAdvance, { keep: shown });
    const pushed = document.boxes.filter((box) => next.places.get(box.id)?.x !== shown.places.get(box.id)?.x || next.places.get(box.id)?.y !== shown.places.get(box.id)?.y);
    expect(pushed.length).toBeGreaterThan(10);
    const again = shown.picture.routes.filter((route, at) => route !== next.picture.routes[at]);
    expect(again.length).toBeGreaterThan(0);
    expect(again.length).toBeLessThan(shown.picture.routes.length / 4);
  });

  it("refuses a case that it does not have", () => {
    expect(caseOf("flat-200")).toEqual({ id: "flat-200", work: "flat", boxes: 200, groups: 8 });
    expect(() => caseOf("flat-300")).toThrow(/There is no case flat-300/);
    expect(() => caseOf(undefined)).toThrow(RangeError);
  });
});

describe("the speed gate of the thread picture", () => {
  it("passes a head with the time of the base", () => {
    expect(pictureRead(run(() => 1, () => 2)).gate.outcome).toBe("pass");
  });

  it("blocks a head with one case that is 2 times slower, and names the case", () => {
    const { gate } = pictureRead(run((one) => (one.id === "nested-800" ? 2 : 1), (one) => (one.id === "nested-800" ? 4 : 2)));
    expect(gate.outcome).toBe("block");
    expect(gate.blocks).toEqual(["nested-800"]);
  });

  it("gives no read when the flip of one case does not read beyond the limit", () => {
    const { gate } = pictureRead(run(() => 1, (one) => (one.id === "flat-100" ? 1 : 2)));
    expect(gate.outcome).toBe("no read");
    expect(gate.noRead).toEqual([flipCase("flat-100")]);
  });

  it("passes a head with a case that is faster than the base, because the flip is 2 times slower than the head", () => {
    // The flip of this case has 1.5 times the time of the base. That is at the limit, so a read against the base does not decide.
    const { gate } = pictureRead(run((one) => (one.id === "regroup-800" ? 0.75 : 1), (one) => (one.id === "regroup-800" ? 1.5 : 2)));
    expect(gate.noRead).toEqual([]);
    expect(gate.outcome).toBe("pass");
  });

  it("gives no read when the flip has the time of a head that is slower than the base", () => {
    const { gate } = pictureRead(run((one) => (one.id === "flat-200" ? 2 : 1), () => 2));
    expect(gate.blocks).toEqual(["flat-200"]);
    expect(gate.noRead).toEqual([flipCase("flat-200")]);
  });

  it("gives no read for a case that the run skipped, and for a run with no records", () => {
    const pairs = run(() => 1, () => 2);
    const short = Object.fromEntries(Object.entries(pairs).map(([id, records]) => [id, records.filter((record) => record.case !== "regroup-800")]));
    expect(pictureRead(short).gate.noRead).toContain("regroup-800");
    expect(pictureRead({}).gate.outcome).toBe("no read");
  });
});

describe("the report of the nested view against the flat view", () => {
  it("reads the ratio of each size from the times of one round, and tells about the prediction", () => {
    const factor: Readonly<Record<number, number>> = { 100: 2, 200: 0.5, 400: 1, 800: 3 };
    const reads = nestedReads(run((one) => (one.work === "nested" ? factor[one.boxes]! : 1), () => 2));
    expect(reads.map((read) => read.boxes)).toEqual([100, 200, 400, 800]);
    expect(reads.map((read) => read.holds)).toEqual([undefined, true, undefined, false]);
    expect(reads[1]?.ratio).toBeCloseTo(0.5, 1);
    const lines = nestedLines(reads);
    expect(lines[0]).toContain("no prediction");
    expect(lines[1]).toContain("as predicted");
    expect(lines[2]).toContain("the run cannot decide");
    expect(lines[3]).toContain("against the prediction");
  });

  it("tells that a run has no times", () => {
    expect(nestedReads({})).toEqual([]);
    expect(nestedLines([])).toEqual(["The run has no times of the two views."]);
  });
});

describe("the gate record", () => {
  const folder = mkdtempSync(join(tmpdir(), "gate-record-"));
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  it("is written for a pass, with the ratio, the interval and the limit of each case", () => {
    for (const name of ["GITHUB_OUTPUT", "GITHUB_STEP_SUMMARY"]) vi.stubEnv(name, undefined);
    vi.stubEnv("GATE_RECORD_DIR", folder);
    writeRead(pictureRead(run(() => 1, () => 2)), []);
    const kept = readGateRecord(JSON.parse(readFileSync(join(folder, "thread-picture.json"), "utf8")));
    expect([kept.gate, kept.outcome, kept.enforced, kept.cases.length]).toEqual(["thread-picture", "pass", true, CASES.length]);
    for (const one of kept.cases) {
      expect(one).toMatchObject({ outcome: "within", limit: 1.5, unit: "ratio" });
      expect(one.high).toBeLessThan(1.5);
    }
  });

  it("names the case that blocks and the flip that the run cannot see, with no numbers for the flip", () => {
    const cases = recordCases(pictureRead(run((one) => (one.id === "flat-200" ? 2 : 1), () => 2)));
    expect(cases.filter((one) => one.outcome !== "within").map((one) => one.case)).toEqual(["flat-200", flipCase("flat-200")]);
    expect(cases.find((one) => one.case === flipCase("flat-200"))).toEqual({ case: flipCase("flat-200"), outcome: "cannot decide" });
  });

  it("gives a second read only to a no read, and the second read has two times the rounds", () => {
    const same = (): number => 1;
    const slow = (): number => 2;
    expect(secondRounds(pictureRead(run(same, slow)).gate.outcome, ROUNDS)).toBeUndefined();
    expect(secondRounds(pictureRead(run(slow, slow)).gate.outcome, ROUNDS)).toBeUndefined();
    expect(secondRounds(pictureRead(run(same, same)).gate.outcome, ROUNDS)).toBe(2 * ROUNDS);
  });
});

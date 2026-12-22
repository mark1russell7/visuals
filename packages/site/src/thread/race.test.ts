import { ROUTERS } from "@mark1russell7/highways";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { denseSample } from "./dense.test-util.ts";
import { isLinked, type ThreadDocument } from "./document.ts";
import { DEFAULT_LINES, LINE_CURVES, LINE_ROUTERS, type LineStrategy } from "./lines.ts";
import { threadPicture, type ThreadPicture } from "./picture.ts";
import { linesText, measureLines, raceLines } from "./race.ts";
import { DEMO_FIELDS, demoValue, regroup } from "./regroup.ts";
import { sampleThread } from "./sample.ts";

/** This function gives the pictures of a race: a sample in its topics and in the groups of each field, and a dense board. */
const boardsOf = (sample: ThreadDocument): ThreadPicture[] =>
  [sample, ...DEMO_FIELDS.map((field) => regroup(sample, field, (box) => demoValue(box, field))), denseSample(3, 6)].map((document) => threadPicture(document, fakeAdvance));

const SAMPLE = sampleThread();

/** The boards of the race. They have no line of a linked topic: that one line puts two routers at nearly the same score. */
const BOARDS = boardsOf({ ...SAMPLE, edges: (SAMPLE.edges ?? []).filter((edge) => !isLinked(edge)) });

/** Each router of a list with each curve. The curve `straight` has no turn, so it is no curve of a race. */
const each = (routers: readonly string[]): LineStrategy[] => routers.flatMap((router) => LINE_CURVES.filter((curve) => curve !== "straight").map((curve) => ({ router, curve })));

describe("raceLines", () => {
  const race = raceLines(BOARDS, each(ROUTERS.map(({ name }) => name)));

  it("has the default lines as the winner among the built-in routers", () => {
    expect(race.rows[0]?.strategy).toEqual(DEFAULT_LINES);
  });

  it("has the default lines near the winner with the line of a linked topic too", () => {
    const { rows } = raceLines(boardsOf(SAMPLE), each(ROUTERS.map(({ name }) => name)));
    const own = rows.find(({ strategy }) => strategy.router === DEFAULT_LINES.router && strategy.curve === DEFAULT_LINES.curve);
    expect((own?.score ?? 1) - (rows[0]?.score ?? 0)).toBeLessThan(0.01);
  });

  it("gives no score to a router with lines through the boxes", () => {
    expect(new Set(race.out.map(({ router }) => router))).toEqual(new Set(["straight", "plugs"]));
  });

  it("orders the rows by the score", () => {
    const scores = race.rows.map(({ score }) => score);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    expect(race.rows).toHaveLength((ROUTERS.length - 2) * 5);
  });

  it("gives equal strategies one score, in the order of the caller", () => {
    const { rows } = raceLines(BOARDS.slice(0, 1), [DEFAULT_LINES, { ...DEFAULT_LINES }]);
    expect(rows.map(({ score }) => score)).toEqual([1, 1]);
    expect(rows[0]?.strategy).toBe(DEFAULT_LINES);
  });

  it("keeps the score of a strategy when the list has it two times", () => {
    const list = [DEFAULT_LINES, { ...DEFAULT_LINES, curve: "spline" as const }];
    const score = (strategies: readonly LineStrategy[]): number | undefined => raceLines(BOARDS, strategies).rows.find(({ strategy }) => strategy === DEFAULT_LINES)?.score;
    expect(score([...list, { ...DEFAULT_LINES, curve: "spline" }])).toBe(score(list));
  });

  it("puts the default curve far before a spline on a board with many lines too", () => {
    const { rows } = raceLines([threadPicture(denseSample(4, 10), fakeAdvance)], each(ROUTERS.map(({ name }) => name)));
    const scoreOf = (router: string, curve: string): number => rows.find(({ strategy }) => strategy.router === router && strategy.curve === curve)?.score ?? Number.NaN;
    expect(scoreOf("shared", "smooth")).toBeLessThan(scoreOf("shared", "spline") - 0.05);
    // On this board, the router that joins the lines of all targets has a lower score. The default is near it.
    expect(rows[0]?.strategy.router).toBe("shared-all");
    expect(scoreOf("shared", "smooth") - (rows[0]?.score ?? 0)).toBeLessThan(0.2);
  });

  it("gives no row for no picture", () => {
    expect(raceLines([], [DEFAULT_LINES])).toEqual({ rows: [], out: [] });
  });
});

describe("the lines of a thread picture", () => {
  it("go through no box with each router that goes around the boxes", () => {
    for (const { name } of LINE_ROUTERS.filter(({ name: router }) => router !== "straight" && router !== "plugs")) {
      expect(BOARDS.map((board) => measureLines(board, { router: name, curve: DEFAULT_LINES.curve }).broken)).toEqual(BOARDS.map(() => 0));
    }
  });

  it("show a trunk as one line, which a spline does not do", () => {
    for (const board of BOARDS) {
      expect(measureLines(board, DEFAULT_LINES).apart).toBeLessThan(0.05);
      expect(measureLines(board, { ...DEFAULT_LINES, curve: "spline" }).apart).toBeGreaterThan(0.25);
    }
  });

  it("have no measure for a picture with no line", () => {
    const board = threadPicture({ id: "one", boxes: [{ id: "a", data: { kinds: ["entry"], label: "A" } }] }, fakeAdvance);
    expect(measureLines(board, DEFAULT_LINES)).toEqual({ falseJoins: 0, ink: 0, crossings: 0, apart: 0, broken: 0 });
  });
});

describe("linesText", () => {
  it("tells the shares and the counts", () => {
    expect(linesText({ falseJoins: 0.126, ink: 10, crossings: 19, apart: 0.004, broken: 0 })).toBe("Mixed lines 13 %, 19 crossings, split trunks 0 %");
    expect(linesText({ falseJoins: 0, ink: 10, crossings: 1, apart: 0, broken: 2 })).toBe("Mixed lines 0 %, 1 crossing, split trunks 0 %, 2 through a box");
  });
});

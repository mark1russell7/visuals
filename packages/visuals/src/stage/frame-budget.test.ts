import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { frameBudget, STAGE_BUDGET, type BudgetChange, type FrameBudget } from "./frame-budget.ts";

/** A graphics card and its screen: the time of a picture with no pixels, the time of each pixel of a CSS pixel, and the time between two pictures of the screen. */
interface Machine {
  readonly base: number;
  readonly pixel: number;
  readonly screen: number;
}

/** This function gives the time between two pictures: the screen shows a picture only at its own times. */
const timeOf = ({ base, pixel, screen }: Machine, ratio: number): number => Math.max(1, Math.ceil((base + pixel * ratio ** 2) / screen)) * screen;

/** This function makes the pictures of one motion on a machine. It gives the changes, each with its picture. */
function run(budget: FrameBudget, machine: Machine, count: number): (readonly [number, BudgetChange])[] {
  const changes: (readonly [number, BudgetChange])[] = [];
  for (let at = 0; at < count; at += 1) {
    const change = budget.motion(timeOf(machine, budget.ratio()));
    if (change !== undefined) changes.push([at, change]);
  }
  return changes;
}

const FAST: Machine = { base: 2, pixel: 1, screen: 1000 / 60 };
/** All the pixels take 42 ms, 0.75 of a side takes 24.5 ms, and half of a side takes 12 ms. */
const SLOW: Machine = { base: 2, pixel: 10, screen: 1000 / 60 };

describe("frameBudget", () => {
  it("keeps all the pixels on a fast machine", () => {
    const budget = frameBudget(2);
    expect(run(budget, FAST, 2000)).toEqual([]);
    expect(budget.ratio()).toBe(2);
  });

  it("goes down until the pictures of a slow machine are in the budget", () => {
    const budget = frameBudget(2);
    const { settle, window } = STAGE_BUDGET;
    expect(run(budget, SLOW, 40)).toEqual([[settle + window - 1, "lower"], [2 * (settle + window) - 1, "lower"]]);
    expect([budget.ratio(), timeOf(SLOW, budget.ratio()) <= STAGE_BUDGET.frame]).toEqual([1, true]);
  });

  it("tries a step up after some good pictures, and waits longer after each step that fails", () => {
    const budget = frameBudget(2);
    const ups = run(budget, SLOW, 3000).filter(([, change]) => change === "higher").map(([at]) => at);
    const waits = ups.slice(1).map((at, index) => at - ups[index]!);
    expect(ups.length).toBeGreaterThan(2);
    // Each wait is about two times the wait before it.
    waits.slice(1).forEach((wait, index) => expect(wait / waits[index]!).toBeGreaterThan(1.5));
  });

  it("goes back to all the pixels when the machine is fast again", () => {
    const budget = frameBudget(2);
    run(budget, SLOW, 40);
    expect(run(budget, FAST, 400).map(([, change]) => change)).toEqual(["higher", "higher"]);
    expect(budget.ratio()).toBe(2);
  });

  it("keeps all the pixels when fewer pixels do not help, and tries again only after a new size", () => {
    // The processor is the slow part, or the screen shows 30 pictures in a second.
    for (const machine of [{ base: 40, pixel: 0.1, screen: 1000 / 60 }, { base: 1, pixel: 1, screen: 1000 / 30 }]) {
      const budget = frameBudget(2);
      expect(run(budget, machine, 5000).map(([, change]) => change)).toEqual(["lower", "lower", "held"]);
      expect(budget.ratio()).toBe(2);
      budget.reset(2);
      expect(run(budget, SLOW, 40).map(([, change]) => change)).toEqual(["lower", "lower"]);
    }
  });

  it("does not change for one slow picture", () => {
    const budget = frameBudget(2);
    for (let at = 0; at < 600; at += 1) expect(budget.motion(at % 12 === 5 ? 90 : 16)).toBeUndefined();
  });

  it("does not use the pictures before a pause", () => {
    const budget = frameBudget(2);
    for (let motion = 0; motion < 50; motion += 1) {
      for (let at = 0; at < STAGE_BUDGET.window - 2; at += 1) expect(budget.motion(80)).toBeUndefined();
      budget.pause();
    }
    expect(budget.ratio()).toBe(2);
  });

  it("does not go below the lowest count of pixels of the page or above the full count", () => {
    const run1 = (full: number, lowest?: number): number => {
      const budget = frameBudget(full, { lowest });
      for (let at = 0; at < 28; at += 1) budget.motion(100 - at);
      return budget.ratio();
    };
    expect([run1(2), run1(1), run1(2, 1.5), run1(1, 3), run1(0.5)]).toEqual([1, 0.75, 1.5, 1, 0.5]);
  });

  it("ends in the budget for each machine that can be in the budget, or shows all the pixels", () => {
    const machine = fc.record({ base: fc.double({ min: 0, max: 60, noNaN: true }), pixel: fc.double({ min: 0, max: 30, noNaN: true }), screen: fc.constantFrom(1000 / 144, 1000 / 60, 1000 / 30) });
    fc.assert(
      fc.property(machine, fc.constantFrom(1, 1.5, 2), (one, full) => {
        const budget = frameBudget(full);
        // The budget has time for its first way down. The first step up comes later.
        run(budget, one, 5 * (STAGE_BUDGET.window + STAGE_BUDGET.settle));
        const lowest = Math.max(full / 2, Math.min(full, STAGE_BUDGET.lowest));
        if (timeOf(one, lowest) <= STAGE_BUDGET.frame) expect(timeOf(one, budget.ratio())).toBeLessThanOrEqual(STAGE_BUDGET.frame);
        else if (timeOf(one, lowest) >= timeOf(one, full) * 0.9) expect(budget.ratio()).toBe(full);
        else expect(budget.ratio()).toBe(lowest);
      }),
      { seed: seedOf("stage/frame-budget"), numRuns: 500 },
    );
  });
});

describe("the median", () => {
  it("decides from the middle of the times of a window", () => {
    const budget = frameBudget(2);
    const { settle, window } = STAGE_BUDGET;
    for (let at = 0; at < settle; at += 1) budget.motion(0);
    // Six of twelve pictures are slow: the upper middle value is slow, so the budget goes down.
    const changes = Array.from({ length: window }, (_one, at) => budget.motion(at % 2 === 0 ? 40 : 10));
    expect(changes.at(-1)).toBe("lower");
  });
});

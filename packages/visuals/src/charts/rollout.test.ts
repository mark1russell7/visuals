import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { ROLLOUT_BINS, checkRollout, rolloutRidges, rolloutRows, type Rollout } from "./rollout-model.ts";
import { createRollout } from "./rollout-view.ts";

/** Two futures. Hold: the big job starts at once, and the short jobs wait. Fill: the reverse. */
const ROLLOUT: Rollout = {
  policies: [
    { id: "hold", name: "Hold now", delay: [1, 1], wait: [10, 30] },
    { id: "fill", name: "Fill freely", delay: [5, 9], wait: [2, 2] },
  ],
};

describe("the rollout explorer", () => {
  it("changes the best policy with the cost weight, and gives the opportunity cost of each policy", () => {
    // Weight 1: hold costs 11 and 31, fill costs 7 and 11.
    const [hold, fill] = rolloutRows(ROLLOUT, 1);
    expect([hold!.cost, fill!.cost, hold!.best, fill!.best]).toEqual([21, 9, false, true]);
    expect([hold!.regret, fill!.regret, hold!.wins, fill!.wins]).toEqual([12, 0, 0, 1]);
    // Weight 10: hold costs 20 and 40, fill costs 52 and 92.
    const heavy = rolloutRows(ROLLOUT, 10);
    expect(heavy.map((row) => row.best)).toEqual([true, false]);
    expect([heavy[0]!.regret, heavy[1]!.regret, heavy[0]!.p50]).toEqual([0, 42, 30]);
  });

  it("gives two policies the difference of their mean costs as the difference of their opportunity costs", () => {
    const measure = fc.integer({ min: 0, max: 50 });
    // One future: the delay and the wait with the item, and the delay and the wait without it.
    const futures = fc.array(fc.tuple(measure, measure, measure, measure), { minLength: 1, maxLength: 20 });
    fc.assert(
      fc.property(futures, fc.integer({ min: 0, max: 9 }), (list, weight) => {
        const at = (column: 0 | 1 | 2 | 3): number[] => list.map((future) => future[column]);
        const [held, free] = rolloutRows({ policies: [{ id: "with", name: "With", delay: at(0), wait: at(1) }, { id: "without", name: "Without", delay: at(2), wait: at(3) }] }, weight);
        const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
        const more = list.map(([delay, wait, delayFree, waitFree]) => weight * delay + wait - (weight * delayFree + waitFree));
        expect(held!.regret - free!.regret).toBeCloseTo(mean(more), 6);
        // In each future, one of the two choices is the best one. Thus each choice loses only its own futures.
        expect(held!.regret).toBeCloseTo(mean(more.map((value) => Math.max(value, 0))), 6);
        expect(free!.regret).toBeCloseTo(mean(more.map((value) => Math.max(-value, 0))), 6);
      }),
    );
  });

  it("gives a tie an equal part of the wins, and each policy a ridge on one axis", () => {
    const tie = { policies: [ROLLOUT.policies[0]!, { ...ROLLOUT.policies[0]!, id: "same" }] };
    expect(rolloutRows(tie, 1).map((row) => row.wins)).toEqual([0.5, 0.5]);
    const { axis, ridges, clipped } = rolloutRidges(ROLLOUT, 1);
    expect([axis.min, ridges.map((ridge) => ridge.heights.length), clipped]).toEqual([0, [ROLLOUT_BINS, ROLLOUT_BINS], false]);
    expect(Math.max(...ridges[0]!.heights)).toBe(1);
    // One very large cost goes past the end of the axis, and the last part holds it.
    const far = rolloutRidges({ policies: [{ id: "a", name: "A", delay: new Array(99).fill(0).concat(0), wait: new Array(99).fill(1).concat(1000) }] }, 1);
    expect([far.clipped, far.ridges[0]!.heights.at(-1)! > 0]).toEqual([true, true]);
  });

  it("finds the faults of data", () => {
    const bad: Rollout = { policies: [ROLLOUT.policies[0]!, { id: "hold", name: "", delay: [1], wait: [-1, 2] }] };
    expect(checkRollout(bad, -1).map((fault) => fault.code)).toEqual(["weight", "duplicate", "name", "length", "number"]);
    expect(checkRollout(ROLLOUT, 1)).toEqual([]);
    expect(rolloutRows({ policies: [] }, 1)).toEqual([]);
  });

  it("draws the table and the mark of the best policy again when a person moves the weight", () => {
    const weights: number[] = [];
    const view = createRollout(fakeHost() as unknown as HTMLElement, { label: "Cost of each rule", rollout: ROLLOUT, onWeight: (weight) => weights.push(weight) });
    const root = view.element as unknown as FakeElement;
    const best = (): string[] => root.all("visuals-rollout-row").filter((row) => row.getAttribute("data-best") !== null).map((row) => row.textContent);
    expect(best()).toEqual(["Fill freely (lowest mean cost)910.6720100%"]);
    expect(root.all("visuals-rollout-ridge").map((ridge) => ridge.getAttribute("data-policy"))).toEqual(["hold", "fill"]);

    const range = root.all("visuals-rollout-range")[0]!;
    range.value = "10";
    range.dispatchEvent(new Event("input"));
    expect(best()[0]).toContain("Hold now (lowest mean cost)");
    expect([view.weight(), weights]).toEqual([10, [10]]);

    view.setRollout({ policies: [{ id: "a", name: "A", delay: [1], wait: [] }] });
    expect([root.getAttribute("data-state"), view.rows(), root.all("visuals-rollout-ridge")]).toEqual(["fault", [], []]);
  });
});

import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BUBBLE_MOST, BUBBLE_THRESHOLDS, bubbleSize, liveBubbles } from "./level.ts";

const { open, close } = BUBBLE_THRESHOLDS;
const RUNS = { seed: seedOf("bubble/level"), numRuns: 300 } as const;
const live = (sizes: Readonly<Record<string, number>>, was: readonly string[] = [], most?: number): readonly string[] => [...liveBubbles(new Map(Object.entries(sizes)), new Set(was), { most })].sort();
/** The arbitrary of the sizes of some bubbles, in CSS pixels. */
const sizesArb = fc.dictionary(fc.constantFrom("a", "b", "c", "d", "e"), fc.integer({ min: 0, max: 300 }));

describe("liveBubbles", () => {
  it("makes a bubble live at its size, and keeps it live to the smaller size", () => {
    expect([live({ a: open - 1 }), live({ a: open }), live({ a: close }, ["a"]), live({ a: close - 1 }, ["a"])]).toEqual([[], ["a"], ["a"], []]);
  });

  it("does not flicker: a size between the two limits keeps each bubble as it is", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: close, max: open - 1 }), { minLength: 1, maxLength: 20 }), fc.boolean(), (sizes, first) => {
        let was: readonly string[] = first ? ["a"] : [];
        for (const a of sizes) was = live({ a }, was);
        expect(was).toEqual(first ? ["a"] : []);
      }),
      RUNS,
    );
  });

  it("gives the same bubbles again for the same sizes, with no more than the largest count", () => {
    fc.assert(
      fc.property(sizesArb, fc.integer({ min: 0, max: 4 }), (sizes, most) => {
        const first = live(sizes, [], most);
        expect(first.length).toBeLessThanOrEqual(most);
        expect(live(sizes, first, most)).toEqual(first);
      }),
      RUNS,
    );
  });

  it("keeps the largest bubbles when there are too many, and holds a live bubble against one that is a little larger", () => {
    expect(live({ a: 200, b: 300, c: 250 }, [], 2)).toEqual(["b", "c"]);
    expect(live({ a: 200, b: 210 }, ["a"], 1)).toEqual(["a"]);
    expect(live({ a: 200, b: 260 }, ["a"], 1)).toEqual(["b"]);
    expect(live(Object.fromEntries(Array.from({ length: 100 }, (_, at) => [`b${String(at)}`, 500])))).toHaveLength(BUBBLE_MOST);
  });

  it("has no hold for limits in the wrong order, and no live bubble for an unknown size", () => {
    expect([...liveBubbles(new Map([["a", 90]]), new Set(["a"]), { thresholds: { open: 100, close: 200 } })]).toEqual([]);
    expect(live({ a: Number.NaN })).toEqual([]);
  });
});

describe("bubbleSize", () => {
  it("is the width of the outline of the ball in the picture", () => {
    // The outline of a ball with the radius 3 at the distance 5 has the half angle asin(3 / 5), so its half width is 3 / 4 at the distance 1.
    expect(bubbleSize({ x: 0, y: 0, z: 0 }, 3, { x: 0, y: 0, z: 5 }, 0.01)).toBeCloseTo(150, 9);
    expect(bubbleSize({ x: 0, y: 0, z: 0 }, 3, { x: 0, y: 1, z: 0 }, 0.01)).toBe(Infinity);
  });
});

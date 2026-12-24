import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { beatPulse, checkPictureRhythms, nextBeat, pictureRhythms, pictureRhythmText, type RhythmGraph } from "./rhythm-model.ts";

const graph = (beats: Readonly<Record<string, number>>, loop?: number): RhythmGraph => ({ boxes: ["a", "b", "c"], routes: [{ id: "ab", source: "a", target: "b" }, { id: "bc", source: "b", target: "c" }, { id: "aa", source: "a", target: "a" }], beats, loop });

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

describe("pictureRhythms", () => {
  it("gives the exact times of 3 beats and 4 beats, and one shared time", () => {
    const { boxes, routes } = pictureRhythms(graph({ a: 3, b: 4 }, 2));
    expect(boxes.map(({ id, times }) => [id, times.map(({ exact }) => exact)])).toEqual([["a", ["0", "1/3", "2/3"]], ["b", ["0", "1/4", "1/2", "3/4"]]]);
    expect(boxes[0]?.times[1]).toEqual({ exact: "1/3", at: 1 / 3, seconds: "2/3", time: 2 / 3 });
    // The route to a box with no beat has no shared beat, and a route from a box to the same box has none.
    expect(routes).toEqual([{ id: "ab", source: "a", target: "b", shared: [{ exact: "0", at: 0, seconds: "0", time: 0 }] }]);
  });

  it("shares as many beats as the greatest common divisor of the two counts", () => {
    const count = fc.integer({ min: 1, max: 64 });
    fc.assert(
      fc.property(count, count, (a, b) => {
        const [route] = pictureRhythms(graph({ a, b })).routes;
        expect(route?.shared).toHaveLength(gcd(a, b));
        expect(route?.shared[0]?.exact).toBe("0");
      }),
      { seed: 1224, numRuns: 60 },
    );
  });

  it("leaves out each box with a fault, and names the fault", () => {
    const wrong = graph({ a: 3, b: 65, c: 1.5, d: 2 }, 0);
    expect(checkPictureRhythms(wrong).map(({ part }) => part)).toEqual(["loop", 'beats["b"]', 'beats["c"]', 'beats["d"]']);
    expect(pictureRhythms(wrong)).toEqual({ boxes: [{ id: "a", beats: 3, times: [{ exact: "0", at: 0 }, { exact: "1/3", at: 1 / 3 }, { exact: "2/3", at: 2 / 3 }] }], routes: [] });
    expect(checkPictureRhythms(graph({ a: 1, b: 64 }))).toEqual([]);
  });

  it("does not read a beat from the prototype of the record", () => {
    expect(pictureRhythms({ boxes: ["toString", "constructor"], routes: [], beats: {} })).toEqual({ boxes: [], routes: [] });
  });
});

describe("the time of a player", () => {
  it("has the full pulse at a beat, and none before it", () => {
    expect(beatPulse(0.5, 0.5, 4)).toBe(1);
    expect(beatPulse(0.499, 0.5, 4)).toBe(0);
    expect(beatPulse(3.5, 0.5, 4)).toBe(1);
    // 90 ms after the beat, half of the pulse is left.
    expect(beatPulse(0.5 + 0.0225, 0.5, 4)).toBeCloseTo(0.5);
  });

  it("gives the time to the next beat, also through the end of the loop", () => {
    expect(nextBeat(0.1, [0, 0.25, 0.5], 4)).toBeCloseTo(600);
    expect(nextBeat(0.9, [0, 0.25, 0.5], 4)).toBeCloseTo(400);
    expect(nextBeat(0, [0], 4)).toBe(4000);
    expect(nextBeat(0.1, [], 4)).toBeUndefined();
  });
});

describe("pictureRhythmText", () => {
  it("gives each box and each route with the names of the page", () => {
    expect(pictureRhythmText(pictureRhythms(graph({ a: 1, b: 4, c: 6 })), (id) => `box ${id}`)).toBe(
      "box a: 1 beat. box b: 4 beats. box c: 6 beats. box a and box b beat together at 0 of the loop. box b and box c beat together at 0, 1/2 of the loop.",
    );
  });
});

import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RHYTHM_LIMITS, RHYTHM_LOOP, RHYTHM_SIZES, checkRhythms, rhythmBeats, rhythmGaps, rhythmLevel, rhythmMarks, rhythmPassed, rhythmPicture, rhythmText, rhythmTexts, rhythmWindow, type Rhythms } from "./rhythm-model.ts";

const THREE_FOUR: Rhythms = { parts: [{ name: "Right", beats: 3 }, { name: "Left", beats: 4 }], loop: 2 };
const FIVE_SEVEN: Rhythms = { parts: [{ name: "Bell", beats: 5 }, { name: "Drum", beats: 7 }] };

const rhythms = fc.uniqueArray(fc.integer({ min: 1, max: RHYTHM_LIMITS.beats }), { minLength: 1, maxLength: 5 }).map((counts): Rhythms => ({ parts: counts.map((beats, at) => ({ name: `r${String(at)}`, beats })) }));
const check = (name: string, property: fc.IPropertyWithHooks<never>): void => fc.assert(property, { seed: seedOf(name), numRuns: 150 });
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

describe("the exact times of the rhythms", () => {
  it("gives 3 against 4 with each time as a fraction", () => {
    expect(rhythmMarks(THREE_FOUR, 0).map(({ exact, seconds }) => [exact, seconds])).toEqual([["0", "0"], ["1/3", "2/3"], ["2/3", "4/3"]]);
    expect(rhythmMarks(THREE_FOUR, 1).map(({ exact, seconds }) => [exact, seconds])).toEqual([["0", "0"], ["1/4", "1/2"], ["1/2", "1"], ["3/4", "3/2"]]);
    expect(rhythmBeats(THREE_FOUR).map(({ exact, parts }) => [exact, parts])).toEqual([["0", [0, 1]], ["1/4", [1]], ["1/3", [0]], ["1/2", [1]], ["2/3", [0]], ["3/4", [1]]]);
  });

  it("gives 5 against 7 with the distance to the nearest beat", () => {
    const [, second] = rhythmMarks(FIVE_SEVEN, 0);
    expect(rhythmGaps(FIVE_SEVEN, second!)).toEqual([{ exact: "2/35", at: 2 / 35, part: 1, beat: 1, side: "after" }]);
    const last = rhythmMarks(FIVE_SEVEN, 1)[6]!;
    // The nearest beat of a mark near the end can be the first beat of the next loop.
    expect(rhythmGaps(FIVE_SEVEN, last)).toEqual([{ exact: "2/35", at: 2 / 35, part: 0, beat: 4, side: "after" }]);
    expect(rhythmGaps({ parts: [{ name: "a", beats: 1 }, { name: "b", beats: 8 }] }, { part: 1, beat: 7, inside: "0" })).toEqual([{ exact: "1/8", at: 1 / 8, part: 0, beat: 0, side: "before" }]);
  });

  it("gives as many shared beats of two rhythms as the largest count that divides both", () => {
    check(
      "rhythm-shared",
      fc.property(fc.integer({ min: 1, max: 64 }), fc.integer({ min: 1, max: 64 }), (a, b) => {
        const data: Rhythms = { parts: [{ name: "a", beats: a }, { name: "b", beats: b }] };
        const shared = rhythmBeats(data).filter(({ parts }) => parts.length === 2);
        expect(shared.length).toBe(gcd(a, b));
        expect(rhythmBeats(data).length).toBe(a + b - gcd(a, b));
        expect(rhythmMarks(data, 0).filter(({ same }) => same.length > 0).map(({ exact }) => exact)).toEqual(shared.map(({ exact }) => exact));
      }) as fc.IPropertyWithHooks<never>,
    );
  });

  it("tells the same time only for a distance of zero, and never a distance above half a beat", () => {
    check(
      "rhythm-gaps",
      fc.property(rhythms, fc.integer({ min: 0, max: 4 }), (data, level) => {
        for (const mark of rhythmMarks(data, 0, level).slice(0, 40)) {
          const gaps = rhythmGaps(data, mark);
          expect(gaps.filter(({ side }) => side === "same").map(({ part }) => part)).toEqual(mark.same);
          for (const { at, exact, part, side } of gaps) {
            expect(at).toBeLessThanOrEqual(1 / (2 * data.parts[part]!.beats) + 1e-12);
            expect(side === "same").toBe(exact === "0");
          }
        }
      }) as fc.IPropertyWithHooks<never>,
    );
  });
});

describe("the subdivisions", () => {
  it("keeps each mark of a level in the next level, and adds one mark between two marks", () => {
    check(
      "rhythm-levels",
      fc.property(fc.integer({ min: 1, max: 64 }), fc.integer({ min: 0, max: 5 }), (beats, level) => {
        const data: Rhythms = { parts: [{ name: "a", beats }] };
        const less = rhythmMarks(data, 0, level);
        const more = rhythmMarks(data, 0, level + 1);
        expect(more.length).toBe(2 * less.length);
        expect(more.filter((mark) => mark.level <= level)).toEqual(less);
        expect(more.filter((mark) => mark.level === 0).length).toBe(beats);
      }) as fc.IPropertyWithHooks<never>,
    );
  });

  it("shows the next level when a window is half as wide", () => {
    for (const width of [340, 1200]) {
      const full = rhythmLevel(3, RHYTHM_LOOP, width);
      expect(rhythmLevel(3, rhythmWindow(1 / 3, 1 / 2), width)).toBe(full + 1);
      expect(rhythmLevel(3, rhythmWindow(1 / 3, 1 / 4), width)).toBe(full + 2);
    }
    expect(rhythmLevel(64, RHYTHM_LOOP, 340)).toBe(0);
  });

  it("gives only the marks of a window, each with its place in its beat", () => {
    const marks = rhythmMarks(THREE_FOUR, 0, 2, { from: 1 / 3, to: 1 / 2 });
    expect(marks.map(({ exact, inside, beat, level }) => [exact, inside, beat, level])).toEqual([["1/3", "0", 1, 0], ["5/12", "1/4", 1, 2], ["1/2", "1/2", 1, 1]]);
    // The half of the second beat of 3 is at the same time as a beat of 4.
    expect(marks[2]!.same).toEqual([1]);
  });
});

describe("the window and the picture", () => {
  it("keeps the window in the loop, and no smaller than its limit", () => {
    expect(rhythmWindow(0, 0.5)).toEqual({ from: 0, to: 0.5 });
    expect(rhythmWindow(1, 0.5)).toEqual({ from: 0.5, to: 1 });
    expect(rhythmWindow(0.5, 7)).toEqual(RHYTHM_LOOP);
    const { from, to } = rhythmWindow(0.3, 0);
    expect(to - from).toBeCloseTo(RHYTHM_LIMITS.span, 12);
  });

  it("puts each mark in the plot, with a distance that a person can choose", () => {
    check(
      "rhythm-picture",
      fc.property(rhythms, fc.integer({ min: 300, max: 1400 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.integer({ min: 0, max: 12 }), (data, width, middle, zoom) => {
        const picture = rhythmPicture(data, width, rhythmWindow(middle, 1 / 2 ** zoom));
        for (const { marks, level } of picture.lanes) {
          marks.forEach(({ x }, at) => {
            expect(x).toBeGreaterThanOrEqual(picture.plot.x - 0.01);
            expect(x).toBeLessThanOrEqual(picture.plot.x + picture.plot.w + 0.01);
            if (at > 0 && level > 0) expect(x - marks[at - 1]!.x).toBeGreaterThanOrEqual(RHYTHM_SIZES.gap - 0.01);
          });
          const told = marks.filter(({ label }) => label !== undefined);
          told.forEach(({ x, label }, at) => {
            if (at > 0) expect(x - told[at - 1]!.x).toBeGreaterThan(label!.length * RHYTHM_SIZES.letter);
          });
        }
      }) as fc.IPropertyWithHooks<never>,
    );
  });

  it("gives the beats that a player goes through, also over the end of the loop", () => {
    const beats = rhythmBeats(THREE_FOUR);
    expect(rhythmPassed(beats, 0, 0.3).map(({ exact }) => exact)).toEqual(["1/4"]);
    expect(rhythmPassed(beats, 0.7, 1.26).map(({ exact }) => exact)).toEqual(["3/4", "0", "1/4"]);
    expect(rhythmPassed(beats, 0.25, 0.25)).toEqual([]);
    const whole = [0, 0.1, 0.37, 0.61, 0.9, 1].flatMap((to, at, all) => (at === 0 ? [] : rhythmPassed(beats, all[at - 1]!, to)));
    expect(whole.length).toBe(beats.length);
  });
});

describe("the texts and the faults", () => {
  it("tells a mark, its time and its distance to the other rhythm", () => {
    const [, second, third] = rhythmMarks(THREE_FOUR, 0);
    expect(rhythmTexts(THREE_FOUR, third!)).toEqual({ rhythm: "Right", mark: "beat 3 of 3", time: "2/3 of the loop, 4/3 s (1.333 s)", gaps: ["1/12 of the loop, 1/6 s (0.1667 s) before beat 4 of Left"] });
    expect(rhythmTexts(THREE_FOUR, second!).time).toBe("1/3 of the loop, 2/3 s (0.6667 s)");
    expect(rhythmTexts(THREE_FOUR, rhythmMarks(THREE_FOUR, 1)[1]!).time).toBe("1/4 of the loop, 0.5 s");
    expect(rhythmText(THREE_FOUR)).toBe("Right: 3 beats. Left: 4 beats. All beat together one time, at the start of the loop.");
    expect(rhythmText({ parts: [{ name: "a", beats: 4 }, { name: "b", beats: 6 }] })).toBe("a: 4 beats. b: 6 beats. All beat together 2 times, at 0, 1/2 of the loop.");
    expect(rhythmText({ parts: [{ name: "a", beats: 1 }] })).toBe("a: 1 beat.");
  });

  it("names each fault", () => {
    const codes = (data: Rhythms): readonly string[] => checkRhythms(data).map(({ code }) => code);
    expect(checkRhythms(THREE_FOUR)).toEqual([]);
    expect(codes({ parts: Array.from({ length: 9 }, (_, at) => ({ name: String(at), beats: 1 })) })).toEqual(["count"]);
    expect(codes({ parts: [{ name: " ", beats: 0 }, { name: "a", beats: 65 }, { name: "a", beats: 1.5 }] })).toEqual(["name", "beats", "beats", "name", "beats"]);
    expect(codes({ parts: [], loop: 0 })).toEqual(["loop"]);
    expect(checkRhythms({ parts: [{ name: "a", beats: 65 }] })[0]!.message).toBe("parts[0].beats is not a whole number from 1 to 64: 65");
  });
});

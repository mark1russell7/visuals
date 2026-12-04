import { describe, expect, it } from "vitest";
import {
  DRAG_STEP,
  NO_WHEEL,
  ROLL_TIME,
  SAY_HOLD,
  SAY_TIME,
  WHEEL_MEMORY,
  WHEEL_QUIET,
  WHEEL_STEP,
  dragRoll,
  easeBack,
  rollAngle,
  rollSteps,
  tubeAngle,
  tubeBack,
  tubeFace,
  tubeFront,
  tubeMoves,
  tubeOf,
  tubePosition,
  tubeRest,
  tubeRoll,
  tubeSay,
  wheelRoll,
} from "./roll.ts";

/** The parts of a move, from its start to its end. */
const PARTS = Array.from({ length: 101 }, (_, at) => at / 100);

/**
 * This function gives where the middle of a half of the tube is, for the angle of the tube about its axis.
 * `up` is its height and `front` is its distance to the camera side, for a tube of radius 1.
 * The picture of the words goes around the tube from the front, by the bottom, to the back: the middle of the first half is at a quarter turn.
 */
function middleOf(half: 0 | 1, angle: number): { readonly up: number; readonly front: number } {
  const around = Math.PI / 2 + half * Math.PI;
  const up = 0 - Math.sin(around);
  const front = Math.cos(around);
  return { up: up * Math.cos(angle) - front * Math.sin(angle), front: up * Math.sin(angle) + front * Math.cos(angle) };
}

describe("easeBack", () => {
  it("starts at 0 and ends at 1", () => {
    expect(easeBack(0)).toBeCloseTo(0, 12);
    expect(easeBack(1)).toBe(1);
  });

  it("goes past the end by a small part, and comes back", () => {
    const most = Math.max(...PARTS.map(easeBack));
    expect(most).toBeGreaterThan(1.05);
    expect(most).toBeLessThan(1.15);
  });

  it("keeps a part out of the range at the nearest limit", () => {
    expect(easeBack(-3)).toBeCloseTo(0, 12);
    expect(easeBack(7)).toBe(1);
  });
});

describe("rollSteps", () => {
  it("goes the short way in a ring of words", () => {
    expect(rollSteps(0, 1, 4)).toBe(1);
    expect(rollSteps(0, 3, 4)).toBe(-1);
    expect(rollSteps(3, 0, 4)).toBe(1);
    expect(rollSteps(1, 0, 4)).toBe(-1);
    expect(rollSteps(0, 2, 5)).toBe(2);
    expect(rollSteps(0, 3, 5)).toBe(-2);
    expect(rollSteps(0, 4, 5)).toBe(-1);
  });

  it("gives 0 for the same word", () => {
    expect(rollSteps(2, 2, 4)).toBe(0);
    expect(rollSteps(0, 0, 1)).toBe(0);
  });

  it("goes forward when the two ways have the same length", () => {
    expect(rollSteps(0, 2, 4)).toBe(2);
    expect(rollSteps(0, 1, 2)).toBe(1);
    expect(rollSteps(1, 0, 2)).toBe(1);
  });

  it("throws a RangeError for a count that is not a whole number of 1 or more", () => {
    expect(() => rollSteps(0, 1, 0)).toThrow(RangeError);
    expect(() => rollSteps(0, 1, 2.5)).toThrow(RangeError);
    expect(() => rollSteps(0, 1, Number.NaN)).toThrow(RangeError);
  });
});

describe("rollAngle", () => {
  it("is 0 at the start, and a half turn at the end", () => {
    expect(rollAngle(0, 1, 0, 4)).toBeCloseTo(0, 12);
    expect(rollAngle(0, 1, 1, 4)).toBe(0 - Math.PI);
    expect(rollAngle(0, 3, 1, 4)).toBe(Math.PI);
  });

  it("turns the other way for a roll back", () => {
    for (const part of [0.2, 0.5, 0.8]) expect(rollAngle(0, 3, part, 4)).toBeCloseTo(0 - rollAngle(0, 1, part, 4), 12);
  });

  it("is a half turn also for a word that is 2 steps away", () => {
    expect(rollAngle(0, 2, 1, 5)).toBe(0 - Math.PI);
    expect(rollAngle(0, 3, 1, 5)).toBe(Math.PI);
  });

  it("goes past a half turn before the end", () => {
    const most = Math.max(...PARTS.map((part) => Math.abs(rollAngle(0, 1, part, 4))));
    expect(most).toBeGreaterThan(Math.PI * 1.05);
  });

  it("is 0 for a roll to the same word", () => {
    expect(rollAngle(2, 2, 0.5, 4)).toBe(0);
  });
});

describe("the faces of the tube", () => {
  it("puts the middle of the first half in front at an even position, and the second half at an odd position", () => {
    for (const position of [0, 1, 2, 3, -1, -2]) {
      const middle = middleOf(tubeFace(position), tubeAngle(position));
      expect(middle.front).toBeCloseTo(1, 12);
      expect(middle.up).toBeCloseTo(0, 12);
    }
  });

  it("puts the other half at the back", () => {
    for (const position of [0, 1, 2]) {
      const other = tubeFace(position) === 0 ? 1 : 0;
      expect(middleOf(other, tubeAngle(position)).front).toBeCloseTo(-1, 12);
    }
  });

  it("turns by the angle of a roll for one step", () => {
    expect(tubeAngle(1) - tubeAngle(0)).toBeCloseTo(rollAngle(0, 1, 1, 4), 12);
    expect(tubeAngle(-1) - tubeAngle(0)).toBeCloseTo(rollAngle(0, 3, 1, 4), 12);
  });

  it("moves the front of the tube up for a roll forward: the new word comes from below", () => {
    const start = middleOf(0, tubeAngle(0));
    const later = middleOf(0, tubeAngle(0.25));
    expect(later.up).toBeGreaterThan(start.up);
    expect(middleOf(1, tubeAngle(0.75)).up).toBeLessThan(0);
  });

  it("gives the nearest half between two positions", () => {
    expect(tubeFace(0.4)).toBe(0);
    expect(tubeFace(0.6)).toBe(1);
    expect(tubeFace(-0.6)).toBe(1);
  });
});

describe("a tube", () => {
  it("starts at rest with its word in front", () => {
    const tube = tubeOf("one");
    expect(tubeMoves(tube, 0)).toBe(false);
    expect(tubePosition(tube, 500)).toBe(0);
    expect(tubeFront(tube, 500)).toBe("one");
    expect(tube.leave).toBeUndefined();
  });

  it("paints the new word on the far half, and rolls it to the front", () => {
    const roll = tubeRoll(tubeOf("one"), "two", 1, 1000, true);
    expect(roll.words).toEqual(["one", "two"]);
    expect(tubeMoves(roll, 1000)).toBe(true);
    expect(tubePosition(roll, 1000)).toBeCloseTo(0, 12);
    // At the start of the roll, the old word is in front and the new word is at the back.
    expect(tubeFront(roll, 1000)).toBe("one");
    expect(tubeMoves(roll, 1000 + ROLL_TIME)).toBe(false);
    expect(tubePosition(roll, 1000 + ROLL_TIME)).toBe(1);
    expect(tubeFront(roll, 1000 + ROLL_TIME)).toBe("two");
  });

  it("settles with a small swing past the word", () => {
    const roll = tubeRoll(tubeOf("one"), "two", 1, 0, true);
    const most = Math.max(...PARTS.map((part) => tubePosition(roll, part * ROLL_TIME)));
    expect(most).toBeGreaterThan(1.05);
    expect(most).toBeLessThan(1.15);
  });

  it("rolls back to the other side", () => {
    const roll = tubeRoll(tubeOf("one"), "zero", -1, 0, true);
    expect(roll.words).toEqual(["one", "zero"]);
    expect(tubePosition(roll, ROLL_TIME)).toBe(-1);
    expect(tubePosition(roll, ROLL_TIME / 2)).toBeLessThan(0);
    expect(tubeFront(roll, ROLL_TIME)).toBe("zero");
  });

  it("has no jump when a new roll starts during a roll", () => {
    const first = tubeRoll(tubeOf("one"), "two", 1, 1000, true);
    const middle = tubePosition(first, 1300);
    const second = tubeRoll(first, "three", 1, 1300, true);
    expect(tubePosition(second, 1300)).toBeCloseTo(middle, 12);
    expect(second.to).toBe(2);
    expect(second.words).toEqual(["three", "two"]);
    expect(tubeFront(second, 1300 + ROLL_TIME)).toBe("three");
  });

  it("puts the word in front immediately with no animation", () => {
    const roll = tubeRoll(tubeOf("one"), "two", 1, 50, false);
    expect(tubeMoves(roll, 50)).toBe(false);
    expect(tubePosition(roll, 50)).toBe(1);
    expect(tubeFront(roll, 50)).toBe("two");
  });

  it("keeps the same half in front at rest, with a small position", () => {
    const roll = tubeRoll(tubeRoll(tubeRoll(tubeOf("one"), "two", 1, 0, false), "three", 1, 0, false), "four", 1, 0, false);
    expect(roll.to).toBe(3);
    const rest = tubeRest(roll);
    expect(rest.to).toBe(1);
    expect(rest.from).toBe(1);
    expect(tubeMoves(rest, 0)).toBe(false);
    expect(tubeFront(rest, 0)).toBe("four");
    expect(tubeRest(tubeRoll(tubeOf("one"), "zero", -1, 0, false)).to).toBe(1);
  });
});

describe("a said word", () => {
  it("rolls to the front with no swing, and tells when it goes away", () => {
    const said = tubeSay(tubeOf("one"), "copied", 100, true);
    expect(said.words).toEqual(["one", "copied"]);
    expect(said.leave).toBe(100 + SAY_TIME + SAY_HOLD);
    expect(Math.max(...PARTS.map((part) => tubePosition(said, 100 + part * SAY_TIME)))).toBe(1);
    expect(tubeFront(said, 100 + SAY_TIME)).toBe("copied");
  });

  it("rolls on to the word of the list at the end of its time", () => {
    const said = tubeRest(tubeSay(tubeOf("one"), "copied", 100, true));
    const back = tubeBack(said, "one", 2000, true);
    expect(back.leave).toBeUndefined();
    expect(back.words).toEqual(["one", "copied"]);
    expect(tubeFront(back, 2000)).toBe("copied");
    expect(tubeFront(back, 2000 + SAY_TIME)).toBe("one");
    expect(tubeMoves(back, 2000 + SAY_TIME)).toBe(false);
  });

  it("starts its time again for a second said word", () => {
    const first = tubeRest(tubeSay(tubeOf("one"), "copied", 100, true));
    const second = tubeSay(first, "no copy", 900, true);
    expect(second.leave).toBe(900 + SAY_TIME + SAY_HOLD);
    expect(tubeFront(second, 900 + SAY_TIME)).toBe("no copy");
  });

  it("is in front immediately with no animation, and stays for the same time", () => {
    const said = tubeSay(tubeOf("one"), "copied", 100, false);
    expect(tubeMoves(said, 100)).toBe(false);
    expect(tubeFront(said, 100)).toBe("copied");
    expect(said.leave).toBe(100 + SAY_HOLD);
    const back = tubeBack(tubeRest(said), "one", 100 + SAY_HOLD, false);
    expect(tubeMoves(back, 100 + SAY_HOLD)).toBe(false);
    expect(tubeFront(back, 100 + SAY_HOLD)).toBe("one");
  });

  it("goes away for a roll to a word of the list", () => {
    const said = tubeRest(tubeSay(tubeOf("one"), "copied", 100, true));
    const roll = tubeRoll(said, "two", 1, 400, true);
    expect(roll.leave).toBeUndefined();
    expect(tubeFront(roll, 400 + ROLL_TIME)).toBe("two");
  });
});

describe("dragRoll", () => {
  it("is no step for a drag shorter than the threshold", () => {
    expect(dragRoll(0, 0)).toBe(0);
    expect(dragRoll(0, 1 - DRAG_STEP)).toBe(0);
    expect(dragRoll(0, DRAG_STEP - 1)).toBe(0);
  });

  it("is 1 step forward for a drag up, and 1 step back for a drag down", () => {
    expect(dragRoll(0, 0 - DRAG_STEP)).toBe(1);
    expect(dragRoll(0, DRAG_STEP)).toBe(-1);
    expect(dragRoll(10, -200)).toBe(1);
  });

  it("is no step for a drag that is more horizontal than vertical", () => {
    expect(dragRoll(60, -40)).toBe(0);
    expect(dragRoll(-40, 40)).toBe(0);
  });

  it("is no step for a move that is not a number", () => {
    expect(dragRoll(Number.NaN, Number.NaN)).toBe(0);
  });
});

describe("wheelRoll", () => {
  it("adds small moves until they make 1 step", () => {
    const first = wheelRoll(NO_WHEEL, 15, 1000);
    expect(first.step).toBe(0);
    const second = wheelRoll(first.state, 15, 1010);
    expect(second.step).toBe(0);
    const third = wheelRoll(second.state, 15, 1020);
    expect(third.step).toBe(1);
    expect(third.state).toEqual({ sum: 0, at: 1020, quiet: 1020 + WHEEL_QUIET });
  });

  it("goes back for a move up", () => {
    expect(wheelRoll(NO_WHEEL, 0 - WHEEL_STEP, 1000).step).toBe(-1);
  });

  it("makes 1 step for one fast turn of the wheel", () => {
    let state = wheelRoll(NO_WHEEL, 100, 1000).state;
    const steps: number[] = [];
    for (let at = 1016; at < 1000 + WHEEL_QUIET; at += 16) {
      const next = wheelRoll(state, 100, at);
      state = next.state;
      steps.push(next.step);
    }
    expect(steps.every((step) => step === 0)).toBe(true);
    expect(wheelRoll(state, 100, 1000 + WHEEL_QUIET).step).toBe(1);
  });

  it("starts the sum again for a move in the other direction", () => {
    const first = wheelRoll(NO_WHEEL, 30, 1000);
    const second = wheelRoll(first.state, -30, 1010);
    expect(second.step).toBe(0);
    expect(second.state.sum).toBe(-30);
  });

  it("starts the sum again after a pause", () => {
    const first = wheelRoll(NO_WHEEL, 30, 1000);
    const second = wheelRoll(first.state, 30, 1001 + WHEEL_MEMORY);
    expect(second.step).toBe(0);
    expect(second.state.sum).toBe(30);
  });

  it("is no step for a move that is not a number", () => {
    expect(wheelRoll(NO_WHEEL, Number.NaN, 1000).step).toBe(0);
    expect(wheelRoll(NO_WHEEL, Infinity, 1000).step).toBe(0);
  });
});

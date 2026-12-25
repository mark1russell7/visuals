/** The budget of the pictures of a stage while a part moves. */
export interface StageBudget {
  /** The longest time of one picture, in milliseconds. The default is 24, so a screen of 60 Hz can miss a picture sometimes. */
  readonly frame?: number | undefined;
  /** The least count of pixels of the picture for each CSS pixel. The default is 0.75. */
  readonly lowest?: number | undefined;
}

/**
 * The numbers of the budget of a stage.
 *
 * - `frame` and `lowest` are the defaults of `StageBudget`.
 * - `steps` are the parts of the full count of pixels, along one side.
 * - `window` is the count of the pictures of one decision, and `better` is the first count of good pictures before a step up.
 * - `settle` is the count of the pictures after a change that do not count, because the browser makes new buffers.
 * - `rest` is the time from the last picture of a motion to the sharp picture, in milliseconds.
 */
export const STAGE_BUDGET = { frame: 24, lowest: 0.75, steps: [1, 0.75, 0.5], window: 12, better: 96, settle: 2, rest: 150 } as const;

/** The largest count of good pictures before a step up. */
const LONGEST_WAIT = 6000;

/** A lower count of pixels helps when the time goes below this part of the time before. */
const HELPS = 0.9;

/**
 * A change of the count of pixels:
 *
 * - `lower`: the pictures were too slow, so the next pictures have fewer pixels.
 * - `higher`: the pictures were good for some time, so the next pictures have more pixels.
 * - `held`: fewer pixels did not help, so the stage goes back to all the pixels and stays there.
 */
export type BudgetChange = "lower" | "higher" | "held";

/** The state of the budget of one stage. It has no clock and no browser, so a test gives it each time. */
export interface FrameBudget {
  /** This function gives the count of pixels for each CSS pixel, for the next picture of a motion. */
  ratio(): number;
  /** This function takes the time since the picture before in a motion, in milliseconds. It gives the change that follows, or `undefined`. */
  motion(milliseconds: number): BudgetChange | undefined;
  /** This function tells the budget that the motion stopped. The next motion starts a new decision with the same count of pixels. */
  pause(): void;
  /** This function starts the budget again with a full count of pixels. Use it for a new size and for a new content. */
  reset(full: number): void;
}

/** This function gives the median of a list that is not empty. */
const medianOf = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1]!;

/**
 * This function makes the budget of the pictures of a motion. A slow graphics card then gets fewer pixels and not fewer pictures.
 *
 * - The median time of 12 pictures decides, so one slow picture changes nothing.
 * - A step up that makes the pictures slow again doubles the wait before the next step up. Thus the picture does not flicker.
 * - Some screens make 30 pictures in a second at each count of pixels. The budget finds this, and it goes back to all the pixels.
 */
export function frameBudget(full: number, { frame = STAGE_BUDGET.frame, lowest = STAGE_BUDGET.lowest }: StageBudget = {}): FrameBudget {
  let ratios: readonly number[] = [];
  let level = 0;
  let times: number[] = [];
  let skip = 0;
  let good = 0;
  let wait: number = STAGE_BUDGET.better;
  let raised = false;
  let held = false;
  /** The median time with all the pixels, before the first step down. */
  let before = 0;

  function reset(next: number): void {
    ratios = [...new Set(STAGE_BUDGET.steps.map((step) => Math.max(step * next, Math.min(next, lowest))))];
    level = 0;
    times = [];
    skip = STAGE_BUDGET.settle;
    good = 0;
    wait = STAGE_BUDGET.better;
    raised = false;
    held = false;
  }
  function change(to: number, name: BudgetChange): BudgetChange {
    level = to;
    skip = STAGE_BUDGET.settle;
    good = 0;
    raised = name === "higher";
    return name;
  }
  reset(full);

  return {
    ratio: () => ratios[level]!,
    motion(milliseconds): BudgetChange | undefined {
      if (held) return undefined;
      if (skip > 0) {
        skip -= 1;
        return undefined;
      }
      times.push(milliseconds);
      if (times.length < STAGE_BUDGET.window) return undefined;
      const median = medianOf(times);
      times = [];
      if (median <= frame) {
        good += STAGE_BUDGET.window;
        return level > 0 && good >= wait ? change(level - 1, "higher") : undefined;
      }
      good = 0;
      if (raised) wait = Math.min(2 * wait, LONGEST_WAIT);
      if (level === 0) before = median;
      if (level + 1 < ratios.length) return change(level + 1, "lower");
      if (level === 0 || median < before * HELPS) return undefined;
      held = true;
      return change(0, "held");
    },
    pause(): void {
      times = [];
      skip = Math.max(skip, 1);
    },
    reset,
  };
}

import { easeInOut, partAt } from "../motion.ts";

/** The time of a roll of a title to a word of its list, in milliseconds. */
export const ROLL_TIME = 900;

/** The time of a roll of a title to a said word, and of the roll back, in milliseconds. */
export const SAY_TIME = 500;

/** The time that a said word stays in front, in milliseconds. */
export const SAY_HOLD = 1300;

/** The length of the shortest drag that rolls a title, in CSS pixels. */
export const DRAG_STEP = 24;

/** The length of the move of the wheel that rolls a title by 1 word, in CSS pixels. */
export const WHEEL_STEP = 40;

/** The time after a roll in which the wheel starts no roll, in milliseconds. Thus one fast turn of the wheel is 1 step. */
export const WHEEL_QUIET = 350;

/** The time after which a move of the wheel that made no roll has no effect, in milliseconds. */
export const WHEEL_MEMORY = 400;

/** A step of a title: 1 word forward, 1 word back, or no step. */
export type RollStep = -1 | 0 | 1;

/**
 * This function gives a part of a move that goes past its end and comes back to it. `part` goes from 0 to 1.
 * The result is 0 at the start and 1 at the end. Before the end it is more than 1, so a roll has a small swing before it stops.
 */
export function easeBack(part: number): number {
  const rest = Math.min(Math.max(part, 0), 1) - 1;
  return 1 + 2.7 * rest * rest * rest + 1.7 * rest * rest;
}

/**
 * This function gives the count of steps of the short way from one word to a different word. The words are in a ring of `count` words.
 * A positive result goes forward, and a negative result goes back. When the two ways have the same length, the result goes forward.
 * The function throws a `RangeError` for a count that is not a whole number of 1 or more.
 */
export function rollSteps(fromIndex: number, toIndex: number, count: number): number {
  if (!Number.isInteger(count) || count < 1) throw new RangeError(`The count of the words is ${count}. It is a whole number of 1 or more.`);
  const forward = (((toIndex - fromIndex) % count) + count) % count;
  return forward * 2 > count ? forward - count : forward;
}

/**
 * This function gives the turn of the tube of a title at a part of a roll, in radians. The roll goes from one word to a different word.
 * The turn is about the axis of the tube, from the place of the tube at the start of the roll. `progress` goes from 0 to 1.
 *
 * A roll is a half turn, and it goes the short way in a ring of `count` words. A roll forward ends at `-Math.PI`: the front of the tube goes up.
 * A roll back ends at `Math.PI`. Before the end, the turn is more than a half turn, and it comes back.
 */
export function rollAngle(fromIndex: number, toIndex: number, progress: number, count: number): number {
  return 0 - Math.PI * Math.sign(rollSteps(fromIndex, toIndex, count)) * easeBack(progress);
}

/**
 * This function gives the angle of the tube of a title about its axis, in radians. `position` is the count of half turns of the tube.
 * At an even position, the middle of the first half is in front. At an odd position, the middle of the second half is in front.
 */
export function tubeAngle(position: number): number {
  return -Math.PI / 2 - Math.PI * position;
}

/** This function gives the half of the tube that is in front at a position: 0 for the first half, 1 for the second half. */
export function tubeFace(position: number): 0 | 1 {
  return Math.abs(Math.round(position)) % 2 === 0 ? 0 : 1;
}

/** The tube of a title as data: the word of each half, and the move of the tube. A position is a count of half turns. */
export interface Tube {
  /** The word of each half. The first half is in front at an even position. */
  readonly words: readonly [string, string];
  /** The position at the start of the move. */
  readonly from: number;
  /** The position at the end of the move. It is a whole number. */
  readonly to: number;
  /** The time of the start of the move, in milliseconds. */
  readonly start: number;
  /** The time that the move takes, in milliseconds. A tube at rest has the time 0. */
  readonly time: number;
  /** This value is true for a move that goes past its end and comes back. A different move has a slow start and a slow end. */
  readonly swing: boolean;
  /** The time at which a said word goes away, in milliseconds. It is `undefined` when the tube shows a word of the list. */
  readonly leave: number | undefined;
}

/** This function gives a tube at rest with a word in front. */
export function tubeOf(word: string): Tube {
  return { words: [word, ""], from: 0, to: 0, start: 0, time: 0, swing: false, leave: undefined };
}

/** This function gives the position of a tube at the time `now`, in half turns. */
export function tubePosition(tube: Tube, now: number): number {
  const part = partAt(tube.start, tube.time, now);
  if (part >= 1) return tube.to;
  return tube.from + (tube.to - tube.from) * (tube.swing ? easeBack(part) : easeInOut(part));
}

/** This function tells if a tube continues to move at the time `now`. */
export function tubeMoves(tube: Tube, now: number): boolean {
  return partAt(tube.start, tube.time, now) < 1;
}

/** This function gives the word of the half that is in front, or nearest to the front, at the time `now`. */
export function tubeFront(tube: Tube, now: number): string {
  return tube.words[tubeFace(tubePosition(tube, now))];
}

/**
 * This function starts a half turn of a tube to a word. `direction` is 1 for a turn forward and -1 for a turn back.
 * The half that is not in front gets the word, and the move starts at the position of the tube at the time `now`.
 * Thus a new turn during a move has no jump. A `time` of 0 puts the word in front immediately.
 */
function turned(tube: Tube, word: string, direction: 1 | -1, now: number, time: number, swing: boolean, leave: number | undefined): Tube {
  const position = tubePosition(tube, now);
  const to = Math.round(position) + direction;
  const words: readonly [string, string] = tubeFace(to) === 0 ? [word, tube.words[1]] : [tube.words[0], word];
  return { words, from: time > 0 ? position : to, to, start: now, time: Math.max(time, 0), swing, leave };
}

/**
 * This function rolls a tube to a word of the list. `direction` is 1 for a roll forward and -1 for a roll back.
 * With `animate` false, the word is in front immediately. A said word goes away.
 */
export function tubeRoll(tube: Tube, word: string, direction: 1 | -1, now: number, animate: boolean): Tube {
  return turned(tube, word, direction, now, animate ? ROLL_TIME : 0, true, undefined);
}

/**
 * This function rolls a tube forward to a said word. The word stays in front for `SAY_HOLD`, and the field `leave` gives the end of that time.
 * With `animate` false, the word is in front immediately.
 */
export function tubeSay(tube: Tube, word: string, now: number, animate: boolean): Tube {
  const time = animate ? SAY_TIME : 0;
  return turned(tube, word, 1, now, time, false, now + time + SAY_HOLD);
}

/**
 * This function rolls a tube forward from a said word to a word of the list. The title uses it at the end of the time of the said word.
 * With `animate` false, the word is in front immediately.
 */
export function tubeBack(tube: Tube, word: string, now: number, animate: boolean): Tube {
  return turned(tube, word, 1, now, animate ? SAY_TIME : 0, false, undefined);
}

/**
 * This function gives a tube at rest at the end of its move. The position becomes 0 or 1: the same half stays in front.
 * Thus the position does not grow with each roll.
 */
export function tubeRest(tube: Tube): Tube {
  const face = tubeFace(tube.to);
  return { ...tube, from: face, to: face, time: 0 };
}

/**
 * This function gives the step of a drag of a pointer. `dx` and `dy` are the move of the pointer from its start, in CSS pixels.
 * A drag up of `DRAG_STEP` or more is 1 step forward, and a drag down is 1 step back. A shorter drag is no step.
 * A drag that is more horizontal than vertical is also no step.
 */
export function dragRoll(dx: number, dy: number): RollStep {
  if (!(Math.abs(dy) >= DRAG_STEP) || Math.abs(dy) <= Math.abs(dx)) return 0;
  return dy < 0 ? 1 : -1;
}

/** The moves of the wheel that made no roll: their sum and the time of the last move. It also has the end of the quiet time after a roll. */
export interface WheelState {
  /** The sum of the moves, in CSS pixels. */
  readonly sum: number;
  /** The time of the last move, in milliseconds. */
  readonly at: number;
  /** The time before which the wheel starts no roll, in milliseconds. */
  readonly quiet: number;
}

/** The state of a wheel that did not move. */
export const NO_WHEEL: WheelState = { sum: 0, at: 0, quiet: 0 };

/**
 * This function adds a move of the wheel to its state, and gives the step that the move makes. `delta` is the vertical move, in CSS pixels.
 * A sum of `WHEEL_STEP` or more is 1 step: forward for a move down, back for a move up.
 * After a step, the wheel makes no step for `WHEEL_QUIET`. A move in the other direction starts the sum again, and so does a pause of `WHEEL_MEMORY`.
 */
export function wheelRoll(state: WheelState, delta: number, now: number): { readonly state: WheelState; readonly step: RollStep } {
  if (now < state.quiet || !Number.isFinite(delta)) return { state: { sum: 0, at: now, quiet: state.quiet }, step: 0 };
  const kept = now - state.at <= WHEEL_MEMORY && Math.sign(delta) === Math.sign(state.sum) ? state.sum : 0;
  const sum = kept + delta;
  if (Math.abs(sum) < WHEEL_STEP) return { state: { sum, at: now, quiet: state.quiet }, step: 0 };
  return { state: { sum: 0, at: now, quiet: now + WHEEL_QUIET }, step: sum > 0 ? 1 : -1 };
}

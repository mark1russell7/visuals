/**
 * The model of the held bar: the amount that a person holds against the amount that they need.
 *
 * One bar has a track, the held part and a tick at the need.
 * It can also have a part up to the best case, and the gap from the held part to the need.
 * The model has no browser, so a test in Node.js examines each fraction and each text.
 */

/** The values of one held bar. Each value is in the same unit. */
export interface HeldBar {
  /** The amount that the person holds, in the worst case. */
  readonly held: number;
  /** The amount that the person needs. */
  readonly need: number;
  /** The most that the person holds, in the best case. It is not less than `held`. With no value, the bar has no such part. */
  readonly upTo?: number | undefined;
}

/** The text of an amount, for example `3.5 h`. */
export type HeldFormat = (value: number) => string;

/** The words of a held bar. */
export interface HeldWords {
  /** This function gives the start of the text: the held amount and the need. */
  readonly of: (held: string, need: string) => string;
  /** This function gives the part of the text about the best case. */
  readonly upTo: (most: string) => string;
  /** This function gives the part of the text about a gap to the need. */
  readonly short: (gap: string) => string;
  /** This function gives the part of the text about an amount above the need. */
  readonly spare: (more: string) => string;
  /** The part of the text when the held amount is the need. */
  readonly met: string;
  /** This function gives the text of a bar that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words of a held bar. */
export const HELD_WORDS: HeldWords = {
  of: (held, need) => `${held} of ${need}`,
  upTo: (most) => `up to ${most}`,
  short: (gap) => `${gap} short`,
  spare: (more) => `${more} spare`,
  met: "the need is met",
  fault: (message) => `The bar has no picture: ${message}.`,
};

/**
 * These are the codes of the faults of a held bar:
 *
 * - `value`: a value is not a finite number, or it is less than 0.
 * - `up-to`: the best case is less than the held amount.
 */
export const HELD_FAULT_CODES = ["value", "up-to"] as const;

/** A code of a fault of a held bar. */
export type HeldFaultCode = (typeof HELD_FAULT_CODES)[number];

/** One fault of the values of a held bar. */
export interface HeldFault {
  readonly code: HeldFaultCode;
  /** The value with the fault, for example `need`. */
  readonly part: string;
  /** The fault in plain words, with the value. */
  readonly message: string;
}

/**
 * The state of a held bar:
 *
 * - `short`: the held amount is less than the need.
 * - `met`: the held amount is the need or more.
 * - `fault`: the values have a fault, and the bar has no picture.
 */
export type HeldState = "short" | "met" | "fault";

/** The picture of a held bar. Each position is a fraction of the track, from 0 at the start to 1 at the end. */
export interface HeldPicture {
  readonly state: HeldState;
  /** The end of the held part. */
  readonly held: number;
  /** The end of the part up to the best case. It is `held` when the bar has no best case. */
  readonly upTo: number;
  /** The position of the tick of the need. */
  readonly need: number;
  /** The start and the end of the gap from the held part to the need. A bar that meets its need has no gap. */
  readonly gap: { readonly from: number; readonly to: number } | undefined;
  /** The amount from the held amount to the need. It is 0 when the bar meets its need. */
  readonly short: number;
  /** The amount above the need. It is 0 when the bar is short. */
  readonly spare: number;
  /** The text of the bar for a person: it tells each value, so the picture is not the only source. */
  readonly text: string;
  readonly faults: readonly HeldFault[];
}

/** The text of an amount when the page gives no format: at most three significant digits. */
export const heldValueText: HeldFormat = (value) => (Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(3))));

const isAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** This function gives the faults of the values of a held bar. An empty list tells that the bar can draw. */
export function checkHeld(bar: HeldBar): readonly HeldFault[] {
  const faults: HeldFault[] = [];
  for (const part of ["held", "need", "upTo"] as const) {
    const value: unknown = bar[part];
    if (part === "upTo" && value === undefined) continue;
    if (!isAmount(value)) faults.push({ code: "value", part, message: `${part} is ${String(value)}, not a finite number of 0 or more` });
  }
  if (faults.length === 0 && bar.upTo !== undefined && bar.upTo < bar.held) {
    faults.push({ code: "up-to", part: "upTo", message: `upTo is ${String(bar.upTo)}, less than held ${String(bar.held)}` });
  }
  return faults;
}

/**
 * This function gives the largest value of a set of held bars. Give it as the `scale` of each bar, so that the rows of a table share one track length.
 * A value with a fault does not count. A set with no good value gives 0.
 */
export function heldScale(bars: readonly HeldBar[]): number {
  let most = 0;
  for (const bar of bars) for (const value of [bar.held, bar.need, bar.upTo]) if (isAmount(value) && value > most) most = value;
  return most;
}

/**
 * This function gives the picture of a held bar.
 * The track ends at `scale`, or at the largest value of the bar when it is larger than `scale`. Thus a part does not go past the end of the track.
 * Values with a fault give the state `fault`, the text of the first fault, and an empty picture.
 */
export function heldPicture(bar: HeldBar, scale = 0, format: HeldFormat = heldValueText, words: HeldWords = HELD_WORDS): HeldPicture {
  const faults = checkHeld(bar);
  const first = faults[0];
  if (first !== undefined) return { state: "fault", held: 0, upTo: 0, need: 0, gap: undefined, short: 0, spare: 0, text: words.fault(first.message), faults };
  const { held, need } = bar;
  const most = bar.upTo ?? held;
  const end = Math.max(isAmount(scale) ? scale : 0, held, need, most);
  const at = (value: number): number => (end === 0 ? 0 : value / end);
  const short = Math.max(0, need - held);
  const spare = Math.max(0, held - need);
  const parts = [words.of(format(held), format(need))];
  if (bar.upTo !== undefined && bar.upTo > held) parts.push(words.upTo(format(bar.upTo)));
  parts.push(short > 0 ? words.short(format(short)) : spare > 0 ? words.spare(format(spare)) : words.met);
  return {
    state: short > 0 ? "short" : "met",
    held: at(held),
    upTo: at(most),
    need: at(need),
    gap: short > 0 ? { from: at(held), to: at(need) } : undefined,
    short,
    spare,
    text: parts.join(", "),
    faults,
  };
}

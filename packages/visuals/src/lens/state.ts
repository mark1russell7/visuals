import { quantity } from "@mark1russell7/quantity";
import type { Level } from "../marks/levels.ts";
import { secondsOf } from "./axis.ts";
import { say, sayBand, type Lane, type LaneNames } from "./contract.ts";

/** These are the states of a lane at one time. */
export const LANE_STATES: readonly ["waits", "maybe", "knows", "recovered", "silent", "blind"] = ["waits", "maybe", "knows", "recovered", "silent", "blind"];

/**
 * The state of a lane at one time.
 *
 * - `waits`: the lane has an answer, and its time is still to come.
 * - `maybe`: the time is in the band, so the lane possibly has its answer.
 * - `knows` and `recovered`: the band is over.
 * - `silent` and `blind`: the lane gets no answer.
 */
export type LaneState = (typeof LANE_STATES)[number];

/** A lane at one time: its state, and how much of the time to its answer is over. */
export interface LaneAt {
  readonly state: LaneState;
  /** The part of the time to the low end of the band that is over, from 0 to 1. A lane with no answer has 0. */
  readonly toBand: number;
  /** The part of the band that is over, from 0 to 1. A lane with no answer has 0. */
  readonly inBand: number;
}

const part = (value: number): number => Math.min(Math.max(value, 0), 1);

/**
 * This function gives a lane at a time in seconds. `place` gives the place of a time on an axis, for example `place` of `lensAxis`.
 * Then the parts grow with the cursor of that axis. With no axis, they grow with the time.
 */
export function laneAt(lane: Lane, time: number, place: (time: number) => number = (at) => at): LaneAt {
  const { band, verdict } = lane;
  if (verdict === "silent" || verdict === "blind") return { state: verdict, toBand: 0, inBand: 0 };
  // A lane that answers and gives no band tells no time, so no picture shows an answer.
  if (band === null) return { state: "silent", toBand: 0, inBand: 0 };
  const [low, high] = [secondsOf(band.low), secondsOf(band.high)];
  const [now, from, to] = [place(time), place(low), place(high)];
  if (time >= high) return { state: verdict === "recovers" ? "recovered" : "knows", toBand: 1, inBand: 1 };
  if (time >= low) return { state: "maybe", toBand: 1, inBand: part((now - from) / (to - from)) };
  return { state: "waits", toBand: part(now / from), inBand: 0 };
}

/**
 * The level of the sign of each state. A lane with an answer is `ok`, and a lane that does not learn of the fault is `over`.
 * So the picture shows with no color which part of a system does not see a fault.
 */
export const LANE_LEVELS: Readonly<Record<LaneState, Level>> = { waits: "unknown", maybe: "near", knows: "ok", recovered: "ok", silent: "over", blind: "over" };

/** The words of a lane. A page with a different language gives its own words. */
export interface LensWords {
  /** This function gives the text of a lane whose time is still to come. `when` is the text of its band. */
  readonly waits: (when: string, recovers: boolean) => string;
  readonly maybe: (when: string, recovers: boolean) => string;
  readonly knows: (when: string) => string;
  readonly recovered: (when: string) => string;
  readonly silent: string;
  readonly blind: string;
}

/** The English words of a lane. */
export const LENS_WORDS: LensWords = {
  waits: (when, recovers) => `${recovers ? "recovers" : "knows"} at ${when}`,
  maybe: (when, recovers) => `possibly ${recovers ? "recovered" : "knows"} now, at ${when}`,
  knows: (when) => `knows since ${when}`,
  recovered: (when) => `recovered at ${when}`,
  silent: "gets no sign of the fault",
  blind: "cannot see the fault",
};

/** This function gives the words of the state of a lane at a time in seconds. */
export function laneText(lane: Lane, time: number, words: Partial<LensWords> = {}): string {
  const all = { ...LENS_WORDS, ...words };
  const { state } = laneAt(lane, time);
  if (state === "silent" || state === "blind" || lane.band === null) return state === "blind" ? all.blind : all.silent;
  const recovers = lane.verdict === "recovers";
  switch (state) {
    case "waits":
      return all.waits(sayBand(lane.band), recovers);
    case "maybe":
      return all.maybe(sayBand(lane.band), recovers);
    case "knows":
      return all.knows(say(lane.band.high));
    case "recovered":
      return all.recovered(say(lane.band.high));
  }
}

/** This function gives one line for a readout or a screen reader: the time, the title of a lane, its state and its summary. */
export function laneLine(lane: Lane, names: Pick<LaneNames, "title">, time: number, words: Partial<LensWords> = {}): string {
  return `${say(quantity(time, "s"))}. ${names.title}: ${laneText(lane, time, words)}. ${lane.summary}`.trim();
}

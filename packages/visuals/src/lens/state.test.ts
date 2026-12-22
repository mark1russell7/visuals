import { describe, expect, it } from "vitest";
import { LANE_LEVELS, LANE_STATES, laneAt, laneLine, laneText } from "./state.ts";
import { LANES, NAMES } from "./sample.ts";
import type { Lane } from "./contract.ts";

const lane = (id: string): Lane => LANES.find((one) => one.id === id)!;

describe("a lane at one time", () => {
  it("waits, then possibly knows in its band, then knows", () => {
    expect([0, 5, 10, 15, 20, 60].map((time) => laneAt(lane("tcp"), time))).toEqual([
      { state: "waits", toBand: 0, inBand: 0 },
      { state: "waits", toBand: 0.5, inBand: 0 },
      { state: "maybe", toBand: 1, inBand: 0 },
      { state: "maybe", toBand: 1, inBand: 0.5 },
      { state: "knows", toBand: 1, inBand: 1 },
      { state: "knows", toBand: 1, inBand: 1 },
    ]);
  });

  it("recovers, and tells it in its own words", () => {
    expect([1, 3, 4].map((time) => laneAt(lane("route"), time).state)).toEqual(["waits", "maybe", "recovered"]);
    expect([1, 3, 4].map((time) => laneText(lane("route"), time))).toEqual(["recovers at 2 s to 4 s", "possibly recovered now, at 2 s to 4 s", "recovered at 4 s"]);
  });

  it("gives no answer for a lane that does not learn of the fault", () => {
    expect([laneAt(lane("link"), 99).state, laneAt(lane("peer"), 99).state]).toEqual(["blind", "silent"]);
    // A lane that answers with no time shows no answer.
    expect(laneAt({ ...lane("app"), band: null }, 99)).toEqual({ state: "silent", toBand: 0, inBand: 0 });
    expect([laneText(lane("link"), 0), laneText(lane("peer"), 0)]).toEqual(["cannot see the fault", "gets no sign of the fault"]);
  });

  it("follows the place on an axis", () => {
    expect(laneAt(lane("tcp"), 5, (time) => time ** 2).toBand).toBe(0.25);
  });

  it("has a level for each state, and only a lane with an answer is ok", () => {
    expect(LANE_STATES.filter((state) => LANE_LEVELS[state] === "ok")).toEqual(["knows", "recovered"]);
    expect(LANE_STATES.filter((state) => LANE_LEVELS[state] === "over")).toEqual(["silent", "blind"]);
  });

  it("gives one line with the time, the state and the summary, in the words of the page", () => {
    expect(laneLine(lane("app"), NAMES("app"), 1)).toBe("1 s. The app: knows at 5 s. The limit of the program ends.");
    expect(laneLine(lane("app"), NAMES("app"), 6, { knows: (when) => `seit ${when}` })).toBe("6 s. The app: seit 5 s. The limit of the program ends.");
  });
});

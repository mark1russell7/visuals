import { checkRhythms, rhythmBeats, rhythmText } from "@mark1russell7/visuals/charts/rhythm";
import { describe, expect, it } from "vitest";
import { RHYTHM_SAMPLES } from "./rhythm-sample.ts";

/** This function gives the places at which each rhythm of a sample has a beat. */
const shared = (id: string): readonly string[] => {
  const { data } = RHYTHM_SAMPLES.find((sample) => sample.id === id)!;
  return rhythmBeats(data).filter(({ parts }) => parts.length === data.parts.length).map(({ exact }) => exact);
};

describe("the samples of the rhythms", () => {
  it("have no fault, and each has its own name", () => {
    for (const { data } of RHYTHM_SAMPLES) expect([checkRhythms(data), rhythmText(data) === ""]).toEqual([[], false]);
    expect(new Set(RHYTHM_SAMPLES.map(({ id }) => id)).size).toBe(RHYTHM_SAMPLES.length);
  });

  it("meet at the places that the text tells", () => {
    expect(shared("three-four")).toEqual(["0"]);
    expect(shared("five-seven")).toEqual(["0"]);
    expect(shared("four-six")).toEqual(["0", "1/2"]);
  });

  it("have their nearest beats at the places that the text tells", () => {
    for (const { id, data, read } of RHYTHM_SAMPLES.slice(0, 2)) {
      const beats = rhythmBeats(data);
      const gaps = beats.slice(1).map((beat, at) => ({ gap: beat.at - beats[at]!.at, ends: [beats[at]!.exact, beat.exact] }));
      const least = Math.min(...gaps.map(({ gap }) => gap));
      const near = gaps.filter(({ gap }) => gap < least + 1e-9).map(({ ends }) => `${ends[0]!} and ${ends[1]!}`);
      expect([id, near.some((ends) => read.includes(ends)), read.includes(`1/${String(Math.round(1 / least))} of the loop apart`)]).toEqual([id, true, true]);
    }
  });
});

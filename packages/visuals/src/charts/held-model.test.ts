import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { HELD_WORDS, checkHeld, heldPicture, heldScale, heldValueText } from "./held-model.ts";

const hours = (value: number): string => `${heldValueText(value)} h`;

describe("the picture of a held bar", () => {
  it("has a gap from the held part to the need when the held amount is short", () => {
    const picture = heldPicture({ held: 3, need: 6 }, 0, hours);
    expect(picture).toMatchObject({ state: "short", held: 0.5, upTo: 0.5, need: 1, gap: { from: 0.5, to: 1 }, short: 3, spare: 0 });
    expect(picture.text).toBe("3 h of 6 h, 3 h short");
  });

  it("has no gap and tells the spare amount when the held amount is more than the need", () => {
    const picture = heldPicture({ held: 8, need: 6 }, 0, hours);
    expect(picture).toMatchObject({ state: "met", held: 1, need: 0.75, gap: undefined, short: 0, spare: 2 });
    expect(picture.text).toBe("8 h of 6 h, 2 h spare");
  });

  it("tells that the need is met when the held amount is the need", () => {
    expect(heldPicture({ held: 6, need: 6 }, 0, hours).text).toBe("6 h of 6 h, the need is met");
  });

  it("shows the best case as a part to its end, and tells it in the text", () => {
    const picture = heldPicture({ held: 2, upTo: 5, need: 4 }, 10, hours);
    expect(picture).toMatchObject({ held: 0.2, upTo: 0.5, need: 0.4, gap: { from: 0.2, to: 0.4 }, short: 2 });
    expect(picture.text).toBe("2 h of 4 h, up to 5 h, 2 h short");
  });

  it("puts the bars of one scale on one track length, and grows a track that is too short for its values", () => {
    const bars = [
      { held: 2, need: 4 },
      { held: 1, upTo: 8, need: 4 },
    ];
    const scale = heldScale(bars);
    expect(scale).toBe(8);
    expect(heldPicture(bars[0] ?? { held: 0, need: 0 }, scale).need).toBe(0.5);
    expect(heldPicture({ held: 20, need: 4 }, scale).held).toBe(1);
  });

  it("gives an empty picture with the text of the first fault for values with a fault", () => {
    const picture = heldPicture({ held: Number.NaN, need: -1 });
    expect(picture.state).toBe("fault");
    expect(picture.faults.map((fault) => [fault.code, fault.part])).toEqual([
      ["value", "held"],
      ["value", "need"],
    ]);
    expect(picture.text).toBe(HELD_WORDS.fault("held is NaN, not a finite number of 0 or more"));
    expect(checkHeld({ held: 4, upTo: 3, need: 4 }).map((fault) => fault.code)).toEqual(["up-to"]);
  });

  it("gives a picture of zeros for a bar with no amount and no need", () => {
    expect(heldPicture({ held: 0, need: 0 })).toMatchObject({ state: "met", held: 0, need: 0, gap: undefined });
  });

  it("does not count a value with a fault in a scale", () => {
    expect(heldScale([{ held: Number.POSITIVE_INFINITY, need: 3 }, { held: -9, need: 2 }])).toBe(3);
    expect(heldScale([])).toBe(0);
  });

  it("keeps each part on the track, in its order, with a gap only for a short amount", () => {
    const amount = fc.integer({ min: 0, max: 100_000 }).map((value) => value / 10);
    fc.assert(
      fc.property(amount, amount, fc.option(amount, { nil: undefined }), amount, (held, need, more, scale) => {
        const upTo = more === undefined ? undefined : held + more;
        const picture = heldPicture({ held, need, upTo }, scale);
        expect(picture.faults).toEqual([]);
        for (const at of [picture.held, picture.upTo, picture.need]) {
          expect(at).toBeGreaterThanOrEqual(0);
          expect(at).toBeLessThanOrEqual(1);
        }
        expect(picture.upTo).toBeGreaterThanOrEqual(picture.held);
        expect(picture.gap !== undefined).toBe(need > held);
        expect(picture.short - picture.spare).toBeCloseTo(need - held, 6);
      }),
      { seed: seedOf("charts/held"), numRuns: 300 },
    );
  });
});

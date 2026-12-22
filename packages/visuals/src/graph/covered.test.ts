import { overlapOf, type Rect } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { placeBetween, touchesCovered } from "./covered.ts";

const view: Rect = { x: 0, y: 0, w: 1280, h: 800 };
const pad = 4;
/** Two controls at the top of the view, with a pocket from 400 to 700 between them, and a legend in the bottom left corner. */
const covered: readonly Rect[] = [
  { x: 10, y: 10, w: 390, h: 40 },
  { x: 700, y: 10, w: 570, h: 40 },
  { x: 10, y: 600, w: 200, h: 190 },
];

describe("placeBetween", () => {
  it("leaves a text in the pocket between two controls at its place", () => {
    const text = { x: 500, y: 14, w: 100, h: 30 };
    expect(placeBetween(text, { covered, view, pad })).toEqual(text);
  });

  it("moves a text that a control cuts into the pocket, by the smallest distance", () => {
    expect(placeBetween({ x: 380, y: 14, w: 100, h: 30 }, { covered, view, pad })).toEqual({ x: 404, y: 14, w: 100, h: 30 });
    expect(placeBetween({ x: 620, y: 14, w: 100, h: 30 }, { covered, view, pad })).toEqual({ x: 596, y: 14, w: 100, h: 30 });
  });

  it("moves a text that the legend in a corner cuts, and leaves a text next to the legend", () => {
    expect(placeBetween({ x: 190, y: 700, w: 100, h: 30 }, { covered, view, pad })).toEqual({ x: 214, y: 700, w: 100, h: 30 });
    const next = { x: 214, y: 700, w: 100, h: 30 };
    expect(placeBetween(next, { covered, view, pad })).toEqual(next);
  });

  it("gives no place to a text below a control, unless its box has a clear place", () => {
    const text = { x: 100, y: 14, w: 100, h: 30 };
    expect(placeBetween(text, { covered, view, pad })).toBeUndefined();
    expect(placeBetween(text, { covered, view, pad, box: { x: 90, y: 0, w: 200, h: 80 } })).toBeUndefined();
    expect(placeBetween(text, { covered, view, pad, box: { x: 90, y: 0, w: 200, h: 200 } })).toEqual({ ...text, y: 54 });
  });

  it("moves a text into the view, and leaves a text out of the view", () => {
    expect(placeBetween({ x: 1250, y: 300, w: 100, h: 30 }, { covered, view, pad })).toEqual({ x: 1176, y: 300, w: 100, h: 30 });
    const out = { x: 1400, y: 300, w: 100, h: 30 };
    expect(placeBetween(out, { covered, view, pad })).toEqual(out);
    // The box of the text is in the view, so the text moves into that part of the box.
    expect(placeBetween(out, { covered, view, pad, box: { x: 1000, y: 200, w: 600, h: 300 } })).toEqual({ ...out, x: 1176 });
  });

  it("never gives a place in the view that a control touches", () => {
    const rect = fc.record({ x: fc.integer({ min: -100, max: 1300 }), y: fc.integer({ min: -100, max: 850 }), w: fc.integer({ min: 1, max: 300 }), h: fc.integer({ min: 1, max: 120 }) });
    fc.assert(
      fc.property(rect, fc.array(rect, { maxLength: 6 }), fc.option(rect, { nil: undefined }), (text, parts, box) => {
        const at = placeBetween(text, { covered: parts, view, box, pad });
        if (at === undefined) return;
        expect([at.w, at.h]).toEqual([text.w, text.h]);
        const seen = overlapOf(at, view);
        if (seen.x > 0 && seen.y > 0) expect(touchesCovered(at, parts, pad)).toBe(false);
        else expect(at).toEqual(text);
      }),
    );
  });
});

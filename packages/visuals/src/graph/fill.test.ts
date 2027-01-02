import type { Rect } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { aimFill, aimRects, type AimFrame } from "./aim.ts";
import { FIT_PADDING, fitRect, rectToScreen, showsRect, type PictureView } from "./camera.ts";
import { FULL_AREA, SEEN_CARD, fillArea, filledPart } from "./fill.ts";

const LEAST = 0.7;
const options = { least: LEAST, most: 1.25, padding: 12 };
const phone = (w: number, h = 611): Rect => ({ x: 0, y: 0, w, h });

/** Real places of cards, from a browser with a wide font. The first card has no card below it in its column, and a wide gap is next to it. */
const GAP: readonly Rect[] = (
  [
    [0, 0, 352, 151], [0, -242, 294, 228], [-308, -242, 294, 264], [-322, 179, 294, 377], [380, -280, 574, 829],
    [-322, 570, 294, 264], [-192, -627, 294, 115], [380, 563, 294, 264], [-618, -475, 294, 115], [-322, 848, 294, 264],
  ] as const
).map(([x, y, w, h]) => ({ x, y, w, h }));

/** Columns of cards. A gap between two cards is 14 or 300. */
const columns = fc.array(fc.array(fc.tuple(fc.integer({ min: 90, max: 420 }), fc.integer({ min: 0, max: 5 })), { minLength: 2, maxLength: 8 }), { minLength: 1, maxLength: 5 }).map((all) =>
  all.flatMap((cards, column): Rect[] => {
    let y = 0;
    return cards.map(([h, gap]) => {
      const card = { x: column * 308, y, w: 294, h };
      y += h + (gap === 0 ? 300 : 14);
      return card;
    });
  }),
);

/** The least part of an area that a view fills when it fills the part `FULL_AREA` of the area in the padding. */
const fullOf = (area: Rect, padding: number): number => FULL_AREA * Math.min((area.w - 2 * padding) / area.w, (area.h - 2 * padding) / area.h);

/** A large picture with rows of cards that are not in line. */
const grid = (count: number, w: number, h: number): Rect[] =>
  Array.from({ length: count }, (_, i) => ({ x: (i % 40) * (w + 14) + (i % 7), y: Math.floor(i / 40) * (h + 14) + (i % 11), w, h: h - (i % 5) }));

describe("fillArea", () => {
  it.each([360, 375, 390, 412, 430, 1280])("fills a screen of %i px across a gap of the picture", (width) => {
    const area = phone(width);
    const view = fillArea(GAP[0]!, GAP, area, options);
    expect(filledPart(view, GAP, area)).toBeGreaterThanOrEqual(0.8);
    expect(showsRect(view, GAP[0]!, area, options.padding - 1e-6)).toBe(true);
    expect(view.k).toBeGreaterThanOrEqual(LEAST);
  });

  it.each([360, 375, 390, 412, 430])("fills a screen of %i px that the frame of the first card leaves empty", (width) => {
    const area = phone(width);
    const frame: AimFrame = { bounds: area, area, view: { x: 0, y: 0, k: 1 }, limits: { min: 0.05, max: 8 } };
    expect(filledPart(aimRects([GAP[0]!], { least: LEAST, most: 1.25, cover: GAP })(frame), GAP, area)).toBeLessThan(0.75);
    expect(filledPart(aimFill(GAP[0]!, GAP, options)(frame), GAP, area)).toBeGreaterThanOrEqual(0.9);
  });

  it("keeps the rectangle whole at a zoom that a person reads, for each picture", () => {
    fc.assert(
      fc.property(columns, fc.nat(), fc.constantFrom(360, 375, 390, 412, 430, 1280), (cards, at, width) => {
        const keep = cards[at % cards.length]!;
        const area: Rect = { x: 30, y: 120, w: width, h: 640 };
        const view = fillArea(keep, cards, area, options);
        expect(view.k).toBeGreaterThanOrEqual(LEAST);
        expect(view.k).toBeLessThanOrEqual(options.most);
        expect(showsRect(view, keep, area, options.padding - 1e-6)).toBe(true);
      }),
    );
  });

  it("is as full as each other view that keeps the rectangle whole, or it is full", () => {
    const part = fc.double({ min: 0, max: 1, noNaN: true });
    fc.assert(
      fc.property(columns, fc.nat(), fc.constantFrom(360, 430, 1280), part, part, (cards, at, width, right, down) => {
        const keep = cards[at % cards.length]!;
        const area = phone(width);
        const inner: Rect = { x: 12, y: 12, w: width - 24, h: area.h - 24 };
        const view = fillArea(keep, cards, area, options);
        const x = inner.x + right * (inner.w - keep.w * LEAST);
        const y = inner.y + down * (inner.h - keep.h * LEAST);
        const other: PictureView = { x: x - keep.x * LEAST, y: y - keep.y * LEAST, k: LEAST };
        // A card with a thin edge on the screen does not count, so the other view reads only the cards that a person sees.
        const seen = cards.filter((card) => {
          const shown = rectToScreen(other, card);
          const wide = Math.min(shown.x + shown.w, inner.x + inner.w) - Math.max(shown.x, inner.x);
          return wide >= SEEN_CARD && Math.min(shown.y + shown.h, inner.y + inner.h) - Math.max(shown.y, inner.y) >= SEEN_CARD;
        });
        const all = cards.every((card) => showsRect(view, card, area));
        if (!all) expect(filledPart(view, cards, inner)).toBeGreaterThanOrEqual(Math.min(FULL_AREA, filledPart(other, seen, inner)) - 1e-6);
      }),
    );
  });

  it.each([
    ["the smallest zoom of the stage is larger than the least zoom", { least: LEAST, limits: { min: 1, max: 4 } }],
    ["the least zoom is the smallest zoom of the stage", { least: 0.01 }],
  ])("keeps the rectangle whole when %s", (_, more) => {
    const cards = Array.from({ length: 3000 }, (__, i) => ({ x: i * 308, y: 0, w: 294, h: 500 }));
    const view = fillArea(cards[0]!, cards, phone(390), more);
    expect(showsRect(view, cards[0]!, phone(390), FIT_PADDING - 1e-6)).toBe(true);
  });

  it("shows all cards when they fit at the least zoom, as `fitRect` does", () => {
    const cards = [{ x: 0, y: 0, w: 200, h: 100 }, { x: 0, y: 120, w: 200, h: 100 }];
    expect(fillArea(cards[0]!, cards, phone(390), options)).toEqual(fitRect({ x: 0, y: 0, w: 200, h: 220 }, phone(390), options));
    expect(fillArea(cards[0]!, [], phone(390), options)).toEqual(fitRect(cards[0]!, phone(390), options));
  });

  it("shows the most whole cards of the full views", () => {
    // Each place along the column is full. A place between two cards cuts a card at each edge.
    const column = Array.from({ length: 9 }, (_, i) => ({ x: 0, y: i * 210, w: 294, h: 200 }));
    const view = fillArea(column[4]!, column, phone(230), options);
    expect(view.k).toBe(LEAST);
    expect(column.filter((card) => showsRect(view, card, phone(230)))).toHaveLength(4);
  });

  it("makes the picture larger when a column of cards is thinner than the screen at the least zoom", () => {
    const column = Array.from({ length: 9 }, (_, i) => ({ x: 0, y: i * 210, w: 294, h: 200 }));
    const view = fillArea(column[4]!, column, phone(390), options);
    expect(view.k).toBeGreaterThan(1);
    expect(filledPart(view, column, phone(390))).toBeGreaterThanOrEqual(fullOf(phone(390), 12) - 1e-9);
  });

  it("shows the start of a rectangle that is too large for the area at the least zoom", () => {
    const keep = { x: 100, y: 50, w: 900, h: 2000 };
    const view = fillArea(keep, [keep, { x: 1100, y: 50, w: 300, h: 300 }], phone(390), { least: LEAST });
    const shown = rectToScreen(view, keep);
    expect(shown.x).toBeCloseTo(FIT_PADDING, 9);
    expect(shown.y).toBeCloseTo(FIT_PADDING, 9);
    expect(view.k).toBe(LEAST);
  });

  // The time of a shared computer is not a measure, so the gate of the time is for CI only.
  it.runIf(process.env["CI"] !== undefined).each([
    ["2000 cards", 294, 180],
    ["2000 very small cards", 60, 20],
  ])("takes less than 20 ms for %s", (_, w, h) => {
    const cards = grid(2000, w, h);
    for (const width of [360, 1280]) {
      const times = Array.from({ length: 9 }, () => {
        const from = performance.now();
        fillArea(cards[1020]!, cards, phone(width), options);
        return performance.now() - from;
      });
      expect(times.sort((a, b) => a - b)[4]).toBeLessThan(20);
    }
  });
});

describe("filledPart", () => {
  it("gives the smaller part of the width and of the height, and 0 with no card on the screen", () => {
    const view = { x: 0, y: 0, k: 1 };
    const area = { x: 0, y: 0, w: 100, h: 100 };
    expect(filledPart(view, [{ x: 10, y: 0, w: 20, h: 100 }, { x: 50, y: 0, w: 90, h: 10 }], area)).toBe(0.9);
    expect(filledPart(view, [{ x: 0, y: 20, w: 100, h: 30 }], area)).toBe(0.3);
    expect(filledPart(view, [{ x: 100, y: 0, w: 20, h: 100 }], area)).toBe(0);
    expect(filledPart(view, [], area)).toBe(0);
  });
});

describe("aimFill", () => {
  it("gives the view of `fillArea` for the free area and the limits of the stage", () => {
    const area = { x: 0, y: 40, w: 390, h: 600 };
    const frame: AimFrame = { bounds: area, area, view: { x: 0, y: 0, k: 1 }, limits: { min: 0.9, max: 4 } };
    expect(aimFill(GAP[0]!, GAP, options)(frame)).toEqual(fillArea(GAP[0]!, GAP, area, { ...options, limits: frame.limits }));
    expect(aimFill(GAP[0]!, GAP, options)(frame).k).toBeGreaterThanOrEqual(0.9);
  });
});

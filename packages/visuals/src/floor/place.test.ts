import type { Rect } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FLOOR_GAP, FLOOR_SIDES, floorRect, floorSide, isFloorFree, placeFloorPanel } from "./place.ts";

/** The seed of each property. A failure thus comes again at each run. */
const RUNS = { seed: seedOf("floor/place"), numRuns: 300 } as const;

/** The space between two rectangles on the axis where it is larger. It is negative for two rectangles with a common area. */
const space = (a: Rect, b: Rect): number => Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);

const rect = fc.record({ x: uniformDouble({ min: -40, max: 40 }), y: uniformDouble({ min: -40, max: 40 }), w: uniformDouble({ min: 0, max: 14 }), h: uniformDouble({ min: 0, max: 14 }) });
const size = fc.record({ width: uniformDouble({ min: 3, max: 14 }), height: uniformDouble({ min: 2, max: 16 }) });

describe("placeFloorPanel", () => {
  it("never covers its mark or an open panel, for a sequence of pinned panels", () => {
    fc.assert(
      fc.property(fc.array(fc.record({ mark: rect, size }), { minLength: 1, maxLength: 7 }), fc.array(rect, { maxLength: 12 }), (each, avoid) => {
        const panels: Rect[] = [];
        for (const { mark, size: wanted } of each) {
          const { box } = placeFloorPanel(mark, wanted, { panels, avoid });
          expect(box.w).toBe(wanted.width);
          expect(box.h).toBe(wanted.height);
          for (const other of [mark, ...panels]) expect(space(box, other)).toBeGreaterThanOrEqual(FLOOR_GAP - 1e-6);
          expect(isFloorFree(box, mark, panels)).toBe(true);
          panels.push(box);
        }
      }),
      RUNS,
    );
  });

  it("is never behind its mark", () => {
    fc.assert(
      fc.property(rect, size, fc.array(rect, { maxLength: 4 }), (mark, wanted, panels) => {
        const { box } = placeFloorPanel(mark, wanted, { panels });
        const beside = box.x >= mark.x + mark.w || box.x + box.w <= mark.x;
        expect(beside || box.y >= mark.y + mark.h).toBe(true);
      }),
      RUNS,
    );
  });

  it("moves with its scene", () => {
    fc.assert(
      fc.property(rect, size, fc.array(rect, { maxLength: 4 }), fc.integer({ min: -64, max: 64 }), (mark, wanted, panels, by) => {
        const move = (one: Rect): Rect => ({ ...one, x: one.x + by });
        const { box } = placeFloorPanel(mark, wanted, { panels });
        const moved = placeFloorPanel(move(mark), wanted, { panels: panels.map(move) });
        // Two places with equal lines can change their sequence by the error of a binary number, so the property compares the lines.
        const length = (one: { readonly line: readonly [{ x: number; y: number }, { x: number; y: number }] }): number => Math.hypot(one.line[1].x - one.line[0].x, one.line[1].y - one.line[0].y);
        expect(length(moved)).toBeCloseTo(length(placeFloorPanel(mark, wanted, { panels })), 5);
        expect(box.w).toBe(moved.box.w);
      }),
      RUNS,
    );
  });

  it("puts a panel on the side that the caller asks for, also with no place in its reach", () => {
    fc.assert(
      fc.property(rect, size, fc.array(rect, { maxLength: 8 }), fc.constantFrom(...FLOOR_SIDES, "above" as const), (mark, wanted, panels, side) => {
        const place = placeFloorPanel(mark, wanted, { panels, sides: [side] });
        expect(place.side).toBe(side);
        expect(floorSide(mark, place.box, side)).toBe(side);
        expect(isFloorFree(place.box, mark, panels)).toBe(true);
      }),
      RUNS,
    );
  });

  const mark = { x: 0, y: 0, w: 10, h: 10 };
  const wanted = { width: 10, height: 8 };

  it("puts the first panel in front of its mark", () => {
    expect(placeFloorPanel(mark, wanted).box).toEqual({ x: 0, y: 10 + FLOOR_GAP, w: 10, h: 8 });
  });

  it("keeps off a different mark when a different place is in its reach", () => {
    const front = { x: -10, y: 12, w: 30, h: 10 };
    const { box } = placeFloorPanel(mark, wanted, { avoid: [front] });
    expect(space(box, front)).toBeGreaterThanOrEqual(0);
    expect(box.x).toBe(10 + FLOOR_GAP);
  });

  it("stays near a mark that a larger mark holds", () => {
    const { box } = placeFloorPanel({ x: 4, y: 4, w: 2, h: 2 }, wanted, { avoid: [mark] });
    expect(box.y).toBeCloseTo(6 + FLOOR_GAP);
  });

  it("goes out on the side that the caller asks for when no place is in its reach", () => {
    const wall = { x: -100, y: -100, w: 200, h: 200 };
    const at = (side: "right" | "left" | "above"): Rect => placeFloorPanel(mark, wanted, { panels: [wall], sides: [side] }).box;
    expect(at("right").x).toBe(100 + FLOOR_GAP);
    expect(at("left").x).toBe(-100 - FLOOR_GAP - 10);
    expect(at("above").y).toBe(-100 - FLOOR_GAP - 8);
    // The front is the first choice when it is one of the sides.
    expect(placeFloorPanel(mark, wanted, { panels: [wall], sides: ["right", "below"] }).side).toBe("below");
  });

  it("goes in front of each open panel when no place is in its reach", () => {
    const wall = { x: -100, y: -100, w: 200, h: 200 };
    const { box, line } = placeFloorPanel(mark, wanted, { panels: [wall] });
    expect(box.y).toBe(100 + FLOOR_GAP);
    expect(line[0].y).toBe(10);
  });
});

describe("floorSide", () => {
  const mark = { x: 0, y: 0, w: 10, h: 10 };

  it("gives the side of a panel", () => {
    expect(floorSide(mark, { x: 0, y: 11, w: 10, h: 8 })).toBe("below");
    expect(floorSide(mark, { x: 11, y: 0, w: 10, h: 8 })).toBe("right");
    expect(floorSide(mark, { x: -11, y: 0, w: 10, h: 8 })).toBe("left");
    expect(floorSide(mark, { x: 0, y: -9, w: 10, h: 8 })).toBe("above");
  });

  it("keeps the last side of a panel at a corner, while the panel is on that side", () => {
    const corner = { x: 11, y: 11, w: 10, h: 8 };
    expect(floorSide(mark, corner)).toBe("below");
    expect(floorSide(mark, corner, "right")).toBe("right");
    expect(floorSide(mark, corner, "left")).toBe("below");
  });
});

describe("floorRect", () => {
  it("gives the rectangle below the points", () => {
    expect(floorRect([{ x: 1, y: 9, z: 2 }, { x: 4, y: 0, z: -3 }])).toEqual({ x: 1, y: -3, w: 3, h: 5 });
  });

  it("gives no rectangle for no points", () => {
    expect(floorRect([])).toBeUndefined();
  });
});

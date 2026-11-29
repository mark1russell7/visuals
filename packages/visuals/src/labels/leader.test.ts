import { overlapOf, type Rect } from "@mark1russell7/layout-contract";
import { describe, expect, it } from "vitest";
import { LEADER_GAP, LEADER_REACH, LEADER_SIDES, LEADER_TRIES, leaderLine, leaderPlaces, placeLeader, type LeaderPlace } from "./leader.ts";

/** A box of 20 by 10 units at the origin. Its middle is at 10 and 5. */
const BOX: Rect = { x: 0, y: 0, w: 20, h: 10 };
/** A label of 10 by 4 units. */
const SIZE = { width: 10, height: 4 };
const OPTIONS = { gap: 6, reach: 20 };

/** This function gives the length of the line of a place. */
function lengthOf(place: LeaderPlace): number {
  const [from, to] = place.line;
  return Math.hypot(to.x - from.x, to.y - from.y);
}

describe("leaderLine", () => {
  it("goes from the point of the box nearest to the middle of the label, to the point of the label nearest to that point", () => {
    expect(leaderLine(BOX, { x: 30, y: 20, w: 10, h: 4 })).toEqual([
      { x: 20, y: 10 },
      { x: 30, y: 20 },
    ]);
    expect(leaderLine(BOX, { x: 5, y: -10, w: 10, h: 4 })).toEqual([
      { x: 10, y: 0 },
      { x: 10, y: -6 },
    ]);
  });

  it("has the length 0 for a label on its box", () => {
    expect(leaderLine(BOX, { x: 5, y: 2, w: 4, h: 4 })).toEqual([
      { x: 7, y: 4 },
      { x: 7, y: 4 },
    ]);
  });
});

describe("leaderPlaces", () => {
  const places = leaderPlaces(BOX, SIZE, OPTIONS);

  it("starts with the places at the gap, the places with the middle nearest to the middle of the box first", () => {
    // Each place at the gap has a line of 6 units. The middles below and above the box are nearer than the middles at its sides.
    expect(places.slice(0, 2).map((place) => [place.side, place.box])).toEqual([
      ["below", { x: 5, y: 16, w: 10, h: 4 }],
      ["above", { x: 5, y: -10, w: 10, h: 4 }],
    ]);
    const atGap = places.filter((place) => lengthOf(place) === 6);
    expect(atGap.map((place) => place.side)).toContain("right");
    expect(atGap.map((place) => place.side)).toContain("left");
    const right = atGap.findIndex((place) => place.side === "right" && place.box.y === 3);
    expect(atGap[right]?.box).toEqual({ x: 26, y: 3, w: 10, h: 4 });
    // The place right of the box comes before the place left of it, at the same distance.
    expect(right).toBeLessThan(atGap.findIndex((place) => place.side === "left" && place.box.y === 3));
    expect(places[0]!.line).toEqual([
      { x: 10, y: 10 },
      { x: 10, y: 16 },
    ]);
  });

  it("gives the places from the shortest line to the longest line, each not longer than the reach and off the box", () => {
    expect(places.length).toBeGreaterThan(4);
    const lengths = places.map(lengthOf);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(Math.max(...lengths)).toBeLessThanOrEqual(OPTIONS.reach);
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(OPTIONS.gap);
    for (const place of places) {
      const overlap = overlapOf(place.box, BOX);
      expect(overlap.x > 0 && overlap.y > 0).toBe(false);
    }
  });

  it("gives a place on each side in a step of the height of the label, or in the step of the options", () => {
    const right = places.filter((place) => place.side === "right" && place.box.x === 26).map((place) => place.box.y);
    expect(right).toContain(3 + 4);
    expect(right).toContain(3 - 4);
    const stepped = leaderPlaces(BOX, SIZE, { ...OPTIONS, step: 1 }).filter((place) => place.side === "right" && place.box.x === 26).map((place) => place.box.y);
    expect(stepped).toContain(4);
  });

  it("uses only the sides of the options", () => {
    const right = leaderPlaces(BOX, SIZE, { ...OPTIONS, sides: ["right"] });
    expect(new Set(right.map((place) => place.side))).toEqual(new Set(["right"]));
  });

  it("gives no place for a label with no size, or for a reach shorter than the gap", () => {
    expect(leaderPlaces(BOX, { width: 0, height: 4 })).toEqual([]);
    expect(leaderPlaces(BOX, SIZE, { gap: 10, reach: 5 })).toEqual([]);
  });

  it("has defaults for the gap, the reach, the sides and the tries", () => {
    expect([LEADER_GAP, LEADER_REACH, LEADER_TRIES]).toEqual([6, 96, 64]);
    expect(LEADER_SIDES).toEqual(["right", "left", "below", "above"]);
    expect(leaderPlaces(BOX, SIZE)[0]!.line).toEqual([
      { x: 10, y: 10 },
      { x: 10, y: 16 },
    ]);
  });
});

describe("placeLeader", () => {
  it("gives the first place that the function accepts", () => {
    expect(placeLeader(BOX, SIZE, () => true, OPTIONS)?.side).toBe("below");
    expect(placeLeader(BOX, SIZE, (place) => place.side !== "below", OPTIONS)?.side).toBe("above");
  });

  it("tries at most the number of tries of the options", () => {
    const seen: LeaderPlace[] = [];
    const rightOnly = (place: LeaderPlace): boolean => {
      seen.push(place);
      return place.side === "right";
    };
    expect(placeLeader(BOX, SIZE, rightOnly, { ...OPTIONS, tries: 2 })).toBeUndefined();
    expect(seen).toHaveLength(2);
    expect(placeLeader(BOX, SIZE, () => false, OPTIONS)).toBeUndefined();
  });
});

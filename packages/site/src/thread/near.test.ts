import { pathOf, type LayoutBox, type PictureRoute } from "@mark1russell7/layout-contract";
import { describe, expect, it } from "vitest";
import { NEAR_LINE, nearLines } from "./near.ts";

const box = (id: string, x: number, y: number, parent?: string): LayoutBox => ({ id, x, y, w: 40, h: 40, ...(parent === undefined ? {} : { parent }) });
const line = (id: string, source: string, target: string, y: number): PictureRoute => ({ id, source, target, path: pathOf([{ x: 40, y }, { x: 600, y }]) });

/** Three rows with a line from the left card to the right card. The line of the last row goes to the card of the first row. */
const BOXES = [0, 1, 2].flatMap((row) => [box(`l${String(row)}`, 0, row * 200), box(`r${String(row)}`, 600, row * 200)]);
const ROUTES = [line("a", "l0", "r0", 20), line("b", "l1", "r1", 220), line("c", "l2", "r0", 420)];
const near = (after: readonly LayoutBox[], bundle = false, before: readonly LayoutBox[] = BOXES): string[] => [...nearLines(ROUTES, before, after, bundle)].sort();

describe("nearLines", () => {
  it("gives no line when no card moved", () => {
    expect(near(BOXES.map((one) => ({ ...one })))).toEqual([]);
  });

  it("gives the line of a card that moved", () => {
    expect(near(BOXES.map((one) => (one.id === "r1" ? box("r1", 640, 200) : one)))).toEqual(["b"]);
  });

  it("gives the line at the row of a card that moved", () => {
    const rows = [...BOXES.filter((one) => one.id !== "l1"), box("card", 0, 200), box("l1", 0, 200, "card")];
    expect(near(rows.map((one) => (one.id === "card" || one.id === "l1" ? { ...one, x: 0, y: 260 } : one)), false, rows)).toEqual(["b"]);
  });

  it("gives the lines near the old place and near the new place of a card", () => {
    expect(near([...BOXES, box("free", 300, 200)], false, [...BOXES, box("free", 300, 0)])).toEqual(["a", "b"]);
  });

  it("gives the lines near a new card, to the distance NEAR_LINE", () => {
    // The top of the card is below the line of the first row.
    expect(near([...BOXES, box("free", 300, 20 + NEAR_LINE)])).toEqual(["a"]);
    expect(near([...BOXES, box("free", 300, 21 + NEAR_LINE)])).toEqual([]);
  });

  it("keeps the lines to one target together with `bundle`", () => {
    expect(near([...BOXES, box("free", 300, 0)])).toEqual(["a"]);
    expect(near([...BOXES, box("free", 300, 0)], true)).toEqual(["a", "c"]);
  });
});

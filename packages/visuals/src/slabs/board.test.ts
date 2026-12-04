import { describe, expect, it } from "vitest";
import { drawnCorners, itemsUnder, placedStacks, SLAB_ANGLES, slabViews, stackBase, stackFootprint, stackOrder, stackOverlaps, type SlabBoard, type SlabBox } from "./board.ts";

interface Named extends SlabBox {
  readonly name: string;
}

/** A root with two children, and a grandchild in the first child. Each layout holds its children 24 units in. */
const boxes: Named[] = [
  { id: "root", name: "root", depth: 0, x: 0, y: 0, w: 400, h: 300 },
  { id: "a", name: "zeta", depth: 1, x: 24, y: 24, w: 180, h: 120 },
  { id: "b", name: "alpha", depth: 1, x: 216, y: 24, w: 160, h: 120 },
  { id: "a1", name: "a1", depth: 2, x: 48, y: 48, w: 60, h: 60 },
];
const board: SlabBoard<Named, string> = { bounds: { width: 400, height: 300 }, boxes, stacks: { root: ["r1", "r2", "r3"], a: ["a1", "a2"], a1: ["x"] } };

describe("a board of slabs", () => {
  it("puts the footprint of a stack at the east end of the band at the north edge", () => {
    expect(stackFootprint(boxes[0] as Named)).toEqual({ x: 356, z: 3, w: 36, d: 18 });
  });

  it("starts each stack on the top of the deepest slab, and an empty board at 0", () => {
    expect(stackBase(board)).toBe(30);
    expect(stackBase({ bounds: { width: 0, height: 0 }, boxes: [], stacks: {} })).toBe(0);
  });

  it("places each stack that has a box, with its plinth and its top", () => {
    const placed = placedStacks({ ...board, stacks: { ...board.stacks, ghost: ["g"] } });
    expect(placed.map((s) => s.box.id)).toEqual(["root", "a", "a1"]);
    expect(placed[0]).toMatchObject({ from: 10, base: 30, top: 90, items: ["r1", "r2", "r3"] });
    expect(placed[2]).toMatchObject({ from: 30, base: 30, top: 50 });
  });

  it("gives the corners of each slab and of each stack with its plinth", () => {
    const corners = drawnCorners(board);
    expect(corners).toHaveLength(8 * boxes.length + 8 * 3);
    expect(Math.max(...corners.map((p) => p.y))).toBe(90);
    expect(Math.min(...corners.map((p) => p.y))).toBe(0);
  });

  it("finds no overlap when each stack stands in the free band", () => {
    expect(stackOverlaps(board)).toEqual([]);
  });

  // The probe of the class: a mark on a box cuts into a child box
  it("finds a stack that cuts into a child box, and a stack with no box", () => {
    const cut: Named = { id: "c", name: "c", depth: 1, x: 330, y: 5, w: 40, h: 40 };
    expect(stackOverlaps({ ...board, boxes: [...boxes, cut], stacks: { ...board.stacks, ghost: ["g"] } })).toEqual([
      { spot: "root", count: 3, child: "c" },
      { spot: "ghost", count: 1, child: "missing" },
    ]);
  });

  it("orders the stacks from the tallest, then by the label, then by the id", () => {
    expect(stackOrder(board)).toEqual(["root", "a", "a1"]);
    const tie: SlabBoard<Named, string> = { ...board, stacks: { a: ["1", "2"], b: ["1", "2"], ghost: ["1", "2", "3"] } };
    expect(stackOrder(tie)).toEqual(["a", "b"]);
    expect(stackOrder(tie, (box) => box.name)).toEqual(["b", "a"]);
  });

  it("gives the items of a box and of each box that it holds, in the order of the stacks", () => {
    const [root, a, b, a1] = boxes as [Named, Named, Named, Named];
    expect(itemsUnder(board, root)).toEqual(["r1", "r2", "r3", "a1", "a2", "x"]);
    expect(itemsUnder(board, a)).toEqual(["a1", "a2", "x"]);
    expect(itemsUnder(board, a1)).toEqual(["x"]);
    expect(itemsUnder(board, b)).toEqual([]);
  });

  it("gives the tilt view of a wide screen and the upright view of a tall screen", () => {
    const frame = { extent: { corners: drawnCorners(board), center: { x: 200, y: 0, z: 150 } }, fieldOfView: 32, aspect: 1.5 };
    expect(slabViews(false).tilt(frame)).toMatchObject(SLAB_ANGLES.wide);
    expect(slabViews(true).tilt(frame)).toMatchObject(SLAB_ANGLES.tall);
    expect(slabViews(true).flat(frame)).toMatchObject(SLAB_ANGLES.flat);
    expect(slabViews(false).tilt(frame).distance).toBeGreaterThan(0);
  });
});

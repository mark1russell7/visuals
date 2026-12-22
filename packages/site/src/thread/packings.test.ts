import { strategyCatalog } from "@mark1russell7/packing/strategy-catalog";
import fc from "fast-check";
import type { LayoutRef, NodeSpec, PlacedNode } from "ireko";
import { describe, expect, it } from "vitest";
import { THREAD_FEATURES } from "./nest.ts";
import { packingStrategies } from "./packings.ts";
import { threadEngine } from "./place.ts";

/** The gap between two boxes, and the padding of the frame, in these tests. */
const GAP = 12;
const PADDING = 14;

interface Box {
  readonly width: number;
  readonly height: number;
}

const boxList = fc.array(fc.record({ width: fc.integer({ min: 1, max: 400 }), height: fc.integer({ min: 1, max: 300 }) }), { minLength: 1, maxLength: 25 });

/** This function tells if two boxes have the gap between them on one axis or more. */
const apart = (a: PlacedNode, b: PlacedNode): boolean =>
  Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width), b.y - (a.y + a.height), a.y - (b.y + b.height)) >= GAP - 1e-6;

/** This function places boxes as the children of one node, with a layout of the engine of the thread picture. */
function place(type: string, boxes: readonly Box[], options: Record<string, unknown> = {}, mode: "nested" | "linked" = "nested"): { frame: PlacedNode; children: PlacedNode[]; issues: readonly unknown[] } {
  const root: NodeSpec = {
    id: "frame",
    mode,
    size: { width: 40, height: 20 },
    layout: { type, gap: GAP, padding: PADDING, ...options } as unknown as LayoutRef,
    children: boxes.map((size, index) => ({ id: `box${String(index)}`, size })),
  };
  const { nodes, issues } = threadEngine().layout({ root });
  const frame = nodes.find((node) => node.id === "frame");
  if (frame === undefined) throw new Error("the frame has no place");
  return { frame, children: boxes.map((_size, index) => nodes.find((node) => node.id === `box${String(index)}`)!), issues };
}

describe("the packers as layouts of a group", () => {
  it("have the names of the strategy catalog of the packing engine", () => {
    const names = packingStrategies.map((strategy) => strategy.type);
    expect(names).toEqual(["skyline", "maxrects", "guillotine", "shelf"]);
    const known = new Set(strategyCatalog.strategies.map((entry) => entry.id));
    expect(names.filter((name) => !known.has(name))).toEqual([]);
    expect(THREAD_FEATURES).toContain("packers");
  });

  for (const { type } of packingStrategies) {
    describe(type, () => {
      it("keeps the gap between the boxes, the size of each box, and each box in the frame", () => {
        fc.assert(
          fc.property(boxList, (boxes) => {
            const { frame, children, issues } = place(type, boxes);
            expect(issues).toEqual([]);
            children.forEach((child, index) => {
              expect({ width: child.width, height: child.height }).toEqual(boxes[index]);
              expect(child.x).toBeGreaterThanOrEqual(frame.x + PADDING - 1e-6);
              expect(child.y).toBeGreaterThanOrEqual(frame.y + PADDING - 1e-6);
              expect(child.x + child.width).toBeLessThanOrEqual(frame.x + frame.width - PADDING + 1e-6);
              expect(child.y + child.height).toBeLessThanOrEqual(frame.y + frame.height - PADDING + 1e-6);
              for (const other of children.slice(index + 1)) expect(apart(child, other), `${child.id} and ${other.id}`).toBe(true);
            });
          }),
          { numRuns: 60 },
        );
      });

      it("gives the same places for the same boxes", () => {
        const boxes = Array.from({ length: 14 }, (_unused, index) => ({ width: 60 + ((index * 37) % 90), height: 30 + ((index * 53) % 70) }));
        expect(place(type, boxes).children).toEqual(place(type, boxes).children);
      });

      it("reads the option `shape`: a wide target gives a wider frame than a high one", () => {
        const boxes = Array.from({ length: 24 }, () => ({ width: 80, height: 50 }));
        const shapeOf = (shape: number): number => {
          const { frame } = place(type, boxes, { shape });
          return frame.width / frame.height;
        };
        expect(shapeOf(3)).toBeGreaterThan(1.5);
        expect(shapeOf(1 / 3)).toBeLessThan(1 / 1.5);
        expect(place(type, boxes, { shape: 0 }).issues).toMatchObject([{ code: "INVALID_OPTION" }]);
      });

      it("puts the children of a linked node below it, in the middle, at the distance of the option", () => {
        const boxes = Array.from({ length: 5 }, () => ({ width: 80, height: 50 }));
        const near = place(type, boxes, {}, "linked");
        const far = place(type, boxes, { distance: 90 }, "linked");
        const topOf = (made: typeof near): number => Math.min(...made.children.map((child) => child.y)) - (made.frame.y + made.frame.height);
        expect(topOf(near)).toBeCloseTo(1.5 * GAP);
        expect(topOf(far)).toBeCloseTo(90);
        const left = Math.min(...near.children.map((child) => child.x));
        const right = Math.max(...near.children.map((child) => child.x + child.width));
        expect((left + right) / 2).toBeCloseTo(near.frame.x + near.frame.width / 2);
      });
    });
  }

  it("use less area than one grid for boxes of different sizes", () => {
    const boxes = Array.from({ length: 18 }, (_unused, index) => (index % 3 === 0 ? { width: 260, height: 40 } : { width: 70, height: index % 3 === 1 ? 150 : 60 }));
    const area = (type: string): number => {
      const { frame } = place(type, boxes);
      return frame.width * frame.height;
    };
    for (const { type } of packingStrategies) expect(area(type), type).toBeLessThan(area("grid"));
  });
});

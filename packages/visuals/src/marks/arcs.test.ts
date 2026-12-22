import { distance3 } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ARC_SHAPES, ARC_STYLES, arcBeams, arcPoints } from "./arcs.ts";

const seed = seedOf("marks-arcs");
const value = fc.double({ min: -100, max: 100, noNaN: true });
const point = fc.record({ x: value, y: value, z: value });
const style = fc.constantFrom(...ARC_STYLES);

describe("arcPoints", () => {
  it("starts and ends exactly at the two ends, and is never below the straight line", () => {
    fc.assert(
      fc.property(point, point, fc.integer({ min: 1, max: 40 }), (from, to, steps) => {
        const points = arcPoints(from, to, { steps });
        expect(points).toHaveLength(steps + 1);
        expect([points[0], points.at(-1)]).toEqual([from, to]);
        points.forEach((each, index) => {
          expect(each.y).toBeGreaterThan(from.y + ((to.y - from.y) * index) / steps - 1e-9);
        });
      }),
      { seed },
    );
  });

  it("rises with the flat distance, to the largest rise", () => {
    const [from, to] = [
      { x: 0, y: 0, z: 0 },
      { x: 30, y: 0, z: 40 },
    ];
    expect(arcPoints(from, to)[5]?.y).toBeCloseTo(14, 9);
    expect(arcPoints(from, to, { mostRise: 6 })[5]?.y).toBe(6);
    expect(arcPoints(from, to, { mostRise: 6 }, 1.5)[5]?.y).toBe(9);
  });
});

describe("arcBeams", () => {
  it("fills the part of the arc that its style tells, from the start to the end", () => {
    fc.assert(
      fc.property(point, point, style, (from, to, name) => {
        const shape = ARC_SHAPES[name];
        const points = arcPoints(from, to, {}, shape.lift);
        const beams = arcBeams({ from: { record: "a", at: from }, to: { record: "b", at: to } }, name);
        const whole = points.slice(1).reduce((sum, each, index) => sum + distance3(points[index] ?? each, each), 0);
        const filled = beams.reduce((sum, beam) => sum + distance3(beam.from, beam.to), 0);
        expect(beams).toHaveLength(10 * shape.beams);
        expect(filled).toBeCloseTo(whole * shape.fill, 6);
        beams.forEach((beam, index) => {
          expect(beam.part).toBeGreaterThan(beams[index - 1]?.part ?? 0);
          expect(beam.part).toBeLessThan(1);
        });
      }),
      { seed },
    );
  });
});

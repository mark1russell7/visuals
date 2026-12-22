import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkCapacity } from "./check.ts";
import { beltGate, lanePaths, spreadValues, type LaneInput, type LanePath } from "./lanes.ts";
import { BELT } from "./sample.ts";

const seed = seedOf("capacity-lanes");
const NEAR = 1e-6;
const OPTIONS = { tail: 0, bend: 10, turned: 20, end: 24 };
const place = fc.double({ min: -100, max: 100, noNaN: true });
const lanes = fc
  .array(fc.option(place, { nil: undefined }), { maxLength: 30 })
  .map((targets): LaneInput[] => targets.map((to, index) => ({ record: `lane-${String(index)}`, to })));

const x = (lane: LanePath | undefined, at: 0 | 1 | 2 | 3): number => lane?.path[at].at.x ?? Number.NaN;

describe("spreadValues", () => {
  it("keeps the smallest distance, and moves no value that has its room", () => {
    fc.assert(
      fc.property(fc.array(place, { maxLength: 40 }), fc.double({ min: 0, max: 5, noNaN: true }), (values, step) => {
        const sorted = values.toSorted((a, b) => a - b);
        const spread = spreadValues(sorted, step);
        expect(spread).toHaveLength(sorted.length);
        spread.slice(1).forEach((value, index) => {
          expect(value - (spread[index] ?? Number.NaN)).toBeGreaterThan(step - NEAR);
        });
        // The moves have the mean 0, so a group stays around its targets.
        expect(Math.abs(spread.reduce((sum, value, index) => sum + value - (sorted[index] ?? 0), 0))).toBeLessThan(NEAR * 100);
        if (sorted.every((value, index) => index === 0 || value - (sorted[index - 1] ?? 0) >= step + NEAR)) {
          spread.forEach((value, index) => {
            expect(value).toBeCloseTo(sorted[index] ?? Number.NaN, 6);
          });
        }
      }),
      { seed },
    );
  });

  it("puts three values with one place around it", () => {
    expect(spreadValues([5, 5, 5], 2)).toEqual([3, 5, 7]);
  });
});

describe("lanePaths", () => {
  it("lets no lane cross a different lane", () => {
    fc.assert(
      fc.property(lanes, (input) => {
        const paths = lanePaths(input, OPTIONS);
        expect(paths.map((path) => path.record).toSorted()).toEqual(input.map((lane) => lane.record).toSorted());
        paths.slice(1).forEach((path, index) => {
          // Two lanes turn between the same z values. So the same sequence at each corner means no crossing.
          for (const at of [0, 1, 2, 3] as const) expect(x(path, at)).toBeGreaterThan(x(paths[index], at));
        });
      }),
      { seed },
    );
  });

  it("puts the lanes in the sequence of their targets, and a lane with no target at the left", () => {
    const paths = lanePaths([{ record: "far", to: 30 }, { record: "none" }, { record: "near", to: 3 }], OPTIONS);
    expect(paths.map((path) => path.record)).toEqual(["none", "near", "far"]);
    expect(paths.map((path) => [x(path, 0), x(path, 3)])).toEqual([
      [-6, -6],
      [0, 3],
      [6, 30],
    ]);
    expect(paths[0]?.path.map((frame) => frame.at.z)).toEqual([0, 10, 20, 24]);
  });

  it("makes the distance of many lanes smaller, and gives a belt with no fault", () => {
    const paths = lanePaths(
      Array.from({ length: 24 }, (_, index) => ({ record: String(index), to: 0 })),
      { ...OPTIONS, width: 48 },
    );
    expect(x(paths[1], 0) - x(paths[0], 0)).toBeCloseTo(2, 9);
    expect(x(paths[1], 3) - x(paths[0], 3)).toBeCloseTo(0.9, 9);
    expect(checkCapacity(paths.map(({ record, path }) => ({ ...BELT, record, path })))).toEqual([]);
  });

  it("gives no path for no lane", () => {
    expect(lanePaths([], OPTIONS)).toEqual([]);
  });
});

describe("beltGate", () => {
  const PARTS = { record: "gate", kind: "gate", level: "over", label: "Closed", height: 1, thickness: 0.1 } as const;

  it("is across the last point of the belt", () => {
    const gate = beltGate(BELT, PARTS);
    // The last segment of the belt goes along the z axis.
    expect(gate).toMatchObject({ type: "block", record: "gate", frame: { at: { x: 6, y: 0, z: 5 } }, width: BELT.width, depth: 0.1, height: 1, used: 1 });
    expect(Math.abs(gate?.across.x ?? 0)).toBe(1);
    expect(checkCapacity(gate === undefined ? [] : [gate])).toEqual([]);
  });

  it("takes a part that is closed, and gives no gate for a belt with no direction", () => {
    expect(beltGate(BELT, { ...PARTS, closed: 0.25, width: 2 })).toMatchObject({ used: 0.25, width: 2 });
    expect(beltGate(BELT, { ...PARTS, closed: 7 })?.used).toBe(1);
    expect(beltGate({ path: BELT.path.slice(0, 1), width: 1 }, PARTS)).toBeUndefined();
    expect(beltGate({ path: [], width: 1 }, PARTS)).toBeUndefined();
    const up = { x: 0, y: 1, z: 0 };
    expect(beltGate({ path: [{ at: { x: 0, y: 0, z: 0 }, out: up }, { at: up, out: up }], width: 1 }, PARTS)).toBeUndefined();
  });
});

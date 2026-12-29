import { seedOf } from "@mark1russell7/rigor-generators";
import { distance3, dot3 } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cubeForms, cubesAlong } from "./cubes.ts";
import type { LinkMark, Mark, PointMark, RunMark } from "./mark.ts";

const RUNS = { seed: seedOf("marks/cubes"), numRuns: 300 } as const;
const number = fc.double({ min: -50, max: 50, noNaN: true });
const pointArb = fc.record({ x: number, y: number, z: number });

const node = (record: string, x: number, size?: number): PointMark => ({ type: "point", record, kind: "node", level: "ok", label: record, frame: { at: { x, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } }, size });
const link = (from: PointMark, to: PointMark): LinkMark => ({ type: "link", record: `${from.record}-${to.record}`, kind: "edge", level: "near", label: "an edge", from: { record: from.record, at: from.frame.at }, to: { record: to.record, at: to.frame.at } });

describe("cubesAlong", () => {
  it("has equal steps, a minimum of one cube and not more than the limit, and no cube touches the next", () => {
    fc.assert(
      fc.property(pointArb, pointArb, fc.double({ min: 0.05, max: 5, noNaN: true }), fc.integer({ min: 1, max: 60 }), (from, to, side, most) => {
        const cubes = cubesAlong([from, to], side, { most });
        expect(cubes.length).toBeGreaterThanOrEqual(1);
        expect(cubes.length).toBeLessThanOrEqual(most);
        const steps = cubes.slice(1).map((cube, at) => distance3(cube.center, cubes[at]!.center));
        for (const step of steps) {
          expect(step).toBeCloseTo(steps[0]!, 6);
          expect(step).toBeGreaterThan(side);
        }
      }),
      RUNS,
    );
  });

  it("gives each cube two axes with the length 1 and a right angle, for each direction of the path and of the surface", () => {
    fc.assert(
      fc.property(pointArb, pointArb, pointArb, (from, to, up) => {
        for (const cube of cubesAlong([from, to], 1, { ups: [up] })) {
          expect([Math.hypot(cube.up.x, cube.up.y, cube.up.z), Math.hypot(cube.along.x, cube.along.y, cube.along.z)]).toEqual([expect.closeTo(1, 6), expect.closeTo(1, 6)]);
          expect(Math.abs(dot3(cube.up, cube.along))).toBeLessThan(1e-6);
        }
      }),
      { ...RUNS, examples: [[{ x: 0, y: 0, z: 0 }, { x: 0, y: 9, z: 0 }, { x: 0, y: 1, z: 0 }], [{ x: 0, y: 0, z: 0 }, { x: 9, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }]] },
    );
  });

  it("gives no cube for a path with no point or for a side with no length", () => {
    expect([cubesAlong([], 1), cubesAlong([{ x: 0, y: 0, z: 0 }], 0)]).toEqual([[], []]);
  });
});

describe("cubeForms", () => {
  it("puts the cube of a node on its surface, and the label on the cube", () => {
    const [form] = cubeForms([node("a", 3, 2)]);
    expect(form?.cubes.map(({ center, side }) => [center, side])).toEqual([[{ x: 3, y: 1, z: 0 }, 2]]);
    expect(form?.anchor).toEqual({ x: 3, y: 2, z: 0 });
  });

  it("puts the cubes of a link between the two cubes of its nodes, and not in them", () => {
    const [a, b] = [node("a", 0, 2), node("b", 10, 4)];
    const form = cubeForms([a, b, link(a, b)], { edge: 0.5 }).at(-1)!;
    expect(form.cubes.length).toBeGreaterThan(3);
    for (const { center } of form.cubes) {
      expect(center.x).toBeGreaterThan(1);
      expect(center.x).toBeLessThan(8);
    }
    expect(cubeForms([node("a", 0, 2), node("b", 1, 2), link(node("a", 0, 2), node("b", 1, 2))]).at(-1)!.cubes).toHaveLength(1);
  });

  it("gives each cube of a run the surface below it, also after a corner", () => {
    // A cable goes 1 on the floor, and then 5 up a wall.
    const [floor, wall] = [{ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
    const path = [{ at: { x: 0, y: 0, z: 1 }, out: floor }, { at: { x: 0, y: 0, z: 0 }, out: floor }, { at: { x: 0, y: 5, z: 0 }, out: wall }];
    const [form] = cubeForms([{ type: "run", record: "r", kind: "cable", level: "ok", label: "a cable", width: 0.2, path }]);
    const ups = form!.cubes.map(({ center, up }) => [center.y > 0.1 + 1e-6, up] as const);
    expect(ups.filter(([up]) => up).length).toBeGreaterThan(5);
    for (const [onWall, up] of ups) expect(up).toEqual(onWall ? wall : floor);
    // The label is out from the wall.
    const middle = form!.cubes[Math.floor(form!.cubes.length / 2)]!;
    expect(form!.anchor.z).toBeCloseTo(middle.center.z + 0.2, 9);
  });

  it("keeps each mark as it is, in its sequence, and has no form for a field or a meter", () => {
    const run: RunMark = { type: "run", record: "r", kind: "edge", level: "over", label: "a run", width: 0.5, path: [0, 4].map((x) => ({ at: { x, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } })) };
    const marks: readonly Mark[] = [node("a", 0), { type: "meter", record: "m", kind: "load", level: "ok", label: "a meter", value: 1, unit: "W" }, run];
    const forms = cubeForms(marks);
    expect(forms.map(({ mark }) => mark)).toEqual([marks[0], run]);
    expect(forms[0]!.mark).toBe(marks[0]);
    // A run lies on its surface.
    expect(forms[1]!.cubes[0]!.center.y).toBe(0.25);
    expect(forms[0]!.cubes[0]!.side).toBe(4 / 16);
  });
});

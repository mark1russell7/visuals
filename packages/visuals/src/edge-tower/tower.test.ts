import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { GraphKey } from "../charts/graph-model.ts";
import { compareKeys, TOWER_LIMIT, towerOf, type EdgeTower, type TowerWindow } from "./tower.ts";

/** The ids of a run: numbers, texts and texts with numbers. */
const key: fc.Arbitrary<GraphKey> = fc.oneof(fc.integer({ min: -50, max: 5000 }), fc.string({ minLength: 1, maxLength: 6 }), fc.integer({ min: 0, max: 400 }).map((n) => `edge ${String(n)}`));
const run = fc.uniqueArray(key, { minLength: 1, maxLength: TOWER_LIMIT, selector: (id) => `${typeof id} ${String(id)}`, size: "max" });
const count = fc.integer({ min: 1, max: TOWER_LIMIT });
const EPSILON = 1e-9;

/** This function tells if two ranges have a common part. */
const cross = (a: readonly [number, number], b: readonly [number, number]): boolean => a[0] < b[1] - EPSILON && b[0] < a[1] - EPSILON;
const heights = ({ bottom, top }: TowerWindow): readonly [number, number] => [bottom, top];
const flat = ({ pane }: TowerWindow): readonly [number, number] => [pane.x - pane.width / 2, pane.x + pane.width / 2];

/** This function gives the pairs of windows that overlap in the closed tower. A window can go around the back, so the test also moves it by a full turn. */
function overlaps({ windows }: EdgeTower): readonly string[] {
  const found: string[] = [];
  windows.forEach((one, at) => {
    for (const other of windows.slice(at + 1)) {
      if (!cross(heights(one), heights(other))) continue;
      for (const turn of [-2, 0, 2]) if (cross([one.from, one.to], [other.from + turn * Math.PI, other.to + turn * Math.PI])) found.push(`${String(one.id)} ${String(other.id)}`);
    }
  });
  return found;
}

describe("the tower of a run of edges", () => {
  it("has one window for each edge, and no two windows overlap in the closed tower", () => {
    fc.assert(
      fc.property(run, (ids) => {
        const tower = towerOf(ids);
        expect(new Set(tower.windows.map(({ id }) => `${typeof id} ${String(id)}`))).toEqual(new Set(ids.map((id) => `${typeof id} ${String(id)}`)));
        expect(tower.windows).toHaveLength(ids.length);
        expect(overlaps(tower)).toEqual([]);
      }),
      { seed: seedOf("edge-tower/overlap"), numRuns: 60 },
    );
  });

  it("has no two windows that overlap in the open tower, as a person sees it from the front", () => {
    fc.assert(
      fc.property(count, (edges) => {
        const { windows } = towerOf(Array.from({ length: edges }, (_, at) => at));
        windows.forEach((one, at) => {
          for (const other of windows.slice(at + 1)) expect(cross(heights(one), heights(other)) && cross(flat(one), flat(other))).toBe(false);
        });
      }),
      { seed: seedOf("edge-tower/open"), numRuns: 40 },
    );
  });

  it("holds each window in its floor, its circle and its open space", () => {
    fc.assert(
      fc.property(count, (edges) => {
        const tower = towerOf(Array.from({ length: edges }, (_, at) => at));
        for (const window of tower.windows) {
          expect(window.bottom).toBeGreaterThan(0);
          expect(window.top).toBeLessThan(tower.height);
          expect(window.top).toBeGreaterThan(window.bottom);
          expect(window.to).toBeGreaterThan(window.from);
          expect(window.to - window.from).toBeLessThan(2 * Math.PI);
          const [left, right] = flat(window);
          expect(left).toBeGreaterThanOrEqual(-tower.width / 2 - EPSILON);
          expect(right).toBeLessThanOrEqual(tower.width / 2 + EPSILON);
          expect(Math.abs(window.pane.z)).toBeLessThanOrEqual(tower.depth / 2 + EPSILON);
        }
      }),
      { seed: seedOf("edge-tower/inside"), numRuns: 100 },
    );
  });

  it("does not change with the sequence of the input", () => {
    const shuffled = run.chain((ids) => fc.tuple(fc.constant(ids), fc.shuffledSubarray([...ids], { minLength: ids.length, maxLength: ids.length })));
    fc.assert(
      fc.property(shuffled, ([ids, other]) => void expect(towerOf(other)).toEqual(towerOf(ids))),
      { seed: seedOf("edge-tower/order"), numRuns: 100 },
    );
  });

  it("has floors with the same count of windows, or with a difference of one", () => {
    for (let edges = 1; edges <= TOWER_LIMIT; edges += 1) {
      const { floors, windows } = towerOf(Array.from({ length: edges }, (_, at) => at));
      const counts = Array.from({ length: floors }, (_, floor) => windows.filter((window) => window.floor === floor).length);
      expect(Math.max(...counts) - Math.min(...counts), String(edges)).toBeLessThanOrEqual(1);
    }
  });

  it("puts the first ids at the top, from the front to the right", () => {
    expect(towerOf(["edge 10", "edge 9", 3, "a", 1, "edge 1"]).windows.map(({ id, floor, column }) => [id, floor, column])).toEqual([[1, 0, 0], [3, 0, 1], ["a", 1, 0], ["edge 1", 1, 1], ["edge 9", 2, 0], ["edge 10", 2, 1]]);
  });

  it("refuses no edge, too many edges and an id that comes two times", () => {
    expect(() => towerOf([])).toThrow("the run has 0");
    expect(() => towerOf(Array.from({ length: TOWER_LIMIT + 1 }, (_, at) => at))).toThrow("the run has 201");
    expect(() => towerOf(["a", "b", "a"])).toThrow("the edge a two times");
    expect(towerOf([1, "1"]).windows).toHaveLength(2);
  });
});

describe("the sequence of the ids", () => {
  it("is the same for each two ids from both sides, and it holds for three ids", () => {
    const sign = (value: number): number => Math.sign(value) + 0;
    fc.assert(
      fc.property(key, key, key, (a, b, c) => {
        expect(sign(compareKeys(a, b))).toBe(sign(-compareKeys(b, a)));
        expect(compareKeys(a, b) === 0).toBe(a === b);
        if (compareKeys(a, b) <= 0 && compareKeys(b, c) <= 0) expect(compareKeys(a, c)).toBeLessThanOrEqual(0);
      }),
      { seed: seedOf("edge-tower/keys"), numRuns: 1000 },
    );
  });
});

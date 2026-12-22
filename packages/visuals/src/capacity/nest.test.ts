import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { PerspectiveCamera, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { checkCapacity } from "./check.ts";
import { createCapacity } from "./content.ts";
import { deepestNested, flatNest, nestBox, nestLevels, nestMark, nestParents, sliceRect, type NestBox, type NestNode } from "./nest.ts";
import { createNest } from "./nest-content.ts";

/** A small tolerance for the sum of numbers. */
const NEAR = 1e-9;

/** This function gives a tree of nodes with made-up sizes, with `depth` levels at most. */
const treeOf = (depth: number): fc.Arbitrary<NestNode> =>
  fc.record({
    record: fc.constant("root"),
    size: fc.option(fc.double({ min: 0, max: 1000, noNaN: true }), { nil: null }),
    part: fc.option(fc.double({ min: 0, max: 1, noNaN: true }), { nil: undefined }),
    children: depth <= 1 ? fc.constant([]) : fc.array(treeOf(depth - 1), { maxLength: 4 }),
  });
/** This function gives each node its own name from its place in the tree. */
const named = (node: NestNode, record: string): NestNode => ({ ...node, record, children: (node.children ?? []).map((kid, index) => named(kid, `${record}/${String(index)}`)) });
const tree = treeOf(4).map((node) => named(node, "root"));

const inside = (inner: NestBox, outer: NestBox): boolean =>
  inner.x > outer.x - NEAR &&
  inner.y > outer.y - NEAR &&
  inner.z > outer.z - NEAR &&
  inner.x + inner.w < outer.x + outer.w + NEAR &&
  inner.y + inner.h < outer.y + outer.h + NEAR &&
  inner.z + inner.d < outer.z + outer.d + NEAR;
const apart = (a: NestBox, b: NestBox): boolean => a.x + a.w <= b.x + NEAR || b.x + b.w <= a.x + NEAR || a.z + a.d <= b.z + NEAR || b.z + b.d <= a.z + NEAR;

const seed = seedOf("capacity-nest");
const PLACE = { x: -5, z: -3, w: 10, d: 6, h: 4 };

/** A computer with two machines, and a small lease in the first machine. */
const NODE: NestNode = {
  record: "host",
  size: 100,
  children: [
    { record: "vm-a", size: 60, part: 0.5, children: [{ record: "lease", size: 30 }] },
    { record: "vm-b", size: 40 },
  ],
};

describe("nestBox", () => {
  it("puts each box in its parent, and no two boxes with one parent touch", () => {
    fc.assert(
      fc.property(tree, (node) => {
        const boxes = flatNest([nestBox(node, PLACE)]);
        for (const box of boxes) {
          expect(Math.min(box.w, box.d, box.h)).toBeGreaterThan(0);
          for (const kid of box.children) expect(inside(kid, box)).toBe(true);
          box.children.forEach((kid, index) => {
            for (const other of box.children.slice(index + 1)) expect(apart(kid, other)).toBe(true);
          });
        }
      }),
      { seed },
    );
  });

  it("gives the lengths the proportion of the sizes, and the heights the parts", () => {
    const [host, a, lease, b] = flatNest([nestBox(NODE, PLACE)]);
    expect([host, a, lease, b].map((box) => [box?.record, box?.parent, box?.depth])).toEqual([
      ["host", undefined, 0],
      ["vm-a", "host", 1],
      ["lease", "vm-a", 2],
      ["vm-b", "host", 1],
    ]);
    expect((a?.w ?? 0) / (b?.w ?? 1)).toBeCloseTo(60 / 40, 9);
    expect((a?.h ?? 0) / (b?.h ?? 1)).toBeCloseTo(0.5, 9);
    // The lease has half of the size of its machine, so half of the room is free.
    expect(((lease?.w ?? 0) * (lease?.d ?? 0)) / ((a?.w ?? 1) * (a?.d ?? 1) * 0.81)).toBeCloseTo(0.5, 9);
  });

  it("gives a box with no size and a very small box the smallest share", () => {
    const box = nestBox({ record: "host", size: 100, children: [{ record: "small", size: 0.001 }, { record: "none", size: null }] }, PLACE);
    const [small, none] = box.children;
    expect(small?.w).toBeCloseTo(none?.w ?? 0, 9);
    expect(small?.w).toBeGreaterThan((PLACE.w * 0.8) / 24);
  });

  it("fills a very small parent with equal parts", () => {
    const box = nestBox({ record: "host", size: 100, children: [{ record: "a", size: 1, part: 0.2 }, { record: "b", size: 90 }] }, { x: 0, z: 0, w: 0.04, d: 0.02, h: 0.02 });
    const [a, b] = box.children;
    expect(a?.w).toBeCloseTo(b?.w ?? 0, 12);
    expect(a?.h).toBeCloseTo(0.02 * 0.9, 12);
  });
});

describe("sliceRect", () => {
  it("cuts along the longer side, and keeps a free end", () => {
    expect(sliceRect({ x: 0, z: 0, w: 2, d: 10 }, [1, 1], 4, 1)).toEqual([
      { x: 0, z: 0, w: 2, d: 2.25 },
      { x: 0, z: 3.25, w: 2, d: 2.25 },
    ]);
  });

  it("gives parts with no length for weights of 0", () => {
    expect(sliceRect({ x: 0, z: 0, w: 4, d: 1 }, [0, 0])).toEqual([
      { x: 0, z: 0, w: 0, d: 1 },
      { x: 0, z: 0, w: 0, d: 1 },
    ]);
  });
});

describe("nestLevels", () => {
  it("puts each record one level below its parent", () => {
    const box = nestBox(NODE, PLACE);
    expect(nestLevels(["lease", "vm-b", "host", "vm-a"], nestParents([box]))).toEqual([["host"], ["vm-b", "vm-a"], ["lease"]]);
  });

  it("keeps the records of a loop, and a record whose parent is not in the list", () => {
    expect(nestLevels(["a", "b", "c"], new Map([["a", "b"], ["b", "a"], ["c", "gone"]]))).toEqual([["a", "b", "c"]]);
  });
});

describe("deepestNested", () => {
  const parents = nestParents([nestBox(NODE, PLACE)]);
  const hit = (record: string) => ({ record });

  it("goes into the glass while the next hit is in the chosen box", () => {
    expect(deepestNested([hit("host"), hit("vm-a"), hit("lease")], parents)?.record).toBe("lease");
    expect(deepestNested([hit("host"), hit("vm-b"), hit("lease")], parents)?.record).toBe("vm-b");
    expect(deepestNested([hit("host"), undefined, hit("lease")], parents)?.record).toBe("host");
    expect(deepestNested([undefined, hit("vm-a")], parents)).toBeUndefined();
  });

  it("gives a box in each hit before it, for each tree", () => {
    fc.assert(
      fc.property(tree, fc.array(fc.nat(), { maxLength: 6 }), (node, picks) => {
        const boxes = [nestBox(node, PLACE)];
        const names = nestParents(boxes);
        const levels = nestLevels([...names.keys()], names);
        const hits = levels.map((level, depth) => {
          const record = level[(picks[depth] ?? 0) % level.length];
          return record === undefined ? undefined : { record };
        });
        const chosen = deepestNested(hits, names);
        expect(chosen).toBeDefined();
        // The chain of the parents of the choice is the chain of the hits.
        const depth = levels.findIndex((level) => level.includes(chosen?.record ?? ""));
        let at: string | undefined = chosen?.record;
        for (let level = depth; level >= 0; level -= 1) {
          expect(at).toBe(hits[level]?.record);
          at = names.get(at ?? "");
        }
        expect(names.get(hits[depth + 1]?.record ?? "") === chosen?.record).toBe(false);
      }),
      { seed },
    );
  });
});

describe("createNest", () => {
  const box = nestBox(NODE, PLACE);
  const boxes = flatNest([box]);
  const marks = boxes.map((one) => nestMark(one, { kind: "part", level: "ok", label: one.record }));
  /** This function gives a ray from the front of the scene to the middle of a box. */
  const rayTo = (record: string): Raycaster => {
    const to = boxes.find((one) => one.record === record);
    if (to === undefined) throw new Error(`no box ${record}`);
    const target = new Vector3(to.x + to.w / 2, to.y + to.h / 2, to.z + to.d / 2);
    const from = new Vector3(target.x, target.y, 40);
    return new Raycaster(from, target.clone().sub(from).normalize());
  };

  it("makes marks with no fault", () => {
    expect(checkCapacity(marks)).toEqual([]);
  });

  it("picks the deepest box in the glass, where the plain content picks the outside glass", () => {
    const nest = createNest(marks, nestParents([box]));
    expect(createCapacity(marks).pick(rayTo("lease"))?.record).toBe("host");
    expect(nest.pick(rayTo("lease"))?.record).toBe("lease");
    expect(nest.pick(rayTo("vm-b"))?.record).toBe("vm-b");
    expect(nest.pick(new Raycaster(new Vector3(0, 50, 40), new Vector3(0, 1, 0)))).toBeUndefined();
    expect(nest.has("lease")).toBe(true);
    nest.dispose();
  });

  it("has the extent of the outside boxes, and a step for each level", () => {
    const nest = createNest(marks, nestParents([box]));
    expect(nest.extent.center).toEqual({ x: 0, y: 2, z: 0 });
    expect(nest.step?.({ camera: new PerspectiveCamera(), seconds: 0, settle: true, height: 600, fieldOfView: 32 })).toBe(false);
    nest.dispose();
  });

  it("shows an empty list", () => {
    expect(createNest([], new Map()).pick(rayTo("host"))).toBeUndefined();
  });
});

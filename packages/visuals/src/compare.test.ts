import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareScenes, type SceneReader } from "./compare.ts";

interface Box {
  readonly record: string;
  readonly low: { readonly x: number; readonly y: number; readonly z: number };
  readonly high: { readonly x: number; readonly y: number; readonly z: number };
  readonly color?: string;
}

const box = (record: string, x: number, width = 1, color = "gray"): Box => ({ record, low: { x, y: 0, z: 0 }, high: { x: x + width, y: 1, z: 1 }, color });
const reader: SceneReader<Box> = { record: (part) => part.record, points: (part) => [part.low, part.high], look: (part) => part.color ?? "" };
const changes = (before: readonly Box[], after: readonly Box[]): Record<string, string> => Object.fromEntries(compareScenes(before, after, reader).map((one) => [one.record, one.change]));

describe("compareScenes", () => {
  it("names each kind of change", () => {
    const before = [box("desk", 0), box("lamp", 2), box("chair", 4), box("shelf", 6), box("rug", 8)];
    const after = [box("desk", 0), box("lamp", 3), box("chair", 4, 2), box("rug", 8, 1, "red"), box("plant", 9)];
    expect(changes(before, after)).toEqual({ desk: "same", lamp: "moved", chair: "changed", shelf: "removed", rug: "changed", plant: "added" });
  });

  it("gives the distance of a record that moved, with all its parts", () => {
    const [desk] = compareScenes([box("desk", 0), box("desk", 5)], [box("desk", 3), box("desk", 8)], reader);
    expect(desk).toMatchObject({ change: "moved", distance: 3 });
    expect(desk?.after).toHaveLength(2);
  });

  it("calls a record changed when only one of its parts moved, or when it has one part more", () => {
    expect(changes([box("desk", 0), box("desk", 5)], [box("desk", 0), box("desk", 8)])).toEqual({ desk: "changed" });
    expect(changes([box("desk", 0)], [box("desk", 0), box("desk", 8)])).toEqual({ desk: "changed" });
  });

  it("ignores a step below the tolerance", () => {
    expect(changes([box("desk", 0)], [box("desk", 0.0005)])).toEqual({ desk: "same" });
    expect(compareScenes([box("desk", 0)], [box("desk", 0.0005)], { ...reader, tolerance: 0.0001 })[0]?.change).toBe("moved");
  });

  const scene = fc.uniqueArray(fc.record({ record: fc.constantFrom("a", "b", "c", "d", "e"), x: fc.integer({ min: 0, max: 3 }), width: fc.integer({ min: 1, max: 2 }) }), { selector: (one) => one.record }).map((list) => list.map((one) => box(one.record, one.x, one.width)));

  it("gives the opposite change for the opposite sequence of the scenes", () => {
    const opposite: Record<string, string> = { added: "removed", removed: "added" };
    fc.assert(
      fc.property(scene, scene, (before, after) => {
        const back = changes(after, before);
        for (const [record, change] of Object.entries(changes(before, after))) expect(back[record]).toBe(opposite[change] ?? change);
        expect(Object.keys(back)).toHaveLength(new Set([...before, ...after].map((one) => one.record)).size);
      }),
    );
  });

  it("finds no change between a scene and itself", () => {
    fc.assert(fc.property(scene, (one) => compareScenes(one, one, reader).every(({ change }) => change === "same")));
  });
});

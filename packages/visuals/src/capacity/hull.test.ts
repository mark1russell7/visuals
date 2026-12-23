import { describe, expect, it } from "vitest";
import * as entry from "../capacity.ts";
import { SAMPLE_CAPACITY } from "./sample.ts";
import { solidCorners } from "./solids.ts";

describe("the hull in the entry /capacity", () => {
  it("gives a viewer with its own stage the space of each mark, for a pick", () => {
    expect(SAMPLE_CAPACITY.length).toBeGreaterThan(0);
    for (const mark of SAMPLE_CAPACITY) {
      const hull = entry.capacityHull(mark);
      expect(hull).toHaveLength(mark.type === "belt" ? mark.path.length - 1 : 1);
      expect(new Set(hull.map((solid) => solid.role))).toEqual(new Set(["hull"]));
      expect(hull.flatMap(solidCorners)).toEqual(entry.capacityExtent([mark]).corners);
    }
  });
});

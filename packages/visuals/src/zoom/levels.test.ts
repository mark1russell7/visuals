import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { flatNest, type NestBox } from "../capacity/nest.ts";
import { createZoomLevels, openBoxes, ZOOM_THRESHOLDS, ZOOM_TIME, zoomFactor, zoomParts, zoomPath } from "./levels.ts";
import { HOST } from "./sample.ts";

const by = (sizes: Readonly<Record<string, number>>) => (box: NestBox): number => sizes[box.record] ?? 0;
const names = (parts: readonly { readonly box: NestBox }[]): readonly string[] => parts.map(({ box }) => box.record);

describe("openBoxes", () => {
  it("opens a box at its size, and keeps it open to the smaller size", () => {
    const { open, close } = ZOOM_THRESHOLDS;
    const opened = (size: number, was: readonly string[]): readonly string[] => [...openBoxes([HOST], by({ host: size }), new Set(was))];
    expect([opened(open - 1, []), opened(open, []), opened(close, ["host"]), opened(close - 1, ["host"])]).toEqual([[], ["host"], ["host"], []]);
  });

  it("has no box in a closed box, and does not ask for its size", () => {
    const asked: string[] = [];
    const sizeOf = (box: NestBox): number => (asked.push(box.record), box.record === "host" ? 0 : 1e6);
    expect(openBoxes([HOST], sizeOf, new Set(["host", "vm-1"])).size).toBe(0);
    expect(asked).toEqual(["host"]);
  });

  it("never opens a box with no part, and never opens a box with no known size", () => {
    expect([...openBoxes([HOST], () => Infinity)]).toEqual(["host", "vm-1", "vm-2"]);
    expect(openBoxes([HOST], () => Number.NaN).size).toBe(0);
  });

  it("does not change for a size between the two limits, also when the limits are in the wrong order", () => {
    fc.assert(
      fc.property(fc.double({ min: 1, max: 500, noNaN: true }), fc.double({ min: 1, max: 500, noNaN: true }), fc.double({ min: 0, max: 600, noNaN: true }), (open, close, size) => {
        const once = openBoxes([HOST], () => size, new Set(), { open, close });
        // A second call with the same sizes gives the same boxes, so a still camera has a still picture.
        expect(openBoxes([HOST], () => size, once, { open, close })).toEqual(once);
      }),
      { seed: seedOf("visuals/zoom-open") },
    );
  });
});

describe("zoomFactor", () => {
  it("is smaller for a small picture, and 1 for each large picture", () => {
    expect([zoomFactor(0), zoomFactor(240), zoomFactor(480), zoomFactor(2000)]).toEqual([1 / 480, 0.5, 1, 1]);
  });
});

describe("zoomParts", () => {
  it("shows the boxes of an open box only, each after its parent", () => {
    expect(names(zoomParts([HOST], () => 0))).toEqual(["host"]);
    expect(names(zoomParts([HOST], (record) => (record === "vm-2" ? 0 : 1)))).toEqual(["host", "vm-1", "job-1", "job-2", "vm-2"]);
    expect(names(zoomParts([HOST], () => 1))).toEqual(flatNest([HOST]).map(({ record }) => record));
  });

  it("shows a box in two moves as the product of the two moves", () => {
    const job = zoomParts([HOST], () => 0.5).find(({ box }) => box.record === "job-1");
    expect(job).toMatchObject({ show: 0.25, open: 0 });
  });
});

describe("zoomPath", () => {
  it("gives the way to a box, and nothing for an unknown box", () => {
    expect(zoomPath([HOST], "job-3").map(({ record }) => record)).toEqual(["host", "vm-2", "job-3"]);
    expect(zoomPath([HOST], "nobody")).toEqual([]);
  });
});

describe("createZoomLevels", () => {
  it("opens a box with a move, and tells the turn one time", () => {
    const levels = createZoomLevels([HOST]);
    const near = by({ host: 300 });
    expect(levels.step(near, ZOOM_TIME / 2)).toEqual({ turned: true, changed: true, active: true });
    expect(levels.parts()).toMatchObject([{ open: 0.5 }, { show: 0.5 }, { show: 0.5 }]);
    expect(levels.step(near, ZOOM_TIME)).toEqual({ turned: false, changed: true, active: false });
    expect(levels.parts()).toMatchObject([{ open: 1 }, { show: 1 }, { show: 1 }]);
    expect(levels.step(near, 1)).toEqual({ turned: false, changed: false, active: false });
    expect([...levels.open()]).toEqual(["host"]);
  });

  it("goes back from the middle of a move, with no jump", () => {
    const levels = createZoomLevels([HOST]);
    levels.step(by({ host: 300 }), ZOOM_TIME / 2);
    levels.step(by({ host: 10 }), ZOOM_TIME / 4);
    expect(levels.parts()[0]?.open).toBeCloseTo(4 * 0.25 ** 3, 10);
    levels.step(by({ host: 10 }), ZOOM_TIME);
    expect(names(levels.parts())).toEqual(["host"]);
  });

  it("has no move with `settle` and with no time", () => {
    for (const [options, settle] of [[{}, true], [{ time: 0 }, false]] as const) {
      const levels = createZoomLevels([HOST], options);
      expect(levels.step(() => 999, 0, settle)).toEqual({ turned: true, changed: true, active: false });
      expect(levels.parts()).toHaveLength(6);
    }
  });

  it("starts with the open boxes of an earlier picture", () => {
    const levels = createZoomLevels([HOST], { open: ["host", "vm-1"] });
    expect(names(levels.parts())).toEqual(["host", "vm-1", "job-1", "job-2", "vm-2"]);
    expect(levels.step(by({ host: 180, "vm-1": 180 }), 1)).toEqual({ turned: false, changed: false, active: false });
  });
});

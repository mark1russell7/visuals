import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import type { LaneBar } from "./lanes-model.ts";
import { createLanes } from "./lanes-view.ts";

/** This function draws one bar in a chart of 0 to 1000, and gives the solid parts and the ghost parts of its mark. */
function parts(bar: Omit<LaneBar, "name" | "size">, now?: number): { readonly solid: readonly FakeElement[]; readonly ghost: readonly FakeElement[] } {
  const host = fakeHost();
  createLanes(host as unknown as HTMLElement, { label: "The memory of the host", lanes: { now, from: 0, to: 1000, lanes: [{ name: "Memory", bars: [{ name: "A", size: 4, ...bar }] }] } });
  const marks = host.all("visuals-lanes-mark");
  expect(marks).toHaveLength(1);
  return { solid: marks.flatMap((mark) => mark.all("visuals-lanes-bar")), ghost: marks.flatMap((mark) => mark.all("visuals-lanes-ghost")) };
}

const widths = (rects: readonly FakeElement[]): readonly number[] => rects.map((rect) => Number(rect.getAttribute("width")));

describe("createLanes", () => {
  // The plot is less than 480 pixels wide, so a time of 2 has less than one pixel.
  it.each([0, 0.5, 1, 2, 3, 4])("draws a thin bar that ended as one solid part, with no ghost (a time of %d)", (time) => {
    const { solid, ghost } = parts({ start: 100, end: 100 + time }, 500);
    expect(ghost).toHaveLength(0);
    expect(widths(solid)).toEqual([1]);
  });

  it("draws a thin bar that ended at the present as one solid part", () => {
    const { solid, ghost } = parts({ start: 499, end: 500 }, 500);
    expect(ghost).toHaveLength(0);
    expect(widths(solid)).toEqual([1]);
  });

  it("draws a thin bar as one solid part in a chart with no present", () => {
    const { solid, ghost } = parts({ start: 100, end: 101 });
    expect(ghost).toHaveLength(0);
    expect(widths(solid)).toEqual([1]);
  });

  it("draws a thin planned bar as a ghost, before and after the present", () => {
    for (const start of [100, 700]) {
      const { solid, ghost } = parts({ start, end: start + 1, planned: true }, 500);
      expect(solid).toHaveLength(0);
      expect(widths(ghost)).toEqual([1]);
    }
  });

  it("draws a bar in progress as a solid part before the present and a ghost after it", () => {
    const { solid, ghost } = parts({ start: 200, end: 800 }, 500);
    expect(solid).toHaveLength(1);
    expect(ghost).toHaveLength(1);
    expect(Number(solid[0]?.getAttribute("x")) + (widths(solid)[0] ?? 0)).toBeCloseTo(Number(ghost[0]?.getAttribute("x")), 1);
  });
});

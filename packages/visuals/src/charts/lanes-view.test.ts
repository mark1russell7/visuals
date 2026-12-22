import { describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import type { LaneBar, Lanes } from "./lanes-model.ts";
import { createLanes, type LanesOptions, type LanesView } from "./lanes-view.ts";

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

/** This function makes a chart in a fake page. */
function chartOf(lanes: Lanes, more: Partial<LanesOptions> = {}): { readonly host: FakeElement; readonly chart: LanesView } {
  const host = fakeHost();
  return { host, chart: createLanes(host as unknown as HTMLElement, { label: "The memory of the host", lanes, ...more }) };
}

/** Three jobs of one lane, each with an id. */
const JOBS: readonly LaneBar[] = [
  { id: "a", name: "Lint", start: 0, end: 300, size: 4 },
  { id: "b", name: "Build", start: 100, end: 700, size: 4 },
  { id: "c", name: "Test", start: 200, end: 900, size: 2 },
];
const live = (bars: readonly LaneBar[], now = 500, move = 0): Lanes => ({ now, from: move, to: 1000 + move, lanes: [{ name: "Memory", capacity: 16, bars }] });
const boxes = (host: FakeElement): readonly (string | null | undefined)[] => host.all("visuals-lanes-mark").map((mark) => mark.all("visuals-lanes-bar")[0]?.getAttribute("y"));

describe("createLanes with live data", () => {
  it("keeps the element and the place of a bar with an id when the bar below it goes", () => {
    const { host, chart } = chartOf(live(JOBS));
    const [, build, test] = host.all("visuals-lanes-mark");
    const [, high, higher] = boxes(host);
    chart.setLanes(live(JOBS.slice(1)));
    expect(host.all("visuals-lanes-mark")).toEqual([build, test]);
    expect(host.all("visuals-lanes-mark")[0]).toBe(build);
    expect(boxes(host)).toEqual([high, higher]);
  });

  it("makes no element for a step of the time, and moves the bars", () => {
    const { host, chart } = chartOf(live(JOBS));
    const page = host.ownerDocument as { createElement: () => unknown; createElementNS: () => unknown };
    // The first step can make a text of an axis. Each later step has the same count of texts.
    chart.setLanes(live(JOBS, 501, 1));
    const made = [vi.spyOn(page, "createElement"), vi.spyOn(page, "createElementNS")];
    const before = host.all("visuals-lanes-bar").map((part) => part.getAttribute("x"));
    chart.setLanes(live(JOBS, 540, 40));
    expect(host.all("visuals-lanes-bar").map((part) => part.getAttribute("x"))).not.toEqual(before);
    // A text that the view cannot measure gets one element for its measure. A browser keeps the measure of each text.
    const kept = made.map((spy) => spy.mock.results.map((result) => result.value as FakeElement).filter((item) => item.parent?.children.includes(item) === true).length);
    expect(kept).toEqual([0, 0]);
  });

  it("keeps the chosen bar and the bar of the slider by the id", () => {
    const { host, chart } = chartOf(live(JOBS));
    chart.setBar("b");
    expect(chart.bar()).toBe(1);
    chart.setLanes(live([JOBS[2]!, JOBS[1]!]));
    expect(chart.bar()).toBe(1);
    chart.setLanes(live(JOBS.slice(1)));
    expect(chart.bar()).toBe(0);
    expect(host.all("visuals-lanes-range")[0]?.value).toBe("0");
    expect(host.all("visuals-lanes-readout")[0]?.textContent).toContain("Build");
    expect(host.all("visuals-lanes-mark").map((mark) => mark.getAttribute("data-on"))).toEqual(["", null]);
    chart.setLanes(live(JOBS.slice(2)));
    expect(chart.bar()).toBeUndefined();
    expect(host.all("visuals-lanes-readout")[0]?.textContent).toBe("");
  });

  it("keeps the chosen index for bars with no id", () => {
    const plain = JOBS.map(({ id: _, ...bar }) => bar);
    const { chart } = chartOf(live(plain));
    chart.setBar(1);
    chart.setLanes(live(plain.slice(1)));
    expect(chart.bar()).toBe(1);
    chart.setLanes(live(plain.slice(2)));
    expect(chart.bar()).toBeUndefined();
  });

  it("gives the id of the chosen bar to the page", () => {
    const told: unknown[] = [];
    const { host } = chartOf(live(JOBS), { onBar: (...bar) => told.push(bar) });
    const range = host.all("visuals-lanes-range")[0]!;
    range.value = "2";
    range.dispatchEvent(new Event("input"));
    expect(told).toEqual([[2, "c"]]);
  });
});

describe("the parts of the picture of lanes", () => {
  it("gives nine groups three colors and three patterns, and no two groups have the same sign", () => {
    const groups = Array.from({ length: 9 }, (_, at) => `Kind ${String(at)}`);
    const { host } = chartOf({ groups, now: 500, from: 0, to: 1000, lanes: [{ name: "Memory", bars: groups.map((name, group) => ({ name, group, start: 100, end: 900, size: 4 })) }] });
    const looks = host.all("visuals-lanes-mark").map((mark) => [mark.all("visuals-lanes-bar")[0]?.getAttribute("data-series"), mark.all("visuals-lanes-pattern")[0]?.getAttribute("data-pattern") ?? "full"].join(" "));
    expect(looks.slice(0, 4)).toEqual(["1 full", "2 full", "3 full", "1 stripes"]);
    expect(new Set(looks).size).toBe(9);
    const signs = host.all("visuals-chart-entry").slice(0, 9).map((entry) => [entry.all("visuals-lanes-bar")[0]?.getAttribute("data-series"), entry.all("visuals-lanes-pattern")[0]?.getAttribute("data-pattern") ?? "full"].join(" "));
    expect(signs).toEqual(looks);
    // The ghost of a bar has the pattern too.
    expect(host.all("visuals-lanes-pattern-light")).toHaveLength(6);
  });

  it("draws the used part from the base of the bar, and names it in the legend and in the readout", () => {
    const { host, chart } = chartOf(live([{ id: "a", name: "Build", start: 0, end: 500, size: 8, used: 2 }]));
    const [held] = host.all("visuals-lanes-mark")[0]!.all("visuals-lanes-bar");
    const [used] = host.all("visuals-lanes-mark")[0]!.all("visuals-lanes-used");
    const value = (part: FakeElement | undefined, name: string): number => Number(part?.getAttribute(name));
    expect(held?.getAttribute("data-held")).toBe("");
    expect(value(used, "height") / value(held, "height")).toBeCloseTo(0.25, 1);
    expect(value(used, "y") + value(used, "height")).toBeCloseTo(value(held, "y") + value(held, "height"), 1);
    expect(host.all("visuals-chart-legend")[0]?.textContent).toContain("Used");
    chart.setBar("a");
    expect(host.all("visuals-lanes-readout")[0]?.textContent).toContain("2 used");
    // The same bar with no used part is a full bar again.
    chart.setLanes(live([{ id: "a", name: "Build", start: 0, end: 500, size: 8 }]));
    expect(host.all("visuals-lanes-mark")[0]?.all("visuals-lanes-used")).toEqual([]);
    expect(host.all("visuals-lanes-mark")[0]?.all("visuals-lanes-bar")[0]?.getAttribute("data-held")).toBeNull();
  });

  it("draws a line and the name of each marker, and a line of the capacity with steps", () => {
    const { host } = chartOf({ ...live(JOBS), markers: [{ name: "Release", time: 250 }], lanes: [{ name: "Memory", capacity: 8, capacitySteps: [{ time: 400, capacity: 16 }], bars: JOBS }] });
    expect(host.all("visuals-lanes-marker")[0]?.getAttribute("d")).toMatch(/^M[\d.]+ [\d.]+V[\d.]+$/);
    expect(host.all("visuals-lanes-at").map((item) => item.textContent)).toEqual(["Now", "Release"]);
    const line = host.all("visuals-lanes-picture")[0]?.all("visuals-lanes-capacity")[0]?.getAttribute("d") ?? "";
    expect(line.split("L")).toHaveLength(4);
  });
});

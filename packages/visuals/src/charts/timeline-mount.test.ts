import { describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import type { SpanRows } from "./lanes-shape.ts";
import { bindWindow, createTimeWindow } from "./time-window.ts";
import { mountTimeline, type TimelineMountInput } from "./timeline-mount.ts";

const HOUR = 3_600_000;
const ROOMS: SpanRows = {
  spans: [
    { lane: "Main hall", start: 0, end: 4 * HOUR },
    { lane: "Small room", start: 6 * HOUR, end: 8 * HOUR },
  ],
};

function mounted(input: Partial<TimelineMountInput> = {}) {
  const host = fakeHost(640);
  const events: unknown[] = [];
  const warnings: string[] = [];
  const window = createTimeWindow();
  const mount = mountTimeline(host as unknown as HTMLElement, {
    rows: ROOMS,
    window,
    emit: (event, payload) => events.push([event, payload]),
    logger: { warn: (_, attributes) => warnings.push(attributes["visuals.chart.reason"] ?? "") },
    ...input,
  });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  /** This function moves the slider of the end, as an arrow key does. */
  const slideEnd = (stop: number): void => {
    one("visuals-timeline-end").value = String(stop);
    one("visuals-timeline-end").dispatchEvent(new Event("input"));
  };
  return { host, events, warnings, window, mount, one, slideEnd };
}

describe("mountTimeline", () => {
  it("has the theme of the host", () => {
    expect(mounted({ theme: "dark" }).one("visuals-timeline").getAttribute("data-theme")).toBe("dark");
    expect(mounted().one("visuals-timeline").getAttribute("data-theme")).toBeNull();
  });

  it("draws the rows of a host, and gives the event of the window", () => {
    const { one, slideEnd, events, window, warnings } = mounted({ props: { label: "The rooms" } });
    expect(one("visuals-timeline").getAttribute("aria-label")).toBe("The rooms");
    slideEnd(Number(one("visuals-timeline-end").max) / 2);
    expect(events).toEqual([["window", { from: 0, to: 4 * HOUR }]]);
    expect(window.range()).toEqual({ from: 0, to: 4 * HOUR });
    one("visuals-timeline-all").dispatchEvent(new Event("click"));
    expect(events.at(-1)).toEqual(["window", { from: null, to: null }]);
    expect(warnings).toEqual([]);
  });

  it("filters each viewer that is bound to its window", () => {
    const { slideEnd, window, one } = mounted();
    let lanes: readonly string[] = [];
    bindWindow({ window, shape: "lanes", data: ROOMS, show: (data) => (lanes = data.spans.map((span) => span.lane)) });
    expect(lanes).toEqual(["Main hall", "Small room"]);
    slideEnd(Number(one("visuals-timeline-end").max) / 2);
    expect(lanes).toEqual(["Main hall"]);
  });

  it("takes the window of the page when it changes, and keeps the window of a person when it does not change", () => {
    const asked = { from: HOUR, to: 2 * HOUR };
    const { mount, window, events } = mounted({ props: { window: asked } });
    expect(window.range()).toEqual(asked);
    window.set({ from: 0, to: HOUR });
    mount.update(ROOMS, { window: { ...asked } });
    expect(window.range()).toEqual({ from: 0, to: HOUR });
    mount.update(ROOMS, { window: null });
    expect(window.range()).toBeUndefined();
    expect(events).toEqual([]);
  });

  it("makes its own window, and shows no data for no rows", () => {
    const { one, mount } = mounted({ window: undefined, rows: null });
    expect(one("visuals-timeline").getAttribute("data-state")).toBe("empty");
    mount.update(ROOMS);
    expect(one("visuals-timeline").getAttribute("data-state")).toBe("ready");
  });

  it("warns about data that it cannot draw", async () => {
    const { one, warnings } = mounted({ rows: { spans: "none" } as unknown as SpanRows });
    expect(one("visuals-timeline").getAttribute("data-state")).toBe("fault");
    await vi.waitFor(() => expect(warnings).toEqual(["spans is not an array of rows"]));
  });

  it("leaves the page after destroy", () => {
    const { host, mount } = mounted();
    mount.destroy();
    mount.destroy();
    expect(host.children).toEqual([]);
  });
});

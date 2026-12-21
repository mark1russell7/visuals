import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { chartTelemetry } from "./otel.ts";
import { CHART_METRICS, CHART_SCOPE } from "./telemetry.ts";
import { createTimeWindow, type TimeRange } from "./time-window.ts";
import { TIMELINE_WORDS, type TimelineData } from "./timeline-model.ts";
import { createTimeline, type TimelineOptions } from "./timeline-view.ts";

const HOUR = 3_600_000;
/** Values for four days. The page has a width of 424 pixels, so one day is 100 pixels, and the plot starts at x = 12. */
const DAYS: TimelineData = { points: [0, 1, 2, 3, 4].map((day) => ({ time: day * 24 * HOUR, value: day })) };
const days = (from: number, to: number): TimeRange => ({ from: from * 24 * HOUR, to: to * 24 * HOUR });
const xOf = (day: number): number => 12 + day * 100;

function shown(options: Partial<TimelineOptions> = {}, width = 424) {
  const host = fakeHost(width);
  const chosen: (TimeRange | undefined)[] = [];
  const view = createTimeline(host as unknown as HTMLElement, { label: "The jobs", data: DAYS, onWindow: (range) => chosen.push(range), ...options });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  const root = one("visuals-timeline");
  const plot = one("visuals-timeline-plot");
  /** This function sends an event of a pointer to the plot, as a browser does. */
  const point = (type: string, x: number, more: object = {}): void => {
    plot.dispatchEvent(Object.assign(new Event(type), { clientX: x, button: 0, pointerId: 1, pointerType: "mouse", ...more }));
  };
  /** This function pulls a pointer from one x to another x. */
  const pull = (from: number, to: number): void => {
    point("pointerdown", from);
    point("pointermove", to);
    point("pointerup", to);
  };
  const slide = (name: "start" | "end", stop: number): void => {
    one(`visuals-timeline-${name}`).value = String(stop);
    one(`visuals-timeline-${name}`).dispatchEvent(new Event("input"));
  };
  const press = (key: string): Event => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key });
    root.dispatchEvent(event);
    return event;
  };
  const focus = (): unknown => (host.ownerDocument as { readonly activeElement: unknown }).activeElement;
  return { host, view, chosen, one, root, plot, point, pull, slide, press, focus };
}

describe("createTimeline", () => {
  it("shows all the data with no window, and tells the time of the data", () => {
    const { host, root, one, view } = shown();
    expect(root.getAttribute("data-state")).toBe("ready");
    expect(root.getAttribute("role")).toBe("group");
    expect(root.getAttribute("aria-label")).toBe("The jobs");
    expect(root.getAttribute("data-window")).toBeNull();
    expect(host.all("visuals-timeline-line")).toHaveLength(1);
    expect(one("visuals-timeline-readout").textContent).toMatch(/Jan 1.* to .*Jan 5/);
    expect(one("visuals-timeline-all").hidden).toBe(true);
    expect(view.window.range()).toBeUndefined();
  });

  it("makes a window with a pull over the picture, and gives it at each stop", () => {
    const { pull, chosen, root, one, view } = shown();
    pull(xOf(1), xOf(3));
    expect(chosen).toEqual([days(1, 3)]);
    expect(view.window.range()).toEqual(days(1, 3));
    expect(root.getAttribute("data-window")).toBe("");
    expect(one("visuals-timeline-window").getAttribute("x")).toBe(String(xOf(1)));
    expect(one("visuals-timeline-window").getAttribute("width")).toBe("200");
    expect(one("visuals-timeline-readout").textContent).toMatch(/Jan 2.* to .*Jan 4/);
    expect(one("visuals-timeline-all").hidden).toBe(false);
  });

  it("moves an end of the window, and all the window", () => {
    const { pull, view } = shown({ window: createTimeWindow(days(1, 2)) });
    pull(xOf(2) + 3, xOf(3));
    expect(view.window.range()).toEqual(days(1, 3));
    pull(xOf(1) - 3, xOf(2));
    expect(view.window.range()).toEqual(days(2, 3));
    pull(xOf(2.5), xOf(0.5));
    expect(view.window.range()).toEqual(days(0, 1));
  });

  it("holds an end from a larger distance for a finger", () => {
    const { point, plot } = shown({ window: createTimeWindow(days(1, 3)) });
    point("pointerdown", xOf(1) - 20, { pointerType: "touch" });
    expect(plot.getAttribute("data-grip")).toBe("start");
    point("pointercancel", xOf(1));
    point("pointerdown", xOf(1) - 20);
    expect(plot.getAttribute("data-grip")).toBe("new");
  });

  it("removes the window with a press outside it, and keeps it with a press in it", () => {
    const { pull, view, chosen } = shown({ window: createTimeWindow(days(1, 2)) });
    pull(xOf(1.5), xOf(1.5) + 2);
    expect(view.window.range()).toEqual(days(1, 2));
    pull(xOf(3), xOf(3) + 2);
    expect(view.window.range()).toBeUndefined();
    expect(chosen).toEqual([undefined]);
  });

  it("puts the window back when the browser takes the pointer", () => {
    const { point, view } = shown({ window: createTimeWindow(days(1, 2)) });
    point("pointerdown", xOf(3));
    point("pointermove", xOf(4));
    expect(view.window.range()).toEqual(days(3, 4));
    point("pointercancel", xOf(4));
    expect(view.window.range()).toEqual(days(1, 2));
    point("pointermove", xOf(0));
    expect(view.window.range()).toEqual(days(1, 2));
  });

  it("moves the window also when the browser does not give it the pointer", () => {
    const { plot, pull, view } = shown();
    const asked: number[] = [];
    Object.assign(plot, {
      setPointerCapture: (id: number) => {
        asked.push(id);
        throw new DOMException("No active pointer with the given id is found.", "NotFoundError");
      },
    });
    pull(xOf(1), xOf(2));
    expect(asked).toEqual([1]);
    expect(view.window.range()).toEqual(days(1, 2));
  });

  it("does not use a second pointer or a second button", () => {
    const { point, view } = shown();
    point("pointerdown", xOf(1), { button: 2 });
    point("pointermove", xOf(3));
    expect(view.window.range()).toBeUndefined();
    point("pointerdown", xOf(1));
    point("pointerdown", xOf(0), { pointerId: 2 });
    point("pointermove", xOf(4), { pointerId: 2 });
    point("pointerup", xOf(4), { pointerId: 2 });
    point("pointermove", xOf(2));
    expect(view.window.range()).toEqual(days(1, 2));
  });

  it("has two sliders with a name and a text for each end", () => {
    const { slide, one, view } = shown();
    const [start, end] = [one("visuals-timeline-start"), one("visuals-timeline-end")];
    expect([start, end].map((range) => range.getAttribute("aria-label"))).toEqual([TIMELINE_WORDS.start, TIMELINE_WORDS.end]);
    // A step is one hour, so the last stop is 96.
    expect([start.value, end.value, end.max]).toEqual(["0", "96", "96"]);
    slide("start", 24);
    slide("end", 48);
    expect(view.window.range()).toEqual(days(1, 2));
    expect([start, end].map((range) => range.getAttribute("aria-valuetext"))).toEqual([expect.stringContaining("Jan 2"), expect.stringContaining("Jan 3")]);
  });

  it("keeps one step between the two sliders", () => {
    const { slide, one, view } = shown({ window: createTimeWindow(days(1, 2)) });
    slide("start", 90);
    expect(view.window.range()).toEqual({ from: 47 * HOUR, to: 48 * HOUR });
    expect(one("visuals-timeline-start").value).toBe("47");
    slide("start", 90);
    expect(one("visuals-timeline-start").value).toBe("47");
    slide("end", 0);
    expect(view.window.range()).toEqual({ from: 47 * HOUR, to: 48 * HOUR });
  });

  it("removes the window with Escape and with the button, and gives the focus back", () => {
    const { press, one, view, focus, chosen } = shown({ window: createTimeWindow(days(1, 2)) });
    expect(press("a").defaultPrevented).toBe(false);
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(view.window.range()).toBeUndefined();
    // A dialog around the timeline then gets the next Escape.
    expect(press("Escape").defaultPrevented).toBe(false);
    view.window.set(days(1, 2));
    one("visuals-timeline-all").focus();
    one("visuals-timeline-all").dispatchEvent(new Event("click"));
    expect(view.window.range()).toBeUndefined();
    expect(focus()).toBe(one("visuals-timeline-start"));
    expect(chosen).toEqual([undefined, undefined]);
  });

  it("follows a window that a different viewer sets, and does not tell the page about it", () => {
    const window = createTimeWindow();
    const { root, chosen, one } = shown({ window });
    window.set(days(2, 3));
    expect(root.getAttribute("data-window")).toBe("");
    expect(one("visuals-timeline-start").value).toBe("48");
    expect(chosen).toEqual([]);
  });

  it("keeps the window for new data, and shows a new name", () => {
    const { view, root, one } = shown({ window: createTimeWindow(days(1, 2)) });
    view.setData({ spans: [{ lane: "A", start: 0, end: 48 * HOUR }] }, { label: "The rooms" });
    expect(view.window.range()).toEqual(days(1, 2));
    expect(root.getAttribute("aria-label")).toBe("The rooms");
    expect(one("visuals-timeline-window").getAttribute("width")).toBe("200");
  });

  it("shows a message and no picture for empty data and for data with a fault", () => {
    const { host, view, root, one, pull } = shown({ data: { points: [] } });
    expect(root.getAttribute("data-state")).toBe("empty");
    expect(one("visuals-timeline-message").textContent).toBe(TIMELINE_WORDS.empty);
    expect(one("visuals-timeline-start").disabled).toBe(true);
    pull(20, 200);
    expect(view.window.range()).toBeUndefined();
    view.setData({ spans: [{ lane: "A", start: 5, end: 1 }] });
    expect(root.getAttribute("data-state")).toBe("fault");
    expect(one("visuals-timeline-message").textContent).toContain("is before its start");
    expect(view.faults()).toHaveLength(1);
    expect(host.all("visuals-timeline-line")).toHaveLength(0);
    view.setData(DAYS);
    expect(root.getAttribute("data-state")).toBe("ready");
    expect(one("visuals-timeline-message").hidden).toBe(true);
  });

  it("has a readout and no picture in a plot with no size", () => {
    const { host, one } = shown({}, 0);
    expect(host.all("visuals-timeline-line")).toHaveLength(0);
    expect(one("visuals-timeline-readout").textContent).toContain("Jan 1");
  });

  it("stops after dispose: it leaves the page, and it does not follow the window", () => {
    const window = createTimeWindow();
    const { host, view, root, point } = shown({ window });
    view.dispose();
    view.dispose();
    expect(host.children).toEqual([]);
    window.set(days(1, 2));
    expect(root.getAttribute("data-window")).toBeNull();
    point("pointerdown", xOf(3));
    point("pointermove", xOf(4));
    expect(window.range()).toEqual(days(1, 2));
  });
});

describe("the telemetry of the render of a timeline", () => {
  const PRIVATE = "Private name 9b1e";
  const capture = captureTelemetry();
  let unregister: () => void = () => undefined;

  beforeAll(() => {
    unregister = capture.register();
  });
  beforeEach(async () => {
    await capture.reset();
  });
  afterAll(async () => {
    unregister();
    await capture.shutdown();
  });

  const facts = async () =>
    (await capture.spans())
      .filter((span) => span.instrumentationScope.name === CHART_SCOPE)
      .map(({ attributes }) => [attributes["visuals.chart.kind"], attributes["visuals.chart.cause"], attributes["visuals.chart.state"], attributes["visuals.chart.marks"]]);

  it("gives a span and the metrics of each render, with no text of the data", async () => {
    const { view } = shown({ label: PRIVATE, telemetry: chartTelemetry() });
    view.setData({ spans: [{ lane: PRIVATE, start: 2, end: 1 }] });
    view.setData({ points: [] });
    expect(await facts()).toEqual([
      ["timeline", "create", "ready", 5],
      ["timeline", "data", "fault", 0],
      ["timeline", "data", "empty", 0],
    ]);
    const points = await capture.metricPoints();
    expect(points.map((point) => point.name)).toEqual(expect.arrayContaining(Object.values(CHART_METRICS)));
    expect(JSON.stringify([(await capture.spans()).map(({ name, attributes, events }) => ({ name, attributes, events })), points])).not.toContain(PRIVATE);
  });

  it("records no render for a move of the window, and nothing with no telemetry", async () => {
    const { pull } = shown({ telemetry: chartTelemetry() });
    pull(xOf(1), xOf(3));
    expect(await facts()).toHaveLength(1);
    await capture.reset();
    shown();
    expect(await facts()).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { CHART_LOG_ATTRIBUTES } from "./log.ts";
import type { WaveSignal, Waves } from "./waves-model.ts";
import { createWaves, type WavesOptions } from "./waves-view.ts";

const minute = 60_000;
const at = (...values: number[]): { time: number; value: number }[] => values.map((value, index) => ({ time: index * minute, value }));
const heat: WaveSignal = { name: "Heat", unit: "°C", points: at(48, 51, 50, 52) };
const load: WaveSignal = { name: "Load", unit: "%", points: at(20, 75, 40, 95), limit: { near: 70, over: 90 }, zero: true, top: 100 };
const fan: WaveSignal = { name: "Fan", unit: "rpm", points: [] };
const data: Waves = { signals: [heat, load, fan] };

function start(more: Partial<WavesOptions> = {}, width = 208) {
  const host = fakeHost(width);
  const times: (number | undefined)[] = [];
  const faults: string[] = [];
  const view = createWaves(host as unknown as HTMLElement, {
    label: "The machine",
    data,
    onTime: (time) => void times.push(time),
    logger: { warn: (_message, attributes) => void faults.push(attributes[CHART_LOG_ATTRIBUTES.part]!) },
    ...more,
  });
  const all = (name: string): FakeElement[] => host.all(name);
  const one = (name: string): FakeElement => all(name)[0]!;
  const texts = (name: string): string[] => all(name).map((element) => element.textContent);
  const key = (stop: number): void => {
    one("visuals-waves-range").value = String(stop);
    one("visuals-waves-range").dispatchEvent(new Event("input"));
  };
  return { view, times, faults, all, one, texts, key };
}

/** This function gives an element a box on the page, and moves a pointer over the plot. */
const boxed = (element: FakeElement, left: number, top: number, right: number, bottom: number): void => void Object.assign(element, { getBoundingClientRect: () => ({ left, top, right, bottom }) });
const move = (plot: FakeElement, x: number, y: number): void => void plot.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: x, clientY: y }));

describe("createWaves", () => {
  it("has one card for each signal: its name, its last value, the word of its level and its wave", () => {
    const { texts, all, one } = start();
    expect(texts("visuals-waves-name")).toEqual(["Heat", "Load", "Fan"]);
    expect(texts("visuals-waves-value")).toEqual(["52°C", "95%", ""]);
    expect(texts("visuals-waves-state")).toEqual(["No limit", "Over the limit", "No reading"]);
    expect(all("visuals-waves-card").map((card) => card.getAttribute("data-level"))).toEqual(["ok", "over", "unknown"]);
    expect(all("visuals-wave").map((svg) => svg.getAttribute("viewBox"))).toEqual(["0 0 208 44", "0 0 208 44", "0 0 208 44"]);
    expect([one("visuals-waves").getAttribute("aria-label"), one("visuals-waves").getAttribute("data-state"), texts("visuals-chart-entry")]).toEqual(["The machine", "ready", ["Over the limit", "Near the limit", "Below the limit"]]);
  });

  it("tells each signal to a screen reader, and hides the cards from it", () => {
    const { one, all } = start();
    expect(one("visuals-waves-summary").textContent).toContain("Over the limit: 1 of 3.");
    expect(all("visuals-waves-card").every((card) => card.getAttribute("aria-hidden") === "true")).toBe(true);
  });

  it("puts the worst signal first only when the page asks for it", () => {
    const { texts, view } = start({ worstFirst: true });
    expect(texts("visuals-waves-name")).toEqual(["Load", "Heat", "Fan"]);
    view.setData(data, { worstFirst: false });
    expect(texts("visuals-waves-name")).toEqual(["Heat", "Load", "Fan"]);
  });

  it("goes back in time in each card together, with the level of that time", () => {
    const { key, texts, times, all, one } = start();
    expect(one("visuals-waves-range").value).toBe("3");
    key(1);
    expect(texts("visuals-waves-value")).toEqual(["51°C", "75%", ""]);
    expect(texts("visuals-waves-state")).toEqual(["No limit", "Near the limit", "No reading"]);
    expect(times).toEqual([minute]);
    // The line of the time is at the same place in each card. A signal with no reading has no dot.
    const lines = all("visuals-waves-cursor").map((line) => line.getAttribute("d"));
    expect(new Set(lines)).toEqual(new Set(["M70.7 0V44"]));
    expect(all("visuals-waves-now").map((dot) => dot.hasAttribute("data-on"))).toEqual([true, true, false]);
    expect(one("visuals-waves-range").getAttribute("aria-valuetext")).toMatch(/00:01 UTC\. Heat: 51°C\. Load: 75%\. Fan: No reading$/);
    one("visuals-waves-range").dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    expect(texts("visuals-waves-value")).toEqual(["52°C", "95%", ""]);
    expect([times.at(-1), one("visuals-waves-range").value, one("visuals-waves-readout").textContent]).toEqual([undefined, "3", ""]);
  });

  it("chooses the time below a pointer, and keeps it in the space between two cards", () => {
    const { all, one, view } = start();
    all("visuals-waves-card").forEach((card, index) => boxed(card, index * 220, 0, index * 220 + 208, 90));
    all("visuals-waves-strip").forEach((strip, index) => boxed(strip, index * 220, 20, index * 220 + 208, 64));
    const plot = one("visuals-waves-plot");
    move(plot, 220 + 4 + 2 * (200 / 3) + 10, 40);
    expect(view.time()).toBe(2 * minute);
    move(plot, 214, 40);
    expect(view.time()).toBe(2 * minute);
    move(plot, 0, 40);
    expect(view.time()).toBe(0);
  });

  it("keeps the time that a person reads when new values come", () => {
    const { key, view, texts } = start();
    key(1);
    const later = (signal: WaveSignal): WaveSignal => ({ ...signal, points: [...signal.points.slice(1), ...(signal.points.length > 0 ? [{ time: 4 * minute, value: 60 }] : [])] });
    view.setData({ signals: data.signals.map(later) });
    expect([view.time(), texts("visuals-waves-value")]).toEqual([minute, ["51°C", "75%", ""]]);
    view.setTime(undefined);
    expect(texts("visuals-waves-value")).toEqual(["60°C", "60%", ""]);
  });

  it("takes the time of a page with no call of onTime, so two charts share one time", () => {
    const { view, times } = start();
    view.setTime(1.4 * minute);
    expect([view.time(), times]).toEqual([minute, []]);
  });

  it("shows a message for no signal and for a fault, and logs the fault", () => {
    const { view, one, all, faults } = start({ data: { signals: [] } });
    expect([one("visuals-waves").getAttribute("data-state"), one("visuals-waves-message").textContent, one("visuals-waves-range").disabled]).toEqual(["empty", "No data", true]);
    view.setData({ signals: [{ name: "A", points: at(1, Number.NaN) }] });
    expect([one("visuals-waves").getAttribute("data-state"), all("visuals-waves-card").length, faults]).toEqual(["fault", 0, ["signals[0].points[1].value"]]);
    expect(view.faults()).toHaveLength(1);
  });

  it("draws no picture in a card with no width", () => {
    const { all } = start({}, 0);
    expect(all("visuals-wave-edge")).toEqual([]);
  });

  it("leaves the page after dispose, and hears no key", () => {
    const { view, one, all, times } = start();
    const range = one("visuals-waves-range");
    view.dispose();
    view.dispose();
    range.dispatchEvent(new Event("input"));
    expect([all("visuals-waves").length, times]).toEqual([0, []]);
  });
});

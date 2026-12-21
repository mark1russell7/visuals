import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { tickForward, tickStart } from "./stepper-model.ts";
import { createStepper } from "./stepper-view.ts";

/** A count from 0 to 3: a pure process with an end. */
const COUNT = { start: 0, tick: (state: number) => (state < 3 ? state + 1 : undefined) };

/** A host of a page with the timers of the test. */
function timedHost(): FakeElement {
  const host = fakeHost();
  Object.assign(host.ownerDocument, { defaultView: { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout } });
  return host;
}

const button = (root: FakeElement, name: string): FakeElement => root.all(`visuals-stepper-${name}`)[0]!;
const status = (root: FakeElement): string => root.all("visuals-stepper-status")[0]!.textContent;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the tick stepper", () => {
  it("gives the next state of a pure process until its end", () => {
    let place = tickStart(COUNT);
    for (let at = 0; at < 5; at += 1) place = tickForward(COUNT, place);
    expect(place).toEqual({ state: 3, index: 3, next: undefined });
  });

  it("plays one tick at each interval, pauses, steps, resets and stops at the end", () => {
    vi.useFakeTimers();
    const drawn: number[] = [];
    const view = createStepper(timedHost() as unknown as HTMLElement, { label: "Count", ...COUNT, draw: (state) => drawn.push(state), interval: 100 });
    const root = view.element as unknown as FakeElement;
    expect([drawn, view.playing(), status(root)]).toEqual([[0], false, "Tick 0"]);

    button(root, "play").dispatchEvent(new Event("click"));
    vi.advanceTimersByTime(100);
    expect([view.index(), button(root, "play").textContent]).toEqual([1, "Pause"]);
    button(root, "play").dispatchEvent(new Event("click"));
    vi.advanceTimersByTime(500);
    expect(view.index()).toBe(1);

    button(root, "step").dispatchEvent(new Event("click"));
    button(root, "reset").dispatchEvent(new Event("click"));
    expect(drawn).toEqual([0, 1, 2, 0]);

    view.play();
    vi.advanceTimersByTime(1000);
    expect([view.state(), view.playing(), status(root), button(root, "step").disabled]).toEqual([3, false, "Tick 3, the end", true]);
    // Play at the end starts again from the start.
    view.play();
    expect(view.state()).toBe(0);
    view.dispose();
    vi.advanceTimersByTime(500);
    expect(view.state()).toBe(0);
  });

  it("does not play by itself for a person who asks for less motion", () => {
    vi.useFakeTimers();
    const still = createStepper(timedHost() as unknown as HTMLElement, { label: "Count", ...COUNT, draw: () => undefined, autoplay: true });
    expect(still.playing()).toBe(true);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const quiet = createStepper(timedHost() as unknown as HTMLElement, { label: "Count", ...COUNT, draw: () => undefined, autoplay: true });
    expect(quiet.playing()).toBe(false);
  });

  it("stops and logs a warning when a tick throws", () => {
    vi.useFakeTimers();
    const warnings: string[] = [];
    const view = createStepper(timedHost() as unknown as HTMLElement, {
      label: "Count",
      start: 0,
      tick: (state: number) => {
        if (state === 1) throw new Error("no second tick");
        return state + 1;
      },
      draw: () => undefined,
      interval: 100,
      logger: { warn: (_message, attributes) => warnings.push(attributes["visuals.chart.reason"]!) },
    });
    view.play();
    vi.advanceTimersByTime(1000);
    const root = view.element as unknown as FakeElement;
    expect([view.playing(), root.getAttribute("data-state"), status(root)]).toEqual([false, "fault", "The player stopped: no second tick"]);
    expect(warnings).toEqual(["no second tick"]);
  });
});

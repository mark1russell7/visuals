import fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { tickBack, tickForward, tickStart } from "./stepper-model.ts";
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

  it("gives the place of before after a tick forward and a tick back, at each place of any process", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 9 }), { maxLength: 12 }), (steps) => {
        // The state is a sum, and each tick adds a different number. Thus a wrong count of the ticks gives a different state.
        const process = { start: 0, tick: (state: number, index: number) => (index < steps.length ? state + steps[index]! : undefined) };
        let place = tickStart(process);
        expect(tickBack(process, place)).toEqual(place);
        for (const _ of steps) {
          const next = tickForward(process, place);
          expect(tickBack(process, next)).toEqual(place);
          place = next;
        }
      }),
    );
  });

  it("goes one tick back and forward with the buttons and with the keys, and gives the first tick again", () => {
    vi.useFakeTimers();
    const drawn: number[] = [];
    const view = createStepper(timedHost() as unknown as HTMLElement, { label: "Count", ...COUNT, draw: (state) => drawn.push(state), interval: 100 });
    const root = view.element as unknown as FakeElement;
    const press = (key: string, held = {}): Event => {
      const event = Object.assign(new Event("keydown", { cancelable: true }), { key, ...held });
      root.dispatchEvent(event);
      return event;
    };
    expect(["play", "back", "step", "reset"].map((name) => button(root, name).getAttribute("aria-keyshortcuts"))).toEqual([null, "ArrowLeft", "ArrowRight", "Home"]);
    expect([button(root, "back").textContent, button(root, "back").disabled]).toEqual(["Back", true]);

    button(root, "step").dispatchEvent(new Event("click"));
    expect(button(root, "back").disabled).toBe(false);
    button(root, "back").dispatchEvent(new Event("click"));
    expect([drawn, view.index(), status(root), button(root, "back").disabled]).toEqual([[0, 1, 0], 0, "Tick 0", true]);

    // A step back stops a player that plays. A step back at the start draws nothing.
    view.play();
    vi.advanceTimersByTime(200);
    view.back();
    expect([view.playing(), view.state()]).toEqual([false, 1]);
    view.back();
    view.back();
    expect(drawn).toEqual([0, 1, 0, 1, 2, 1, 0]);

    expect(press("ArrowRight").defaultPrevented).toBe(true);
    press("ArrowRight");
    press("ArrowLeft");
    expect(view.index()).toBe(1);
    press("Home");
    expect(view.index()).toBe(0);
    // A key of the browser or of no button stays with the page.
    expect([press("ArrowRight", { altKey: true }).defaultPrevented, press("x").defaultPrevented, view.index()]).toEqual([false, false, 0]);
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

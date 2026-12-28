import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeElement, fakeHost } from "../../test/fake-page.ts";
import { replayOf, replayPlay, type Replay } from "../replay.ts";
import { AWAY_STEP, STILL_STEP, createScrubber } from "./scrubber.ts";
import { SCRUBBER_STYLE, adoptScrubberStyle } from "./style.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** A host with the parts of a page that a scrubber uses, and with a clock that the test moves. */
function scrubberPage(): { readonly host: FakeElement; frame(now: number): void } {
  const host = fakeHost();
  const frames: ((now: number) => void)[] = [];
  const element = (): FakeElement => Object.assign(new FakeElement(host.ownerDocument, 480), { style: { setProperty: () => undefined }, dataset: {} });
  Object.assign(host.ownerDocument, {
    createElement: element,
    createElementNS: element,
    defaultView: {
      performance: { now: () => 0 },
      requestAnimationFrame: (step: (now: number) => void) => frames.push(step),
      cancelAnimationFrame: () => undefined,
    },
  });
  return { host, frame: (now) => frames.splice(0).forEach((step) => step(now)) };
}

/** This function makes a scrubber that plays, and it gives the times of each change after frames of 250 ms. */
function play(): { readonly first: boolean; readonly changes: number[] } {
  const { host, frame } = scrubberPage();
  const changes: number[] = [];
  const scrubber = createScrubber(host as unknown as HTMLElement, {
    label: "Time",
    replay: replayPlay(replayOf({ from: 0, to: 100 }, 0)),
    format: String,
    onChange: (replay: Replay) => changes.push(replay.at),
    duration: 10_000,
  });
  const first = scrubber.replay().playing;
  if (!first) (scrubber.element as unknown as FakeElement).all("visuals-scrubber-play")[0]!.dispatchEvent(new Event("click"));
  changes.length = 0;
  for (let now = 250; now <= 2000; now += 250) frame(now);
  scrubber.dispose();
  return { first, changes };
}

describe("a scrubber for a person who asks for less motion", () => {
  it("does not start by itself, and goes in a few large steps", () => {
    expect(play()).toEqual({ first: true, changes: [2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20] });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(STILL_STEP).toBe(1000);
    expect(play()).toEqual({ first: false, changes: [10, 20] });
  });
});

/**
 * This function plays a scrubber that is off the screen for 3 seconds, and it gives the time of the clock and of the replay at each change.
 * `middle` starts after the first second.
 */
function playAway(middle: () => void = () => undefined): number[][] {
  vi.useFakeTimers();
  const { host } = scrubberPage();
  const page = host.ownerDocument as unknown as { defaultView: object };
  const start = performance.now();
  Object.assign(page.defaultView, {
    performance: { now: () => performance.now() - start },
    setTimeout: (step: () => void, wait: number) => setTimeout(step, wait),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  });
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      readonly #tell: (entries: readonly { readonly isIntersecting: boolean }[]) => void;
      constructor(tell: (entries: readonly { readonly isIntersecting: boolean }[]) => void) {
        this.#tell = tell;
      }
      observe(): void {
        this.#tell([{ isIntersecting: false }]);
      }
      disconnect(): void {}
    },
  );
  const changes: number[][] = [];
  const scrubber = createScrubber(host as unknown as HTMLElement, {
    label: "Time",
    replay: replayOf({ from: 0, to: 100 }, 0),
    format: String,
    onChange: (replay: Replay) => changes.push([performance.now() - start, replay.at]),
    duration: 10_000,
  });
  scrubber.setReplay(replayPlay(scrubber.replay()));
  vi.advanceTimersByTime(1000);
  middle();
  vi.advanceTimersByTime(2000);
  scrubber.dispose();
  return changes;
}

describe("a scrubber off the screen", () => {
  it("goes in small steps, and in a few large steps for a person who asks for less motion", () => {
    expect(AWAY_STEP).toBe(250);
    expect(playAway()).toEqual(Array.from({ length: 12 }, (_, step) => (step + 1) * 250).map((now) => [now, now / 100]));
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(playAway()).toEqual([
      [1000, 10],
      [2000, 20],
      [3000, 30],
    ]);
  });

  it("follows a change of the choice while it plays", () => {
    const less = (): void => void vi.stubGlobal("matchMedia", () => ({ matches: true }));
    // The step that waits at the change keeps its time.
    expect(playAway(less).map(([now]) => now)).toEqual([250, 500, 750, 1000, 1250, 2250]);
  });
});

describe("the style sheet of the scrubber as text", () => {
  it("comes from styles/scrubber.css, and the source of the entry has no copy of its rules", () => {
    const source = readFileSync(new URL("./style.ts", import.meta.url), "utf8");
    expect(source).toContain('from "../../styles/scrubber.css?raw"');
    expect(source).not.toMatch(/\.visuals-scrubber[\w-]*\s*\{/);
  });

  it("has each rule of the file, with no comment and on one line", () => {
    expect(SCRUBBER_STYLE.startsWith(".visuals-scrubber { --_ink: var(--scrubber-ink, var(--chart-ink, currentColor));")).toBe(true);
    expect(SCRUBBER_STYLE).toContain("@media (forced-colors: active) {");
    expect(SCRUBBER_STYLE).not.toMatch(/\/\*|\*\/|\n|\s{2}/);
  });

  it("goes to a document one time, with a constructed style sheet", () => {
    const rules: string[] = [];
    class Sheet {
      replaceSync(text: string): void {
        rules.push(text);
      }
    }
    const page = { defaultView: { CSSStyleSheet: Sheet }, adoptedStyleSheets: [] as unknown[] };
    expect([adoptScrubberStyle(page as unknown as Document), adoptScrubberStyle(page as unknown as Document)]).toEqual([true, true]);
    expect([page.adoptedStyleSheets.length, rules]).toEqual([1, [SCRUBBER_STYLE]]);
    expect(adoptScrubberStyle({ defaultView: {} } as unknown as Document)).toBe(false);
  });
});

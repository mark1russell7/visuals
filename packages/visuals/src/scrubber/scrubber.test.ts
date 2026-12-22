import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeElement, fakeHost } from "../../test/fake-page.ts";
import { replayOf, replayPlay, type Replay } from "../replay.ts";
import { STILL_STEP, createScrubber } from "./scrubber.ts";
import { SCRUBBER_STYLE, adoptScrubberStyle } from "./style.ts";

afterEach(() => {
  vi.unstubAllGlobals();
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

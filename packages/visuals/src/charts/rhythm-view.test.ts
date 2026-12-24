/** The view of the rhythms in a page with no layout: the marks, the zoom, the choice, the table, the player and less motion. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { RHYTHM_LIMITS, RHYTHM_LOOP, RHYTHM_PLAY_TIME, RHYTHM_PULSE, RHYTHM_SIZES, type Rhythms } from "./rhythm-model.ts";
import { createRhythm, type RhythmOptions } from "./rhythm-view.ts";

const THREE_FOUR: Rhythms = { parts: [{ name: "Right", beats: 3 }, { name: "Left", beats: 4 }], loop: 2 };
const FIVE_SEVEN: Rhythms = { parts: [{ name: "Bell", beats: 5 }, { name: "Drum", beats: 7 }] };

function made(data: Rhythms, options: Partial<RhythmOptions> = {}) {
  const host = fakeHost(640);
  const view = createRhythm(host as unknown as HTMLElement, { label: "Beats", data, logger: { warn: () => undefined }, ...options });
  const all = (name: string): FakeElement[] => host.all(`visuals-rhythm-${name}`);
  const one = (name: string): FakeElement => all(name)[0]!;
  const click = (name: string): void => void one(name).dispatchEvent(new Event("click"));
  const slide = (stop: number): void => {
    one("range").value = String(stop);
    one("range").dispatchEvent(new Event("input"));
  };
  const key = (name: string, more: object = {}): Event => {
    const event = Object.assign(new Event("keydown", { cancelable: true }), { key: name, altKey: false, ctrlKey: false, metaKey: false, ...more });
    host.all("visuals-rhythm")[0]!.dispatchEvent(event);
    return event;
  };
  /** The dots of the beats in the picture. The signs of the legend and of the readout have a different size. */
  const beats = (): FakeElement[] => all("beat").filter((dot) => dot.getAttribute("r") === String(RHYTHM_SIZES.beat));
  /** The texts of the cells of the table, by row. */
  const rows = (): string[][] => host.all("visuals-table-row").map((row) => row.children.map((cell) => (typeof cell === "string" ? cell : cell.textContent)));
  return { host, view, all, one, click, slide, key, beats, rows };
}

/** The pictures of the browser, one at a time. */
let next: ((now: number) => void) | undefined;
/** This function makes one picture at a time of the browser, in milliseconds. */
function picture(now: number): void {
  const draw = next;
  next = undefined;
  draw?.(now);
}
/** This function makes a picture every 50 milliseconds. */
const pictures = (from: number, to: number): void => {
  for (let now = from; now <= to; now += 50) picture(now);
};

beforeEach(() => {
  next = undefined;
  vi.stubGlobal("requestAnimationFrame", (draw: (now: number) => void) => {
    next = draw;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    next = undefined;
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the picture of the rhythms", () => {
  it("has a dot for each beat of 3 against 4, and one shared beat with a line through the lanes", () => {
    const { beats, all, one, view } = made(THREE_FOUR);
    expect([beats().length, beats().filter((dot) => dot.hasAttribute("data-shared")).length, all("shared").length]).toEqual([7, 2, 1]);
    expect(all("name").map((name) => name.textContent)).toEqual(["Right: 3 beats", "Left: 4 beats"]);
    expect([view.window(), one("message").hidden, one("wider").disabled, one("earlier").disabled, one("later").disabled]).toEqual([RHYTHM_LOOP, true, true, true, true]);
  });

  it("tells a fault and an empty chart as text, with no picture and no player", () => {
    const { view, one, beats, host } = made({ parts: [{ name: "Right", beats: 0 }] });
    expect([view.faults().length, one("message").hidden, beats().length, one("play").disabled, one("table").hidden]).toEqual([1, false, 0, true, true]);
    view.play();
    expect([view.playing(), next]).toEqual([false, undefined]);
    view.setData({ parts: [] });
    expect([host.all("visuals-rhythm")[0]!.getAttribute("data-state"), one("message").textContent]).toEqual(["empty", "No data"]);
    view.setData(THREE_FOUR, { label: "New name" });
    expect([beats().length, host.all("visuals-rhythm")[0]!.getAttribute("aria-label"), one("message").hidden]).toEqual([7, "New name", true]);
  });
});

describe("the zoom of the rhythms", () => {
  it("shows the next subdivisions of each beat after one step, and fewer again after a step back", () => {
    const { click, all, view, one } = made(THREE_FOUR);
    expect(all("part")).toHaveLength(0);
    click("closer");
    const { from, to } = view.window();
    expect(to - from).toBe(0.5);
    const first = all("part").length;
    expect(first).toBeGreaterThan(0);
    click("closer");
    click("wider");
    expect(all("part")).toHaveLength(first);
    click("later");
    expect(view.window()).toEqual({ from: 0.5, to: 1 });
    expect([one("later").disabled, one("earlier").disabled]).toEqual([true, false]);
    click("earlier");
    expect(view.window()).toEqual({ from: 0.25, to: 0.75 });
    click("all");
    expect([view.window(), all("part").length]).toEqual([RHYTHM_LOOP, 0]);
  });

  it("stays at the chosen mark, and stops at the smallest window", () => {
    const { slide, click, view, one } = made(THREE_FOUR);
    slide(1);
    for (let step = 0; step < 20; step += 1) click("closer");
    const { from, to } = view.window();
    expect([to - from, from < 1 / 3 && to > 1 / 3, view.mark()?.exact, one("closer").disabled]).toEqual([RHYTHM_LIMITS.span, true, "1/3", true]);
    click("all");
    expect(view.mark()?.exact).toBe("1/3");
  });

  it("goes with the keys + - and 0, and leaves the keys of the browser", () => {
    const { key, view } = made(THREE_FOUR);
    expect(key("+").defaultPrevented).toBe(true);
    key("=");
    expect(view.window().to - view.window().from).toBe(0.25);
    key("-");
    expect(view.window().to - view.window().from).toBe(0.5);
    key("0");
    expect(view.window()).toEqual(RHYTHM_LOOP);
    expect([key("+", { ctrlKey: true }).defaultPrevented, key("a").defaultPrevented, view.window()]).toEqual([false, false, RHYTHM_LOOP]);
  });

  it("loses the chosen mark when the window leaves it, and tells the page", () => {
    const marks: (string | undefined)[] = [];
    const { slide, view } = made(THREE_FOUR, { onMark: (mark) => void marks.push(mark?.exact) });
    slide(1);
    view.setWindow({ from: 0.5, to: 1 });
    expect([marks, view.mark()]).toEqual([["1/3", undefined], undefined]);
  });
});

describe("the times of the rhythms", () => {
  it("has the same exact times in the table as in the picture, also for the subdivisions", () => {
    const { rows, click, view } = made(THREE_FOUR);
    expect(rows().map((row) => [row[0], row[2]])).toEqual([["Right", "0"], ["Right", "1/3"], ["Right", "2/3"], ["Left", "0"], ["Left", "1/4"], ["Left", "1/2"], ["Left", "3/4"]]);
    expect(rows()[1]![3]).toContain("2/3");
    click("closer");
    const { from, to } = view.window();
    expect(rows().length).toBeGreaterThan(4);
    for (const row of rows()) {
      const [over, under = "1"] = row[2]!.split("/");
      const at = Number(over) / Number(under);
      expect(at >= from && at <= to).toBe(true);
    }
  });

  it("has the exact times of 5 against 7, with no column of the seconds", () => {
    const { rows } = made(FIVE_SEVEN);
    expect(rows().map((row) => row[2])).toEqual(["0", "1/5", "2/5", "3/5", "4/5", "0", "1/7", "2/7", "3/7", "4/7", "5/7", "6/7"]);
    expect(rows()[0]).toHaveLength(4);
  });

  it("tells the chosen mark in the readout and in the text of the slider", () => {
    const { slide, one } = made(THREE_FOUR);
    slide(1);
    expect(one("range").getAttribute("aria-valuetext")).toContain("Right");
    expect(one("range").getAttribute("aria-valuetext")).toContain("1/3");
    expect(one("readout").textContent).toContain("1/3");
    expect(one("ring").hasAttribute("data-on")).toBe(true);
  });
});

describe("the player of the rhythms", () => {
  /** This function plays one loop, and gives the beats and the count of the large marks after each beat. */
  function played(data: Rhythms) {
    const beats: [string, number][] = [];
    const chart = made(data, { onBeat: (beat) => void beats.push([beat.exact, beat.parts.length]) });
    chart.click("play");
    const large = (): number => chart.host.all("visuals-rhythm-beat").filter((dot) => dot.hasAttribute("data-hit")).length;
    return { ...chart, beats, large };
  }

  it("tells each beat one time in its order, and a shared beat with each of its rhythms", () => {
    const { beats, view, one } = played(THREE_FOUR);
    expect([beats, view.playing(), one("play").textContent]).toEqual([[["0", 2]], true, "Pause"]);
    pictures(1000, 1000 + 1950);
    expect(beats).toEqual([["0", 2], ["1/4", 1], ["1/3", 1], ["1/2", 1], ["2/3", 1], ["3/4", 1]]);
    pictures(3000, 3050);
    expect(beats.at(-1)).toEqual(["0", 2]);
  });

  it("makes the marks of a beat large, and small again after the time of a pulse", () => {
    const { large, all, click, view } = played(THREE_FOUR);
    expect([large(), all("shared")[0]!.hasAttribute("data-hit")]).toEqual([2, true]);
    const start = performance.now();
    picture(start + RHYTHM_PULSE + 50);
    expect([large(), all("shared")[0]!.hasAttribute("data-hit")]).toEqual([0, false]);
    click("play");
    expect([view.playing(), all("play")[0]!.textContent]).toEqual([false, "Play"]);
    picture(start + 400);
    expect(next).toBeUndefined();
  });

  it("goes through a loop with no time in RHYTHM_PLAY_TIME seconds", () => {
    const { beats } = played(FIVE_SEVEN);
    pictures(1000, 1000 + RHYTHM_PLAY_TIME * 1000 - 50);
    expect(beats).toHaveLength(11);
    pictures(1000 + RHYTHM_PLAY_TIME * 1000, 1050 + RHYTHM_PLAY_TIME * 1000);
    expect(beats).toHaveLength(12);
  });

  it("has no pulse and no slide for a person who asks for less motion, and tells the same beats", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { beats, large, one } = played(THREE_FOUR);
    const places = new Set<string | null>();
    for (let now = 1000; now <= 2950; now += 50) {
      picture(now);
      expect(large()).toBe(0);
      places.add(one("cursor").getAttribute("d"));
    }
    expect(beats).toHaveLength(6);
    // The start of the loop and the five beats after it: the line has no other place.
    expect(places.size).toBe(6);
  });

  it("stops with new data and after the end of the chart", () => {
    const { view, beats, host } = played(THREE_FOUR);
    view.setData(FIVE_SEVEN);
    expect(view.playing()).toBe(false);
    view.play();
    view.dispose();
    view.dispose();
    const count = beats.length;
    pictures(1000, 1500);
    view.play();
    expect([beats.length, next, host.all("visuals-rhythm")]).toEqual([count, undefined, []]);
  });
});

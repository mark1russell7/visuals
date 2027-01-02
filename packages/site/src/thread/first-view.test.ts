import type { AdvanceFn } from "@mark1russell7/layout-contract/text";
import { filledPart, fitRect, showsRect, ZOOM_LIMITS, type AimFrame, type PictureAim, type PictureView } from "@mark1russell7/visuals/graph";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { denseSample } from "./dense.test-util.ts";
import { cardPlaces, FILL_PADDING, fillGroup, MOST_ZOOM } from "./first-view.ts";
import { boundsOf } from "./focus.ts";
import { TEXT_ZOOM } from "./looks.ts";
import { THREAD_FEATURES } from "./nest.ts";
import { panelId, withPanels } from "./panel.test-util.ts";
import { threadPicture, type ThreadPicture } from "./picture.ts";

/** The width of a text for a font of a system: each character has one part of the size of the font. */
const fontOf = (part: number): AdvanceFn => (text, font) => text.length * part * Number.parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "13");

/** Three models of a font, not real fonts: a wider letter gives more lines in each card, so the columns have other lengths. */
const FONTS: readonly (readonly [name: string, part: number])[] = [
  ["narrow letters", 0.5],
  ["medium letters", 0.54],
  ["wide letters", 0.59],
];

/** The free area of a canvas at each width of the check: a phone and a desktop. */
const AREAS = [360, 375, 390, 412, 430, 1280].map((w) => ({ x: 0, y: 48, w, h: 611 }));

const pictures = FONTS.map(([name, part]) => ({ name, thread: threadPicture(denseSample(16, 10), fontOf(part)) }));
const bounds = (thread: ThreadPicture) => boundsOf(thread, [...thread.places.keys()])!;
const viewOf = (thread: ThreadPicture, aim: PictureAim, area: AimFrame["area"]): PictureView => aim({ bounds: bounds(thread), area, view: { x: 0, y: 0, k: 1 }, limits: ZOOM_LIMITS });

describe("the first view of a thread picture", () => {
  it.each(pictures)("fills 80 % of the canvas at each width with $name, for each entry of the picture", ({ thread }) => {
    const cards = cardPlaces(thread);
    const entries = [...thread.kinds].filter(([, kind]) => kind === "entry").map(([id]) => id);
    expect(entries.length).toBeGreaterThan(300);
    for (const id of entries) {
      for (const area of AREAS) {
        const view = viewOf(thread, fillGroup(thread, [id])!, area);
        expect(filledPart(view, cards, area), `${id} at ${String(area.w)} px`).toBeGreaterThanOrEqual(0.8);
        expect(showsRect(view, thread.places.get(id)!, area, FILL_PADDING - 1e-6)).toBe(true);
        expect(view.k).toBeGreaterThanOrEqual(TEXT_ZOOM);
      }
    }
  });

  // The time of a shared computer is not a measure, so the gate of the time is for CI only.
  it.runIf(process.env["CI"] !== undefined).each(pictures)("takes less than 20 ms at each width with $name", ({ thread }) => {
    const id = [...thread.kinds].filter(([, kind]) => kind === "entry")[150]![0];
    for (const area of AREAS) {
      const times = Array.from({ length: 9 }, () => {
        const from = performance.now();
        viewOf(thread, fillGroup(thread, [id])!, area);
        return performance.now() - from;
      });
      expect(times.sort((a, b) => a - b)[4]).toBeLessThan(20);
    }
  });

  it("fills the canvas with the boxes of the list, and gives no aim for a group with no place", () => {
    const { thread } = pictures[0]!;
    const [id] = [...thread.kinds].find(([, kind]) => kind === "entry")!;
    const box = thread.places.get(id)!;
    const alone = viewOf(thread, fillGroup(thread, [id], [id, "gone"])!, AREAS[0]!);
    // The one box of the list fits, so the view is the frame of this box. The other cards of the picture do not change it.
    expect(alone).toEqual(fitRect(box, AREAS[0]!, { most: MOST_ZOOM, padding: FILL_PADDING }));
    expect(alone).not.toEqual(viewOf(thread, fillGroup(thread, [id])!, AREAS[0]!));
    expect(fillGroup(thread, ["gone"])).toBeUndefined();
    expect(fillGroup(thread, [])).toBeUndefined();
  });

  it("does not count a panel as a card", () => {
    const thread = threadPicture(withPanels(denseSample(2, 4), "e0-1"), fontOf(0.5));
    const panel = thread.places.get(panelId("e0-1"));
    expect(panel).toBeDefined();
    expect(cardPlaces(thread)).toContain(thread.places.get("e0-1"));
    expect(cardPlaces(thread)).not.toContain(panel);
  });

  it("tells a page that the build has `fill`, and the mount gives its aim to the stage at once", () => {
    expect(THREAD_FEATURES).toContain("fill");
    const mount = fs.readFileSync(new URL("./mount.ts", import.meta.url), "utf8");
    const body = mount.slice(mount.indexOf("    fill(group, among, animate = false) {"), mount.indexOf("    reveal(id, covered) {"));
    expect(body).toContain("stage.setView(aimLive(() => fillGroup(thread, group, among)), animate);");
  });
});

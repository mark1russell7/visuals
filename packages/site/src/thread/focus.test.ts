import { aimReveal, rectToScreen, showsRect, ZOOM_LIMITS, type PictureView } from "@mark1russell7/visuals/graph";
import { checkPicture, type Rect } from "@mark1russell7/layout-contract";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { denseSample } from "./dense.test-util.ts";
import { boundsOf, focusRects, focusStep } from "./focus.ts";
import { TEXT_ZOOM } from "./looks.ts";
import { threadPicture, type ThreadPicture } from "./picture.ts";
import { DEMO_FIELDS, demoValue, regroup } from "./regroup.ts";
import { sampleThread } from "./sample.ts";

const dense = denseSample();
const byDay = regroup(dense, "day", (box) => (typeof box.data?.["at"] === "string" ? box.data["at"].slice(0, 10) : "none"));
const byText = regroup(dense, "text", (box) => String(box.data?.["label"]).split(" ")[0] ?? "");
const before = threadPicture(byDay, fakeAdvance);
const after = threadPicture(byText, fakeAdvance, { keep: before });

/** The free areas of a wide view and of a phone, in CSS pixels. */
const AREAS: readonly Rect[] = [
  { x: 0, y: 52, w: 940, h: 640 },
  { x: 0, y: 56, w: 390, h: 420 },
];

/** This function gives the view that shows a focused box, as the mount asks the stage. */
const aimed = (thread: ThreadPicture, id: string, view: PictureView, area: Rect): PictureView => {
  const all = boundsOf(thread, thread.document.boxes.map((box) => box.id))!;
  const topic = thread.kinds.get(id) !== "entry";
  return aimReveal(focusRects(thread, id), { least: topic ? 0.06 : TEXT_ZOOM, most: 1.25, margin: 24 })({ bounds: all, area, view, limits: ZOOM_LIMITS });
};

describe("a regroup by a different field", () => {
  it("keeps each box that is not a group, and gives the boxes other containers", () => {
    const names = (thread: ThreadPicture) => thread.document.boxes.filter((box) => !box.id.startsWith("group:")).map((box) => box.id);
    expect(names(after)).toEqual(names(before));
    const parent = (thread: ThreadPicture) => thread.document.boxes.find((box) => box.id === "e2-3")?.parent;
    expect(parent(before)).toBe("group:day:2026-03-18");
    expect(parent(after)).toBe("group:text:The");
  });

  it("brings the camera back to the focused box in a wide view and on a phone", () => {
    let moved = 0;
    for (const area of AREAS) {
      for (const id of ["e0-0", "e2-3", "e5-19", "t3-4"]) {
        const from = aimed(before, id, { x: 0, y: 0, k: 1 }, area);
        expect(showsRect(from, before.places.get(id)!, area)).toBe(true);
        const step = focusStep(before, after, id);
        expect(step).not.toBe("gone");
        const to = step === "show" ? aimed(after, id, from, area) : from;
        const place = after.places.get(id)!;
        expect(showsRect(to, place, area)).toBe(true);
        // A person reads the text of an entry after the regroup too.
        if (after.kinds.get(id) === "entry") expect(rectToScreen(to, place).h).toBeGreaterThanOrEqual(place.h * TEXT_ZOOM);
        if (!showsRect(from, place, area)) moved += 1;
      }
    }
    // Without the step, the camera shows a different part of the picture for some of these boxes.
    expect(moved).toBeGreaterThan(0);
  });
});

describe("the groups of the demo", () => {
  it("gives a picture with no finding for each field, and keeps the parts in their message", () => {
    const sample = sampleThread();
    for (const field of DEMO_FIELDS) {
      const document = regroup(sample, field, (box) => demoValue(box, field));
      const thread = threadPicture(document, fakeAdvance);
      expect(checkPicture(thread.picture)).toEqual([]);
      expect(thread.issues).toEqual([]);
      expect(document.boxes.find((box) => box.id === "m01#0")?.parent).toBe("m01");
      expect(document.boxes.filter((box) => box.parent === undefined).every((box) => box.id.startsWith(`group:${field}:`))).toBe(true);
    }
    expect(demoValue({ id: "x" }, "day")).toBe("No day");
    expect(demoValue({ id: "x" }, "kind")).toBe("No kind");
  });
});

describe("focusStep", () => {
  it("keeps the camera when the box has the same place", () => {
    expect(focusStep(before, before, "e2-3")).toBe("keep");
    expect(focusStep(before, threadPicture(byDay, fakeAdvance, { keep: before }), "e2-3")).toBe("keep");
  });

  it("tells that a group of the old field is gone", () => {
    expect(focusStep(before, after, "group:day:2026-03-18")).toBe("gone");
  });

  it("shows a box that the picture before did not have", () => {
    expect(focusStep(before, after, "group:text:The")).toBe("show");
  });
});

describe("focusRects", () => {
  it("gives the largest group of boxes first, and the box alone last", () => {
    const rects = focusRects(before, "e0-0");
    expect(rects.at(-1)).toEqual(before.places.get("e0-0"));
    const areas = rects.map((rect) => rect.w * rect.h);
    expect(areas).toEqual([...areas].sort((a, b) => b - a));
    expect(focusRects(before, "t3-4").at(-1)).toEqual(before.places.get("t3-4"));
  });

  it("gives nothing for a box that the picture does not have", () => {
    expect(focusRects(before, "not a box")).toEqual([]);
    expect(boundsOf(before, [])).toBeUndefined();
  });
});

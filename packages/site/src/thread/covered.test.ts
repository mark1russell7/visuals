import { describe, expect, it } from "vitest";
import { coveredRects } from "./covered.ts";
import { THREAD_FEATURES } from "./nest.ts";

const size = { width: 1280, height: 800 };

describe("coveredRects", () => {
  it("gives a full strip for each distance of the page", () => {
    expect(coveredRects(size, { top: 60, right: 300 }, [])).toEqual([
      { x: 0, y: 0, w: 1280, h: 60 },
      { x: 980, y: 0, w: 300, h: 800 },
    ]);
  });

  it("gives the exact rectangles of the page, so the pocket next to a bar stays free", () => {
    const bar = { x: 10, y: 10, w: 960, h: 44 };
    expect(coveredRects(size, { top: 60, rects: [bar] }, [])).toEqual([bar]);
  });

  it("adds the elements of the view, and leaves out an element with no size", () => {
    const legend = { x: 10, y: 600, w: 220, h: 190 };
    expect(coveredRects(size, {}, [legend, { x: 0, y: 0, w: 0, h: 0 }])).toEqual([legend]);
  });

  it("has a name in the list of the features", () => {
    expect(THREAD_FEATURES).toContain("covered-rects");
  });
});

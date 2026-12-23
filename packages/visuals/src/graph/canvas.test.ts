import { describe, expect, it } from "vitest";
import * as canvas from "./canvas.ts";
import * as graph from "../graph.ts";

describe("the entry of the camera and the gestures", () => {
  it("gives the same values as the entry of the picture", () => {
    const all: Readonly<Record<string, unknown>> = graph;
    expect(Object.entries(canvas).filter(([name, value]) => all[name] !== value)).toEqual([]);
  });

  it("has each part that a canvas of HTML elements needs", () => {
    expect(Object.keys(canvas)).toEqual(expect.arrayContaining(["UNIT_VIEW", "createDrags", "dragElement", "navigateCanvas", "panView", "viewTransform", "zoomView"]));
  });

  it("has no painter and no stage", () => {
    expect(Object.keys(canvas).filter((name) => /^(paint|draw|create(?!Drags))/.test(name))).toEqual([]);
  });
});

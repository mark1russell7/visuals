import { describe, expect, it } from "vitest";
import type { StageTheme } from "../theme.ts";
import { fitView } from "../extent.ts";
import { cameraLimits, createStage, type StageContent } from "./stage.ts";

/** This function makes a content that counts the calls of the stage. */
function countingContent(): StageContent<string> & { readonly calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    objects: [],
    extent: { center: { x: 0, y: 0, z: 0 }, corners: [{ x: 1, y: 1, z: 1 }] },
    has: () => false,
    pick: () => undefined,
    paint: () => void calls.push("paint"),
    dispose: () => void calls.push("dispose"),
  };
}

const theme: StageTheme = { sky: "#ffffff", ground: "#808080" };

describe("createStage", () => {
  it("gives undefined for a browser with no WebGL 2, and adds nothing to the page", () => {
    const asked: string[] = [];
    const added: unknown[] = [];
    const canvas = {
      getContext: (kind: string): null => {
        asked.push(kind);
        return null;
      },
    };
    const container = {
      ownerDocument: { createElement: (tag: string): unknown => (tag === "canvas" ? canvas : undefined) },
      append: (...nodes: unknown[]): void => void added.push(...nodes),
    } as unknown as HTMLElement;
    const content = countingContent();

    const stage = createStage(container, { content, theme, label: "A test stage", views: { home: fitView({ polar: 0.9, azimuth: 0.6 }) }, home: "home" });

    expect(stage).toBeUndefined();
    expect(asked).toEqual(["webgl2"]);
    expect(added).toEqual([]);
    // The page keeps the content: it can show the same data in a different picture.
    expect(content.calls).toEqual([]);
  });
});

describe("cameraLimits", () => {
  const globe = { polar: { min: 0.01, max: Math.PI - 0.01 }, pan: false };

  it("keeps the camera above the plane of the target and lets a person pan, with no options and no camera of the content", () => {
    const limits = cameraLimits({}, undefined);
    expect(limits.polar.min).toBeGreaterThan(0);
    expect(limits.polar.max).toBeLessThan(Math.PI / 2);
    expect(limits.pan).toBe(true);
  });

  it("uses the camera of the content when the options of the stage have no value", () => {
    expect(cameraLimits({}, globe)).toEqual(globe);
  });

  it("uses the options of the stage first, for each value alone", () => {
    expect(cameraLimits({ polar: { max: 1 } }, globe)).toEqual({ polar: { min: 0.01, max: 1 }, pan: false });
    expect(cameraLimits({ pan: true }, globe)).toEqual({ polar: globe.polar, pan: true });
  });

  it("gives a flat map and a globe on one stage different limits when the options leave them out", () => {
    const flat = cameraLimits({}, undefined);
    const round = cameraLimits({}, globe);
    expect(round.polar.max).toBeGreaterThan(Math.PI / 2);
    expect(flat.polar.max).toBeLessThan(Math.PI / 2);
    expect([flat.pan, round.pan]).toEqual([true, false]);
  });
});

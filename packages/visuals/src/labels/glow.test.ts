import { describe, expect, it } from "vitest";
import { titleStrokes } from "../tube.ts";
import { glowTitles } from "./glow.ts";
import type { LabelsContent } from "./layer.ts";

interface FakeLabel {
  readonly dataset: Record<string, string>;
  readonly textContent: string;
}

/** This function makes the part of a layer that the glow uses. The tests have no browser. With `sheets` false, the browser has no constructed style sheets. */
function layerOf(labels: readonly FakeLabel[], sheets: boolean = true) {
  const properties = new Map<string, string>();
  const styles: string[] = [];
  class CSSStyleSheet {
    replaceSync(css: string): void {
      styles.push(css);
    }
  }
  const page = { defaultView: sheets ? { CSSStyleSheet } : {}, adoptedStyleSheets: [] as unknown[] };
  const element = {
    style: { setProperty: (name: string, value: string) => void properties.set(name, value), removeProperty: (name: string) => void properties.delete(name) },
    getRootNode: () => page,
    querySelectorAll: () => labels,
  };
  return { layer: { element } as unknown as Pick<LabelsContent, "element">, properties, styles };
}

const labelsOf = (): FakeLabel[] => [
  { dataset: { kind: "rack" }, textContent: "Rack" },
  { dataset: { kind: "value" }, textContent: "12 W" },
  { dataset: {}, textContent: "note" },
];
const COLOR = "#35dcff";

describe("glowTitles", () => {
  it("gives only the titles a glow, with the strokes of the tokens", () => {
    const labels = labelsOf();
    const { layer, properties, styles } = layerOf(labels);
    glowTitles(layer, { color: COLOR, strength: 0.6, kinds: ["rack"] });
    expect(labels.map((label) => label.dataset["glow"])).toEqual(["Rack", undefined, undefined]);
    const [wide, near] = titleStrokes(COLOR, 1, 0.6);
    expect(Object.fromEntries(properties)).toEqual({
      "--labels-glow-wide-color": COLOR,
      "--labels-glow-wide-width": String(wide?.width),
      "--labels-glow-wide-opacity": String(wide?.opacity),
      "--labels-glow-near-color": COLOR,
      "--labels-glow-near-width": String(near?.width),
      "--labels-glow-near-opacity": String(near?.opacity),
    });
    // The style has a stroke and no blur.
    expect(styles.join("")).toContain("-webkit-text-stroke");
    expect(styles.join("")).not.toContain("blur");
    glowTitles(layer, { color: COLOR, strength: 0.9, kinds: ["rack"] });
    expect(styles).toHaveLength(1);
  });

  it("removes the glow for a light page and for a strength of 0", () => {
    for (const next of [undefined, { color: COLOR, strength: 0, kinds: ["rack"] }]) {
      const labels = labelsOf();
      const { layer, properties } = layerOf(labels);
      glowTitles(layer, { color: COLOR, strength: 0.6, kinds: ["rack"] });
      glowTitles(layer, next);
      expect(labels.map((label) => label.dataset["glow"])).toEqual([undefined, undefined, undefined]);
      expect(properties.size).toBe(0);
    }
  });

  it("leaves the titles plain in a browser that takes no style sheet", () => {
    const labels = labelsOf();
    const { layer, properties } = layerOf(labels, false);
    glowTitles(layer, { color: COLOR, strength: 0.6, kinds: ["rack"] });
    expect(labels[0]?.dataset["glow"]).toBeUndefined();
    expect(properties.size).toBe(0);
  });
});

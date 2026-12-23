import { describe, expect, it } from "vitest";
import { currentOffset, DARK_TUBE_COLORS, LIGHT_TUBE_COLORS, titleStrokes, TUBE_CURRENT, TUBE_STRENGTH, tubeCore, tubeHalo, tubeStrength, tubeStrokes, type TubeColor } from "./tube.ts";

/** This function gives the relative luminance of a color `#rrggbb`, as WCAG 2.2 defines it. */
function luminance(color: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((from) => Number.parseInt(color.slice(from, from + 2), 16) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** This function gives the contrast of two colors, from 1 to 21. */
function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe("tubeStrokes", () => {
  it("gives the halo from wide to narrow, then the color, then a pale core", () => {
    const strokes = tubeStrokes("#35dcff", 2, 0.8);
    expect(strokes.map((stroke) => stroke.color)).toEqual(["#35dcff", "#35dcff", "#35dcff", "#35dcff", "#ffffff"]);
    expect(strokes.map((stroke) => Number(stroke.width.toFixed(3)))).toEqual([14, 9.2, 5.6, 2, 0.72]);
    expect(strokes.map((stroke) => Number(stroke.opacity.toFixed(3)))).toEqual([0.07, 0.11, 0.2, 1, 0.83]);
  });

  it("gives only the color for a strength of 0, and for a strength that is not a number", () => {
    for (const strength of [0, -1, Number.NaN]) expect(tubeStrokes("#0a667e", 2, strength)).toEqual([{ color: "#0a667e", width: 2, opacity: 1 }]);
  });

  it("gets a wider and stronger halo with more strength, and stays below the color at each strength", () => {
    let before = { width: 0, opacity: 0 };
    for (let strength = 0.05; strength <= 1; strength += 0.05) {
      const strokes = tubeStrokes("#35dcff", 1, strength);
      const [wide] = strokes;
      if (wide === undefined) throw new Error("The tube has no halo.");
      expect(wide.width).toBeGreaterThan(before.width);
      expect(wide.opacity).toBeGreaterThanOrEqual(before.opacity);
      expect(Math.max(...strokes.slice(0, 3).map((stroke) => stroke.opacity))).toBeLessThan(0.5);
      before = wide;
    }
  });

  it("keeps the narrow layers when a picture asks for fewer layers", () => {
    const all = tubeHalo(TUBE_STRENGTH);
    expect(tubeHalo(TUBE_STRENGTH, 1)).toEqual(all.slice(-1));
    expect(tubeHalo(TUBE_STRENGTH, 2)).toEqual(all.slice(-2));
    expect(tubeHalo(TUBE_STRENGTH, 9)).toEqual(all);
    expect(tubeHalo(TUBE_STRENGTH, 0)).toEqual([]);
    expect(tubeHalo(TUBE_STRENGTH, 0.5)).toEqual([]);
    expect(tubeStrokes("#35dcff", 1, TUBE_STRENGTH, { halos: 1, core: "#fffbe0" }).map((stroke) => stroke.color)).toEqual(["#35dcff", "#35dcff", "#fffbe0"]);
  });

  it("keeps a strength in its range", () => {
    expect([-1, 0, 0.4, 1, 7, Number.NaN].map(tubeStrength)).toEqual([0, 0, 0.4, 1, 1, 0]);
    expect(tubeCore(7)).toEqual(tubeCore(1));
    expect(tubeCore(0)).toBeUndefined();
  });
});

describe("titleStrokes", () => {
  it("gives two faint strokes that follow the height of the line", () => {
    const strokes = titleStrokes("#ff5cab", 20, 1);
    expect(strokes).toEqual([
      { color: "#ff5cab", width: 11, opacity: 0.1 },
      { color: "#ff5cab", width: 6, opacity: 0.2 },
    ]);
    expect(titleStrokes("#ff5cab", 20, 0)).toEqual([]);
  });
});

describe("currentOffset", () => {
  it("moves the dashes from the start of a line to its end, one full pattern in its time", () => {
    const pattern = TUBE_CURRENT.dash + TUBE_CURRENT.gap;
    expect(currentOffset(0)).toBe(0);
    expect(currentOffset(TUBE_CURRENT.seconds / 2)).toBeCloseTo(-pattern / 2, 9);
    expect(currentOffset(TUBE_CURRENT.seconds * 3)).toBeCloseTo(0, 6);
    // An offset is never above 0: a positive offset moves the dashes to the start of the line.
    for (let time = -3; time < 9; time += 0.13) {
      expect(currentOffset(time)).toBeLessThanOrEqual(0);
      expect(currentOffset(time)).toBeGreaterThan(-pattern - 1e-9);
    }
  });
});

describe("the colors of the tube look", () => {
  const each = (colors: Readonly<Record<string, TubeColor>>): string[] => Object.values(colors).flatMap(({ line, title }) => [line, title]);

  it("have a contrast of 4.5 to 1 or more, also on the darkest and the lightest surface of a page", () => {
    for (const color of each(DARK_TUBE_COLORS)) expect(contrast(color, "#262b33"), color).toBeGreaterThanOrEqual(4.5);
    for (const color of each(LIGHT_TUBE_COLORS)) expect(contrast(color, "#dfe4ed"), color).toBeGreaterThanOrEqual(4.5);
  });
});

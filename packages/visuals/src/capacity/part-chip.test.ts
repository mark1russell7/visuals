import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LEVELS, levelShape } from "../marks/levels.ts";
import { PART_STATES } from "../marks/part.ts";
import { PART_GLYPHS, drawPartChip, type PartChipColors, type PartGlyph } from "./part-chip.ts";
import { PART } from "./sample.ts";

const seed = seedOf("part-chip");
const colors: PartChipColors = { levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" }, accent: "#16181d" };
const glyphs = Object.keys(PART_GLYPHS) as PartGlyph[];
const nameInSvg = (svg: string): string => /<text[^>]*>([^<]*)</.exec(svg)?.[1] ?? "";

/** This function gives points that hold the lines of a path: each point of a line, each control point of a curve, and the limits of the circle of each arc. */
const pointsOf = (path: string): readonly (readonly [number, number])[] => {
  const points: [number, number][] = [];
  let [x, y] = [0, 0];
  const go = (nx: number, ny: number): void => void points.push([(x = nx), (y = ny)]);
  for (const [, name = "", rest = ""] of path.matchAll(/([Mhvlcsaz])([^Mhvlcsaz]*)/g)) {
    const all = [...rest.matchAll(/-?\d*\.?\d+/g)].map(Number);
    const size = { M: 2, h: 1, v: 1, l: 2, c: 6, s: 4, a: 7, z: 0 }[name] ?? 0;
    for (let i = 0; size > 0 && i < all.length; i += size) {
      const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0] = all.slice(i, i + size);
      if (name === "M") go(a, b);
      else if (name === "h") go(x + a, y);
      else if (name === "v") go(x, y + a);
      else if (name === "l") go(x + a, y + b);
      else if (name === "c") (points.push([x + a, y + b], [x + c, y + d]), go(x + e, y + f));
      else if (name === "s") (points.push([x + a, y + b]), go(x + c, y + d));
      else {
        // the two circles of the radius through the two ends: the flags d and e select the center
        const half = Math.hypot(f, g) / 2;
        const far = Math.sqrt(Math.max(0, a * a - half * half)) * (d === e ? -1 : 1);
        const [cx, cy] = [x + f / 2 - (far * g) / (2 * half), y + g / 2 + (far * f) / (2 * half)];
        // each arc of the glyphs is a large arc, thus its whole circle is a good limit
        points.push([cx - a, cy], [cx + a, cy], [cx, cy - a], [cx, cy + a]);
        go(x + f, y + g);
      }
    }
  }
  return points;
};

describe("the small form of a part", () => {
  it("has the glyph, the box at its place, and the sign and the word of the level", () => {
    for (const glyph of glyphs)
      for (const level of LEVELS) {
        const { svg, line } = drawPartChip({ ...PART, state: "on", level, label: "Port" }, glyph, colors, { x: 10, y: 20, width: 80, height: 50 });
        expect(svg).toContain(`data-glyph="${glyph}" d="${PART_GLYPHS[glyph]}" transform="translate(18 26)"`);
        expect(svg).toContain('<rect x="10" y="20" width="80" height="50"');
        expect(svg).toContain(`data-sign="${levelShape(level)}"`);
        expect(svg).toContain(colors.levels[level]);
        expect(svg).toContain(`<title>${line}</title>`);
        expect(line).toMatch(/^Port: On\. \w/);
      }
  });

  it("gives each glyph and each level its own picture", () => {
    expect(new Set(Object.values(PART_GLYPHS)).size).toBe(glyphs.length);
    expect(new Set(LEVELS.map((level) => drawPartChip({ ...PART, level }, "ring", { ...colors, levels: { unknown: "red", ok: "red", near: "red", over: "red" } }).svg.replace(/data-level="\w+"|<title>.*<\/title>/g, ""))).size).toBe(LEVELS.length);
  });

  it("keeps each line of a glyph in its square", () => {
    const outside = (path: string): boolean => pointsOf(path).some((point) => point.some((value) => value < 0 || value > 20));
    expect(glyphs.filter((glyph) => outside(PART_GLYPHS[glyph]))).toEqual([]);
    // the check finds a line and an arc that leave the square
    expect(outside("M2 4h40v12H2z")).toBe(true);
    expect(outside("M10 2a30 30 0 1 0 0.01 0z")).toBe(true);
  });

  it("tells the state in the line of the box and in words", () => {
    const chips = PART_STATES.map((state) => drawPartChip({ ...PART, state }, "switch", colors));
    expect(new Set(chips.map(({ svg }) => /<rect[^>]*>/.exec(svg)?.[0])).size).toBe(PART_STATES.length);
    expect(new Set(chips.map(({ line }) => line)).size).toBe(PART_STATES.length);
    expect(drawPartChip({ ...PART, state: "off" }, "switch", colors, { words: { states: { on: "An", waits: "Wartet", off: "Aus" } } }).line).toContain(": Aus. ");
  });

  it("has a smallest box, and its own font", () => {
    const { svg } = drawPartChip(PART, "switch", colors, { width: 1, height: 1 });
    expect(svg).toContain('width="48" height="44"');
    expect(svg).toContain('font-size="13"');
  });

  it("makes a long name shorter until it fits, and keeps the full name in the title", () => {
    fc.assert(
      fc.property(fc.string({ unit: fc.constantFrom("a", "W", " ", "界"), minLength: 1, maxLength: 40 }), fc.integer({ min: 48, max: 200 }), (label, width) => {
        const { svg, line } = drawPartChip({ ...PART, label }, "chip", colors, { width });
        const shown = [...nameInSvg(svg)].reduce((sum, letter) => sum + ((letter.codePointAt(0) ?? 0) < 0x1100 ? 7.5 : 13), 0);
        expect(shown).toBeLessThanOrEqual(width - 16);
        expect(line.startsWith(`${label}: `)).toBe(true);
      }),
      { seed },
    );
  });

  it("escapes the texts, and refuses a color that is not safe", () => {
    const { svg } = drawPartChip({ record: '"><b>', label: "<i>&", level: "ok", state: "on" }, "bus", colors);
    expect(svg).not.toMatch(/<b>|<i>/);
    expect(svg).toContain("&lt;i&gt;&amp;");
    expect(() => drawPartChip(PART, "bus", { ...colors, accent: '"><b>' })).toThrow(RangeError);
    expect(() => drawPartChip(PART, "bus", { ...colors, levels: { ...colors.levels, [PART.level]: "a;b" } })).toThrow(RangeError);
  });
});

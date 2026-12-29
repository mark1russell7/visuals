import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LEVELS, levelShape } from "../marks/levels.ts";
import { PART_GLYPHS, drawPartChip, type PartChipColors, type PartGlyph } from "./part-chip.ts";
import { PART } from "./sample.ts";

const seed = seedOf("part-chip");
const colors: PartChipColors = { levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" }, accent: "#16181d" };
const glyphs = Object.keys(PART_GLYPHS) as PartGlyph[];
const textOf = (svg: string): string => /<text[^>]*>([^<]*)</.exec(svg)?.[1] ?? "";

describe("the small form of a part", () => {
  it("has the glyph, the box at its place, and the sign and the word of the level", () => {
    for (const glyph of glyphs)
      for (const level of LEVELS) {
        const { svg, line } = drawPartChip({ ...PART, level, label: "Port" }, glyph, colors, { x: 10, y: 20, width: 80, height: 50 });
        expect(svg).toContain(`data-glyph="${glyph}" d="${PART_GLYPHS[glyph]}" transform="translate(18 26)"`);
        expect(svg).toContain('<rect x="10" y="20" width="80" height="50"');
        expect(svg).toContain(`data-sign="${levelShape(level)}"`);
        expect(svg).toContain(colors.levels[level]);
        expect(svg).toContain(`<title>${line}</title>`);
        expect(line).toMatch(/^Port: \w/);
      }
  });

  it("gives each glyph and each level its own picture", () => {
    expect(new Set(Object.values(PART_GLYPHS)).size).toBe(glyphs.length);
    expect(new Set(LEVELS.map((level) => drawPartChip({ ...PART, level }, "ring", { ...colors, levels: { unknown: "red", ok: "red", near: "red", over: "red" } }).svg.replace(/data-level="\w+"|<title>.*<\/title>/g, ""))).size).toBe(LEVELS.length);
  });

  it("keeps each line of a glyph in its square", () => {
    // each glyph starts its lines at an absolute point, thus the points of its moves are in the square
    for (const glyph of glyphs)
      for (const [, x, y] of PART_GLYPHS[glyph].matchAll(/M([\d.]+) ([\d.]+)/g)) {
        expect(Math.max(Number(x), Number(y)), glyph).toBeLessThanOrEqual(18);
        expect(Math.min(Number(x), Number(y)), glyph).toBeGreaterThanOrEqual(1);
      }
  });

  it("makes a long name shorter until it fits, and keeps the full name in the title", () => {
    fc.assert(
      fc.property(fc.string({ unit: fc.constantFrom("a", "W", " ", "界"), minLength: 1, maxLength: 40 }), fc.integer({ min: 40, max: 200 }), (label, width) => {
        const { svg, line } = drawPartChip({ ...PART, label }, "chip", colors, { width });
        const shown = [...textOf(svg)].reduce((sum, letter) => sum + ((letter.codePointAt(0) ?? 0) < 0x1100 ? 7.5 : 13), 0);
        expect(shown).toBeLessThanOrEqual(width - 16);
        expect(line.startsWith(`${label}: `)).toBe(true);
      }),
      { seed },
    );
  });

  it("escapes the texts, and refuses a color that is not safe", () => {
    const { svg } = drawPartChip({ record: '"><b>', label: "<i>&", level: "ok" }, "bus", colors);
    expect(svg).not.toMatch(/<b>|<i>/);
    expect(svg).toContain("&lt;i&gt;&amp;");
    expect(() => drawPartChip(PART, "bus", { ...colors, accent: '"><b>' })).toThrow(RangeError);
    expect(() => drawPartChip(PART, "bus", { ...colors, levels: { ...colors.levels, [PART.level]: "a;b" } })).toThrow(RangeError);
  });
});

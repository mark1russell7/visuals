import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LEVELS, levelShape } from "../marks/levels.ts";
import type { CapacityMark } from "./mark.ts";
import { beltPlaces } from "./model.ts";
import { drawCapacity, hatchPath, type CapacityColors } from "./picture.ts";
import { BEAM, BELT, BLOCK, DIAL, SAMPLE_CAPACITY, SLOTS } from "./sample.ts";
import { capacityText } from "./words.ts";

const colors: CapacityColors = {
  levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" },
  held: "#7a5aa8",
  free: "#6b7280",
  track: "#c3c7cd",
  accent: "#16181d",
};

/** One color for each part of a picture. A person who does not see a color gets such a picture. */
const GRAY: CapacityColors = { levels: { unknown: "#777777", ok: "#777777", near: "#777777", over: "#777777" }, held: "#777777", free: "#777777", track: "#777777", accent: "#777777" };

/** This function gives the values of an attribute of each element of a picture that has a state or a part. */
function values(svg: string, filter: string, attribute: string): number[] {
  return [...svg.matchAll(/<[a-z]+ [^>]*>/gu)].map(([element]) => element).filter((element) => element.includes(filter)).map((element) => Number(new RegExp(` ${attribute}="([^"]*)"`, "u").exec(element)?.[1]));
}

const count = (svg: string, part: string): number => svg.split(part).length - 1;

describe("capacityText", () => {
  it.each([
    [BLOCK, 0, "Memory: 12 GB used, 4 GB held, 16 GB free of 32 GB. OK."],
    [{ ...BLOCK, used: 30.126, held: 4, unit: "" }, 0, "Memory: 30.13 used, 4 held, 0 free of 32, 2.13 too much. OK."],
    [SLOTS, 0, "Places for jobs: 5 used, 2 held, 3 free of 10. Near the limit."],
    [DIAL, 0, "Processor load: 92%, limit 80%. Over the limit."],
    [{ ...DIAL, limit: undefined }, 0, "Processor load: 92%. Over the limit."],
    [BELT, 0, "Queue: 3 on the belt, 1 to enter, 1 gone. OK."],
    [BELT, 100, "Queue: 0 on the belt, 0 to enter, 5 gone. OK."],
    [BEAM, 0, "Traffic: 2 each second. Unknown."],
    [{ ...BEAM, rate: 0 }, 0, "Traffic: No flow. Unknown."],
  ] as const)("tells the state of a mark in words: %#", (mark, time, line) => {
    expect(capacityText(mark, { time }).line).toBe(line);
  });

  it("uses the words of the page", () => {
    expect(capacityText(BEAM, { words: { beam: (rate) => `${String(rate)} pro Sekunde` } }).state).toBe("2 pro Sekunde");
  });
});

describe("drawCapacity", () => {
  it.each(SAMPLE_CAPACITY.map((mark) => [mark.type, mark] as const))("shows the label, the level and the state of a %s as text", (_, mark) => {
    const { svg, text, viewBox } = drawCapacity(mark, colors);
    expect(svg).toContain(`data-record="${mark.record}"`);
    expect(svg).toContain(`role="img"`);
    expect(svg).toContain(`<title>${text.line}</title>`);
    expect(svg).toContain(`>${mark.label}</text>`);
    expect(svg).toContain(`>${text.level}</text>`);
    const shown = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/gu)].map(([, each]) => each).slice(2).join(" ");
    expect(shown).toBe(text.state);
    expect(viewBox[2]).toBe(280);
    expect(svg).toContain(`viewBox="${viewBox.join(" ")}"`);
    expect(svg).not.toContain("NaN");
    expect(svg).not.toContain("<style");
  });

  it("shows each level with its own sign, so a picture with one color still tells the level", () => {
    const signs = LEVELS.map((level) => {
      const { svg } = drawCapacity({ ...BLOCK, level }, GRAY);
      expect(svg).toContain(`data-sign="${levelShape(level)}"`);
      return svg;
    });
    expect(new Set(signs).size).toBe(LEVELS.length);
  });

  it("shows the three states with three patterns, so a picture with one color still tells the state", () => {
    const { svg } = drawCapacity(BLOCK, GRAY);
    const used = /<rect data-state="used"[^>]*>/u.exec(svg)?.[0] ?? "";
    const held = /<rect data-state="held"[^>]*><path[^>]*>/u.exec(svg)?.[0] ?? "";
    const free = /<rect data-state="free"[^>]*>(<path)?/u.exec(svg)?.[0] ?? "";
    expect(used).toContain('fill="#777777"');
    expect(held).toContain('fill="none"');
    expect(held).toContain("<path");
    expect(free).toContain('fill="none"');
    expect(free).not.toContain("<path");
  });

  it("puts a gap of 2 pixels between two parts of a block, and the parts fill the width", () => {
    const { svg } = drawCapacity(BLOCK, colors);
    const xs = values(svg, "data-state", "x");
    const widths = values(svg, "data-state", "width");
    // The line of a held and of a free part is in its box: half a pixel at each side.
    expect((xs[1] ?? 0) - 0.5 - ((xs[0] ?? 0) + (widths[0] ?? 0))).toBeCloseTo(2, 1);
    expect((xs[2] ?? 0) - 0.5 - ((xs[1] ?? 0) + (widths[1] ?? 0) + 0.5)).toBeCloseTo(2, 1);
    expect((xs[2] ?? 0) + (widths[2] ?? 0) + 0.5).toBeCloseTo(280, 1);
  });

  it("draws each cell of a grid, with the row 0 at the bottom", () => {
    const { svg } = drawCapacity(SLOTS, colors);
    expect([count(svg, 'data-state="used"'), count(svg, 'data-state="held"'), count(svg, 'data-state="free"')]).toEqual([5, 2, 3]);
    const ys = values(svg, "data-state", "y");
    expect(ys[0]).toBeGreaterThan(ys[9] ?? Infinity);
  });

  it("draws the limit of a dial only when there is one, and no fill for the value 0", () => {
    expect(drawCapacity(DIAL, colors).svg).toContain('data-part="limit"');
    const empty = drawCapacity({ ...DIAL, value: 0, limit: undefined }, colors).svg;
    expect(empty).not.toContain('data-part="limit"');
    expect(empty).not.toContain('data-part="fill"');
  });

  it("puts the items of a belt at their places for the time, in the order of the model", () => {
    fc.assert(
      fc.property(uniformDouble({ min: -10, max: 12 }), (time) => {
        const xs = values(drawCapacity(BELT, colors, { time }).svg, 'data-part="item"', "x");
        const places = beltPlaces(BELT, time);
        expect(xs).toHaveLength(places.length);
        xs.forEach((x, index) => expect(x).toBeCloseTo(((places[index]?.distance ?? NaN) / 8) * (280 - 24), 1));
      }),
      { seed: seedOf("capacity/picture-belt"), numRuns: 50 },
    );
  });

  it("draws a beam with the width of its part of the widest beam", () => {
    const width = (widest?: number): number | undefined => values(drawCapacity(BEAM, colors, { widest }).svg, 'data-part="beam"', "stroke-width")[0];
    expect(width()).toBe(10);
    expect(width(0.16)).toBe(5);
    expect(width(100)).toBe(1);
  });

  it("breaks a long state after a comma and makes a long label shorter, so a narrow picture has its text in its width", () => {
    const mark: CapacityMark = { ...BLOCK, label: "The memory of the computer in the corner of the room" };
    const { svg } = drawCapacity(mark, colors, { width: 160 });
    const lines = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/gu)].map(([, each]) => each ?? "");
    expect(lines[0]).toMatch(/…$/u);
    expect(lines.slice(2)).toEqual(["12 GB used,", "4 GB held,", "16 GB free of 32 GB"]);
    expect(svg).toContain(`<title>${mark.label}: `);
    expect(drawCapacity(mark, colors, { width: 10 }).viewBox[2]).toBe(120);
  });

  it("escapes each text of a mark, and refuses a color that is not safe", () => {
    const { svg } = drawCapacity({ ...BLOCK, record: 'a"><script>', label: "<b>&", unit: "<i>" }, colors);
    const tags = (text: string): Set<string> => new Set([...text.matchAll(/<\/?([^\s/>]+)/gu)].map(([, name]) => name ?? ""));
    expect(tags(svg)).toEqual(tags(drawCapacity(BLOCK, colors).svg));
    expect(svg).toContain("&lt;b&gt;&amp;");
    expect(() => drawCapacity(BLOCK, { ...colors, held: '"/><script>' })).toThrow(RangeError);
    expect(() => drawCapacity(BLOCK, { ...colors, held: "url(//example.com/a)" })).toThrow(RangeError);
  });
});

describe("hatchPath", () => {
  it("has no line for a box with no size", () => {
    expect(hatchPath(0, 0, 0, 0)).toBe("");
  });

  it("has each end of each line in the box", () => {
    const size = uniformDouble({ min: 0.5, max: 300 });
    fc.assert(
      fc.property(size, size, (w, h) => {
        const ends = [...hatchPath(10, 20, w, h).matchAll(/[ML]([\d.]+) ([\d.]+)/gu)];
        for (const [, x, y] of ends) {
          expect(Number(x)).toBeGreaterThanOrEqual(10 - 0.01);
          expect(Number(x)).toBeLessThanOrEqual(10 + w + 0.01);
          expect(Number(y)).toBeGreaterThanOrEqual(20 - 0.01);
          expect(Number(y)).toBeLessThanOrEqual(20 + h + 0.01);
        }
      }),
      { seed: seedOf("capacity/hatch") },
    );
  });
});

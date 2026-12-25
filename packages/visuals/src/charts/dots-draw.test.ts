import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dotMark, dotsLegend, dotsParts, dotsStill } from "./dots-draw.ts";
import { DOTS_SIZES, dotHref, dotsItems, dotsOmissions, dotsPicture, dotsText, type Dots } from "./dots-model.ts";

const RUNS: Dots = {
  rows: [{ name: "Short <1 s>", note: "2 of 3", median: 2, band: { low: 1, high: 3 } }, { name: "Long", mark: 9 }],
  dots: [{ row: 0, value: 2, label: "Run 1", href: "/runs/1" }, { row: 0, value: 5, label: "Run 2", out: true, href: "https://runs.example/2" }, { row: 0, value: 6, open: true, out: true }, { row: 1, value: 8, open: true }],
};
const count = (text: string, part: string): number => text.split(part).length - 1;

describe("the data of a run out of its band and of a link", () => {
  it("has the name of its kind, and the text of the chart has the count", () => {
    expect(dotsItems(RUNS).map((item) => item.kind)).toEqual(["Run", "Out of the band", "Open run, Out of the band", "Open run"]);
    expect(dotsText(RUNS)).toContain("Open run: 1. Out of the band: 2.");
    expect(dotsText({ dots: [{ value: 1 }] })).not.toContain("Out of the band");
  });

  it("has a link only for an address that a page can open safely", () => {
    expect(RUNS.dots.map(dotHref)).toEqual(["/runs/1", "https://runs.example/2", undefined, undefined]);
    const omissions = dotsOmissions({ dots: [{ value: 1, href: "javascript:secret" }, { value: 2, href: "#two" }] });
    expect(omissions).toEqual([{ part: "dots[0].href", message: "dots[0].href is not an address that a page can open safely" }]);
    expect(dotsOmissions({ dots: [{ value: Number.NaN, href: "javascript:x" }] })).toEqual([]);
  });
});

describe("dotMark", () => {
  it("is a disc, a ring, or a larger disc with a cross through its center", () => {
    expect(dotMark({}, 10, 20)).toEqual({ tag: "circle", attrs: { class: "visuals-dots-dot", cx: "10", cy: "20", r: String(DOTS_SIZES.dot) }, kids: [] });
    expect(dotMark({ open: true }, 1, 2).attrs["data-open"]).toBe("");
    const out = dotMark({ out: true }, 10, 20);
    expect([out.tag, out.attrs]).toEqual(["g", { class: "visuals-dots-dot", "data-out": "" }]);
    expect(out.kids).toEqual([{ tag: "circle", attrs: { cx: "10", cy: "20", r: "6" }, kids: [] }, { tag: "path", attrs: { d: "M7.5 17.5l5 5M12.5 17.5l-5 5" }, kids: [] }]);
  });
});

describe("dotsLegend and dotsParts", () => {
  it("have one entry for each kind of the data, and one mark for each dot", () => {
    expect(dotsLegend(RUNS).map((entry) => entry.name)).toEqual(["Run", "Open run", "Out of the band", "Median", "Band", "Mark"]);
    expect(dotsLegend({ dots: [{ value: 1, out: true }] }).map((entry) => entry.name)).toEqual(["Out of the band"]);
    const parts = dotsParts(RUNS, dotsPicture(RUNS, 400));
    expect(parts.marks.map((mark) => mark.tag)).toEqual(["circle", "g", "g", "circle"]);
    expect([parts.heads.length, parts.labels.length]).toEqual([2, dotsPicture(RUNS, 400).ticks.length]);
  });
});

describe("dotsStill", () => {
  it("gives the legend, the picture with a link and a text for each dot, and the text of the chart", () => {
    const html = dotsStill(RUNS, { label: 'The "runs"', width: 500, format: (value) => `${String(value)} s` });
    expect(html.startsWith('<div class="visuals-chart visuals-dots" role="group" aria-label="The &quot;runs&quot;" data-state="ready" data-still="">')).toBe(true);
    expect(html).toContain('<a class="visuals-dots-link" href="/runs/1"><title>Short &lt;1 s&gt;. 2 s. Run 1. Run.</title><circle class="visuals-dots-dot"');
    expect(html).toContain('href="https://runs.example/2" target="_blank" rel="noopener noreferrer"><title>');
    // A dot with no link is a picture with its text.
    expect(count(html, 'role="img"><title>')).toBe(2);
    const { height } = dotsPicture(RUNS, 500);
    expect(html).toContain(`width="500" height="${String(height)}" viewBox="0 0 500 ${String(height)}"`);
    expect(count(html, "<li ")).toBe(6);
    expect(html).toContain('<p class="visuals-dots-summary">Short &lt;1 s&gt;. 2 of 3.');
    // A page with a content security policy permits no inline style.
    expect(html).not.toContain("style=");
  });

  it("gives the message of data with a fault and of data with no dot, and no picture", () => {
    const fault = dotsStill({ dots: [{ value: Number.NaN }] }, { label: "Runs" });
    expect([fault.includes('data-state="fault"'), fault.includes("dots[0].value is not a finite number: NaN."), fault.includes("<svg")]).toEqual([true, true, false]);
    const empty = dotsStill({ dots: [] }, { label: "Runs", words: { empty: "No run" } });
    expect([empty.includes('data-state="empty"'), empty.includes(">No run</p>"), empty.includes("<svg")]).toEqual([true, true, false]);
  });

  it("keeps each text of the data as a text, and closes each element", () => {
    const text = fc.string({ maxLength: 12, unit: fc.constantFrom("<", ">", "&", '"', "'", "a", "/", " ") });
    fc.assert(
      fc.property(text, text, fc.array(fc.record({ value: fc.integer({ min: -99, max: 99 }), label: text, href: text, open: fc.boolean(), out: fc.boolean() }), { minLength: 1, maxLength: 6 }), (name, label, dots) => {
        const html = dotsStill({ rows: [{ name }], dots }, { label });
        const open: string[] = [];
        const [before, ...pieces] = html.split("<");
        expect(before).toBe("");
        for (const piece of pieces) {
          // Each sign "<" starts a good tag, and the text after the tag has no sign ">".
          const [tag, ...texts] = piece.split(">");
          expect(texts).toHaveLength(1);
          const [, end, name] = /^(\/?)([a-z]+)(?: [a-zA-Z-]+="[^"]*")*$/u.exec(tag!) ?? [];
          expect(name).toBeDefined();
          if (end === "") open.push(name!);
          else expect(open.pop()).toBe(name);
        }
        expect(open).toEqual([]);
      }),
      { seed: seedOf("charts/dots-still"), numRuns: 100 },
    );
  });
});

import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { FIT_SIGNS, FIT_TONES, createFitChip, fitChipOf, type FitTone } from "./fit-chip.ts";

const quiet = { warn: () => undefined };

describe("the fit chip", () => {
  it("shows the word in the color of the text and a sign of the shape of its tone", () => {
    const host = fakeHost();
    const view = createFitChip(host as unknown as HTMLElement, { chip: { word: "fits at idle", tone: "warning" } });
    const root = view.element as unknown as FakeElement;
    expect(host.children).toEqual([root]);
    expect(root.getAttribute("data-tone")).toBe("warning");
    expect(root.all("visuals-chip-word")[0]?.textContent).toBe("fits at idle");
    const [sign] = root.all("visuals-chip-sign");
    expect(sign?.getAttribute("aria-hidden")).toBe("true");
    expect(root.all("visuals-chip-shape")[0]?.getAttribute("d")).toBe(FIT_SIGNS.warning);
    view.setChip({ word: "does not fit", tone: "critical" });
    expect(root.getAttribute("data-tone")).toBe("critical");
    expect(root.textContent).toBe("does not fit");
    expect(root.all("visuals-chip-shape")[0]?.getAttribute("d")).toBe(FIT_SIGNS.critical);
  });

  it("has a sign of a different shape for each tone, so a tone is never only a color", () => {
    expect(new Set(FIT_TONES.map((tone) => FIT_SIGNS[tone])).size).toBe(FIT_TONES.length);
  });

  it("never shows only a color: a chip with no word gets the word of its tone, and an unknown tone gets the tone unknown", () => {
    expect(fitChipOf({ word: "  ", tone: "good" })).toEqual({ chip: { word: "good", tone: "good" }, faults: [{ part: "word", message: "the chip has no word, so it has the word of its tone good" }] });
    const odd = fitChipOf({ word: "fits", tone: "green" as FitTone });
    expect(odd.chip).toEqual({ word: "fits", tone: "unknown" });
    expect(odd.faults.map((fault) => fault.part)).toEqual(["tone"]);
    const view = createFitChip(fakeHost() as unknown as HTMLElement, { chip: { word: "", tone: "serious" }, logger: quiet });
    expect((view.element as unknown as FakeElement).textContent).toBe("serious");
  });

  it("leaves the page when the page disposes of it", () => {
    const host = fakeHost();
    createFitChip(host as unknown as HTMLElement, { chip: { word: "fits", tone: "good" } }).dispose();
    expect(host.children).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { treeMarkup } from "../dom.ts";
import { waveParts, waveTree } from "./waves-draw.ts";
import { wavePicture, type WaveSignal } from "./waves-model.ts";

const load: WaveSignal = { name: "Load <1>", unit: "%", points: [20, 95].map((value, index) => ({ time: index, value })), limit: { near: 70, over: 90 }, zero: true, top: 100 };
const box = { width: 84, height: 16 };

describe("waveTree", () => {
  it("gives a server the wave as text, with its level and its values for a screen reader", () => {
    const text = treeMarkup(waveTree(load, box));
    expect(text).toContain('<svg class="visuals-chart visuals-wave" data-level="over" width="84" height="16" viewBox="0 0 84 16" role="img"');
    expect(text).toContain('aria-label="Load &lt;1&gt;: 95%. Over the limit. Limit: 70% to 90%. Range: 20% to 95%."');
    expect(text).not.toContain("style=");
  });

  it("is hidden from a screen reader when the page tells the values", () => {
    const { attrs } = waveTree(load, { ...box, named: false });
    expect([attrs["aria-hidden"], attrs["role"], attrs["aria-label"]]).toEqual(["true", undefined, undefined]);
  });

  it("uses the span, the format and the words of the page", () => {
    const { attrs, kids } = waveTree(load, { ...box, span: { from: 0, to: 2 }, format: (value) => `${String(value)} units` });
    expect(attrs["aria-label"]).toContain("95 units");
    expect(kids.at(-1)).toMatchObject({ attrs: { cx: "42" } });
  });
});

describe("waveParts", () => {
  it("has the bands behind the wave and the dot of the last value in front", () => {
    const classes = (signal: WaveSignal): string[] => waveParts(wavePicture(signal, box), box).map((part) => `${part.attrs["class"]!} ${part.attrs["data-limit"] ?? ""}`.trim());
    expect(classes(load)).toEqual(["visuals-wave-band near", "visuals-wave-band over", "visuals-wave-area", "visuals-wave-edge", "visuals-wave-dot"]);
    expect(classes({ name: "Off", points: [] })).toEqual(["visuals-wave-area", "visuals-wave-edge"]);
  });
});

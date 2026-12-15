import { checkLine, lineModel, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { describe, expect, it } from "vitest";
import { LINE_SAMPLES } from "./line-sample.ts";

describe("the samples of the line chart", () => {
  it("have no fault", () => {
    for (const { data, difference } of LINE_SAMPLES) expect(checkLine(data, { difference })).toEqual([]);
  });

  it("have one name each, and a title", () => {
    expect(new Set(LINE_SAMPLES.map((sample) => sample.id)).size).toBe(LINE_SAMPLES.length);
    for (const sample of LINE_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with a plan and the real days, and the difference is zero on three days", () => {
    const sample = LINE_SAMPLES[0]!;
    const set = lineSet(sample.data, sample);
    expect(set.series.map((series) => series.name)).toEqual(["Plan", "Real"]);
    expect(set.difference?.points.filter((point) => point.value === 0)).toHaveLength(3);
    expect(lineTable(set).rows[5]).toEqual(["Dec 6, 2026", "40", "44", "+4"]);
  });

  it("have a forecast that starts at the last measured hour, with a band that gets wider", () => {
    const sample = LINE_SAMPLES[1]!;
    const { lines, difference } = lineModel(sample.data, { size: { width: 600, height: 300 } });
    expect(difference).toBeUndefined();
    expect(lines[1]!.places[0]).toEqual(lines[0]!.places.at(-1));
    const widths = lines[1]!.edges.map((edge) => edge.bottom - edge.top);
    widths.slice(1).forEach((width, at) => expect(width).toBeGreaterThan(widths[at]!));
  });
});

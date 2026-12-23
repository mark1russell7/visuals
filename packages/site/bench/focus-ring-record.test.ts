import { describe, expect, it } from "vitest";
import { type Browser, BROWSERS, CHARTS, type RingRead, ringFaults, ringTable, type Shown, WIDTHS } from "./focus-ring-record.ts";

const quiet: Shown = { focus: true, visible: true, ring: false };
const ringed: Shown = { focus: true, visible: true, ring: true };

/** This function gives the good reads of the browsers. */
const reads = (browsers: readonly Browser[] = BROWSERS): RingRead[] =>
  browsers.flatMap((browser) =>
    WIDTHS.flatMap((width) => (["mouse", "touch"] as const).flatMap((pointer) => CHARTS.map((chart) => ({ browser, version: "1.2", width, pointer, chart: chart.id, press: quiet, key: ringed, tab: ringed })))),
  );
/** This function gives the good reads with one change in the first read. */
const changed = (change: Partial<RingRead>): RingRead[] => reads().map((read, at) => (at === 0 ? { ...read, ...change } : read));

describe("the record of the focus ring", () => {
  it("has no fault when a press shows no ring, and a key and Tab show it", () => {
    expect(ringFaults(reads(), BROWSERS)).toEqual([]);
  });

  it.each([
    [{ press: ringed }, "chrome at 1280, mouse, fan: the press shows the ring"],
    [{ press: { ...quiet, focus: false } }, "chrome at 1280, mouse, fan: the slider does not have the focus after the press"],
    [{ key: quiet }, "chrome at 1280, mouse, fan: the first key shows no ring"],
    [{ tab: quiet }, "chrome at 1280, mouse, fan: the key Tab shows no ring"],
    [{ tab: { ...ringed, focus: false } }, "chrome at 1280, mouse, fan: the key Tab shows no ring"],
  ] as const)("names the fault of one read %#", (change, fault) => {
    expect(ringFaults(changed(change), BROWSERS)).toEqual([fault]);
  });

  it("names a chart, a width or a browser with no read", () => {
    expect(ringFaults(reads().slice(1), BROWSERS)).toEqual(["chrome at 1280, mouse, fan: 0 reads, not 1"]);
    expect(ringFaults(reads(["chrome", "msedge"]), BROWSERS)).toHaveLength(WIDTHS.length * 2 * CHARTS.length);
    expect(ringFaults(reads(["msedge"]), ["msedge"])).toEqual([]);
  });

  it("gives one row for each browser and each kind of press, with the version and the counts", () => {
    const table = ringTable(changed({ press: ringed }));
    const all = `${String(WIDTHS.length * CHARTS.length)} of ${String(WIDTHS.length * CHARTS.length)}`;
    expect(table).toHaveLength(2 + BROWSERS.length * 2);
    expect(table[2]).toBe(`| chrome 1.2 | mouse | ${all} | 1 of ${String(WIDTHS.length * CHARTS.length)} | ${all} | ${all} |`);
    expect(ringTable(reads(["firefox"]))).toHaveLength(4);
  });
});

import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { barsTable, type BarsData } from "./bars-model.ts";
import { mountBars } from "./bars-mount.ts";
import { lineNames, lineSet, lineTable, type LineData } from "./line-model.ts";
import { mountLine } from "./line-mount.ts";

const TITLES = { x: "Time (UTC)", y: "Latency (ms)" };
const ONE: LineData = { points: [{ time: 0, value: 12, lo: 10, hi: 15 }, { time: 60_000, value: 18 }] };
const TWO: LineData = { points: [{ series: "p50", time: 0, value: 12 }, { series: "p99", time: 0, value: 80 }] };
const JOBS: BarsData = { items: [{ name: "Build", value: 12, series: "Linux" }, { name: "Build", value: 8, series: "Windows" }] };

/** This function gives the texts of the parts of a chart that a person sees, from the top to the bottom. A title with no text is hidden. */
const partsOf = (chart: FakeElement): readonly string[] =>
  chart.children.flatMap((child) => {
    if (typeof child === "string" || child.hidden) return [];
    return child.className === "visuals-chart-title" ? [`${child.getAttribute("data-axis") ?? ""}: ${child.textContent}`] : child.className.endsWith("-plot") ? ["plot"] : [];
  });

describe("the titles of the axes of a line chart", () => {
  const drawn = (props: Parameters<typeof mountLine>[1]["props"], rows: LineData = ONE) => {
    const host = fakeHost();
    const mount = mountLine(host as unknown as HTMLElement, { props, rows });
    return { mount, parts: () => partsOf(host.all("visuals-line")[0]!) };
  };

  it("are above and below the plot", () => {
    expect(drawn({ titles: TITLES }).parts()).toEqual(["y: Latency (ms)", "plot", "x: Time (UTC)"]);
    expect(drawn({ titles: { y: "Latency (ms)" } }).parts()).toEqual(["y: Latency (ms)", "plot"]);
  });

  it("are absent with no option, with an empty text and with no data", () => {
    expect(drawn({}).parts()).toEqual(["plot"]);
    expect(drawn({ titles: { x: " " } }).parts()).toEqual(["plot"]);
    expect(drawn({ titles: TITLES }, { points: [] }).parts()).toEqual(["plot"]);
    const { mount, parts } = drawn({ titles: TITLES });
    mount.update(ONE, {});
    expect(parts()).toEqual(["plot"]);
  });

  it("are the heads of the table", () => {
    expect(lineTable(lineSet(ONE, { titles: TITLES })).head).toEqual(["Time (UTC)", "Latency (ms)", "Latency (ms) range"]);
    expect(lineTable(lineSet(TWO, { titles: TITLES, difference: ["p99", "p50"], references: [{ name: "Limit", value: 90 }] })).head).toEqual([
      "Time (UTC)",
      "Latency (ms): p50",
      "Latency (ms): p99",
      "Latency (ms): p99 minus p50",
      "Latency (ms): Limit",
    ]);
    expect(lineTable(lineSet(TWO, { titles: { x: "", y: " " } })).head).toEqual(["Time", "p50", "p99"]);
    // The legend and the readout keep the short name of a series.
    expect(lineNames(lineSet(TWO, { titles: TITLES })).series).toEqual(["p50", "p99"]);
  });
});

describe("the titles of the axes of a bar chart", () => {
  const TITLED = { x: "Step", y: "Jobs (count)" };
  const drawn = (direction: "up" | "flat", titles: typeof TITLED | undefined) => {
    const host = fakeHost(640);
    mountBars(host as unknown as HTMLElement, { props: { direction, titles }, rows: JOBS });
    return partsOf(host.all("visuals-bars")[0]!);
  };

  it("change their places with the direction of the bars", () => {
    expect(drawn("up", TITLED)).toEqual(["y: Jobs (count)", "plot", "x: Step"]);
    expect(drawn("flat", TITLED)).toEqual(["x: Step", "plot", "y: Jobs (count)"]);
    expect(drawn("up", undefined)).toEqual(["plot"]);
  });

  it("are the heads of the table", () => {
    expect(barsTable(JOBS, {}, undefined, { titles: TITLED }).head).toEqual(["Step", "Jobs (count): Linux", "Jobs (count): Windows"]);
    expect(barsTable({ items: [{ name: "Build", value: 1 }] }, {}, undefined, { titles: TITLED }).head).toEqual(["Step", "Jobs (count)"]);
    expect(barsTable(JOBS).head).toEqual(["Name", "Linux", "Windows"]);
  });
});

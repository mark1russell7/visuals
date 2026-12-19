import { checkCatalog, checkRecord, checkRecordTests, rank, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { checkShape, shapeById } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { checkHeat, type HeatData } from "./heat-model.ts";
import { mountHeat, type HeatEvent } from "./heat-mount.ts";
import { HEAT_RECORD } from "./heat-record.ts";
import { createHeat, type HeatPick } from "./heat-view.ts";
import * as entry from "./heat.ts";
import * as catalog from "./catalog.ts";
import * as charts from "../charts.ts";

const JOBS: HeatData = {
  cells: [
    { row: "Build", column: "Linux", value: 42 },
    { row: "Build", column: "Windows", value: 21 },
    { row: "Test", column: "Linux", value: 64 },
    { row: "Test", column: "Windows", value: 33 },
    { row: "Docs", column: "Linux", value: 12 },
  ],
};

/** This function gives a key event that a test sends to a cell. */
const key = (name: string, held: object = {}): Event => Object.assign(new Event("keydown", { cancelable: true }), { key: name, ...held });

/** This function makes a chart in a new page, and gives its parts. */
function made(data: HeatData = JOBS, width = 480) {
  const host = fakeHost(width);
  const picks: (HeatPick | undefined)[] = [];
  const selects: HeatPick[] = [];
  const view = createHeat(host as unknown as HTMLElement, { label: "Jobs of each step", data, onCell: (cell) => picks.push(cell), onSelect: (cell) => selects.push(cell) });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  const cells = (): FakeElement[] => host.all("visuals-heat-cell");
  return { host, view, one, cells, picks, selects };
}

describe("createHeat", () => {
  it("draws one cell for each pair, with the heads of the rows and of the columns", () => {
    const { one, cells, host } = made();
    expect(one("visuals-heat").getAttribute("data-state")).toBe("ready");
    expect(one("visuals-heat-grid").getAttribute("role")).toBe("grid");
    expect(one("visuals-heat-grid").getAttribute("aria-label")).toBe("Jobs of each step");
    expect(host.all("visuals-heat-head").map((head) => head.textContent)).toEqual(["Linux", "Windows"]);
    expect(host.all("visuals-heat-name").map((name) => [name.textContent, name.getAttribute("scope")])).toEqual([
      ["Build", "row"],
      ["Test", "row"],
      ["Docs", "row"],
    ]);
    expect(cells()).toHaveLength(6);
    expect(cells().map((cell) => cell.getAttribute("aria-label"))).toEqual(["Build, Linux: 42", "Build, Windows: 21", "Test, Linux: 64", "Test, Windows: 33", "Docs, Linux: 12", "Docs, Windows: No value"]);
    // The cell of a pair with no value has no color and no number.
    expect(cells()[5]?.getAttribute("data-level")).toBeNull();
    expect(cells()[5]?.textContent).toBe("");
    expect(cells()[2]?.getAttribute("data-level")).toBe("7");
    expect(cells()[2]?.getAttribute("data-strong")).toBe("");
    expect(cells()[2]?.textContent).toBe("64");
  });

  it("has a legend with the range and the color of each step", () => {
    const { one } = made();
    const entries = one("visuals-chart-legend").all("visuals-chart-entry");
    expect(entries.map((item) => item.textContent)).toEqual(["0 to 20", "20 to 40", "40 to 60", "60 to 80"]);
    expect(entries.map((item) => item.all("visuals-heat-swatch")[0]?.getAttribute("data-level"))).toEqual(["1", "3", "5", "7"]);
  });

  it("has a stop of the keyboard on each cell, and the arrow keys move the focus between the cells", () => {
    const { cells, picks, host } = made();
    const stops = (): string[] => cells().map((cell) => cell.getAttribute("tabindex") ?? "");
    expect(stops()).toEqual(["0", "-1", "-1", "-1", "-1", "-1"]);
    cells()[0]!.dispatchEvent(key("ArrowRight"));
    expect(stops()).toEqual(["-1", "0", "-1", "-1", "-1", "-1"]);
    expect((host.ownerDocument as { activeElement: unknown }).activeElement).toBe(cells()[1]);
    expect(picks.at(-1)).toEqual({ row: "Build", column: "Windows" });
    cells()[1]!.dispatchEvent(key("ArrowDown"));
    expect(picks.at(-1)).toEqual({ row: "Test", column: "Windows" });
    cells()[3]!.dispatchEvent(key("End", { ctrlKey: true }));
    expect(picks.at(-1)).toEqual({ row: "Docs", column: "Windows" });
    // An arrow at the side of the grid keeps the focus.
    cells()[5]!.dispatchEvent(key("ArrowRight"));
    expect(stops()[5]).toBe("0");
    cells()[5]!.dispatchEvent(key("Home"));
    expect(picks.at(-1)).toEqual({ row: "Docs", column: "Linux" });
    expect(host.all("visuals-heat-readout")[0]?.textContent).toBe("Docs, Linux: 12");
  });

  it("selects a cell with Enter, Space and a click", () => {
    const { cells, selects } = made();
    const enter = key("Enter");
    cells()[0]!.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    cells()[0]!.dispatchEvent(key(" "));
    cells()[3]!.dispatchEvent(new Event("click"));
    expect(selects).toEqual([
      { row: "Build", column: "Linux" },
      { row: "Build", column: "Linux" },
      { row: "Test", column: "Windows" },
    ]);
  });

  it("keeps the chosen cell after new data with a different sequence", () => {
    const { view, cells } = made();
    view.setCell({ row: "Test", column: "Linux" });
    expect(cells()[2]?.getAttribute("data-on")).toBe("");
    view.setData({ cells: [...JOBS.cells].reverse() });
    expect(view.cell()).toEqual({ row: "Test", column: "Linux" });
    expect(cells().filter((cell) => cell.getAttribute("data-on") === "")).toHaveLength(1);
  });

  it("keeps the focus on its cell after new data with a different sequence", () => {
    const { view, cells, host } = made();
    cells()[0]!.dispatchEvent(key("ArrowRight"));
    view.setData({ cells: [...JOBS.cells].reverse() });
    const focused = (host.ownerDocument as { activeElement: unknown }).activeElement;
    expect(focused).toBe(cells().find((cell) => cell.getAttribute("aria-label") === "Build, Windows: 21"));
    expect(cells().filter((cell) => cell.getAttribute("tabindex") === "0")).toEqual([focused]);
  });

  it("shows the first fault of the data, and no cell", () => {
    const { one, cells, view } = made({ cells: [{ row: "A", column: "B", value: Number.NaN }] });
    expect(one("visuals-heat").getAttribute("data-state")).toBe("fault");
    expect(one("visuals-heat-message").textContent).toBe("The chart has no picture: cells[0].value is not a finite number: NaN.");
    expect(cells()).toHaveLength(0);
    expect(view.model()).toBeUndefined();
    view.setData({ cells: [] });
    expect(one("visuals-heat").getAttribute("data-state")).toBe("empty");
    expect(one("visuals-heat-message").textContent).toBe("No data");
  });

  it("logs a count of steps that it does not use to the logger of the page", async () => {
    const warnings: Readonly<Record<string, string>>[] = [];
    createHeat(fakeHost() as unknown as HTMLElement, { label: "Jobs", data: JOBS, steps: 12, logger: { warn: (_, attributes) => warnings.push(attributes) } });
    await Promise.resolve();
    expect(warnings).toEqual([{ "visuals.chart.kind": "heat", "visuals.chart.label": "Jobs", "visuals.chart.part": "steps", "visuals.chart.reason": "steps is not a whole number from 2 to 6: 12" }]);
  });

  it("removes its element from the page", () => {
    const { view, host } = made();
    view.dispose();
    view.dispose();
    expect(host.all("visuals-heat")).toHaveLength(0);
  });
});

describe("mountHeat", () => {
  it("gives the events pick and select to the host, and takes new rows and props", () => {
    const host = fakeHost();
    const events: HeatEvent[] = [];
    const mount = mountHeat(host as unknown as HTMLElement, { rows: JOBS, props: { label: "Jobs", whole: true }, emit: (...event) => events.push(event) });
    const cells = (): FakeElement[] => host.all("visuals-heat-cell");
    cells()[1]!.dispatchEvent(new Event("click"));
    cells()[1]!.dispatchEvent(key("Escape"));
    expect(events).toEqual([
      ["pick", { row: "Build", column: "Windows" }],
      ["select", { row: "Build", column: "Windows" }],
      ["pick", { row: null, column: null }],
    ]);
    mount.update({ cells: [{ row: "Mon", column: "09:00", value: 3 }] }, { steps: 3 });
    expect(cells()).toHaveLength(1);
    expect(host.all("visuals-heat")[0]?.getAttribute("aria-label")).toBe("Values by row and column");
    mount.update(null);
    expect(host.all("visuals-heat")[0]?.getAttribute("data-state")).toBe("empty");
    mount.destroy();
    expect(host.all("visuals-heat")).toHaveLength(0);
  });
});

// The assignment is a check of the types: the record has each field of a component record.
const RECORD: ComponentRecord = HEAT_RECORD;

describe("HEAT_RECORD", () => {
  it("is a correct component record for the catalog of splay, next to each other record", () => {
    expect(checkRecord(RECORD)).toMatchObject({ tag: "ok" });
    expect(Object.values(catalog)).toContain(HEAT_RECORD);
    expect(checkCatalog(Object.values(catalog))).toMatchObject({ tag: "ok" });
  });

  it("accepts its fit fixtures, and gives a problem at the field of each misfit fixture", () => {
    expect(checkRecordTests(RECORD)).toEqual([]);
  });

  it("names the mount function that the entry of the heat map exports", () => {
    expect(entry).toHaveProperty(RECORD.module.export);
    expect(charts).toHaveProperty(RECORD.module.export);
    expect(RECORD.module.href).toMatch(/\/charts\/heat\.js$/);
  });

  it("has a preview that the chart can draw", () => {
    const checked = checkShape(shapeById("matrix")!, HEAT_RECORD.preview.rows);
    if (checked.tag !== "ok") throw new Error("The shape does not accept the preview.");
    expect(checkHeat(checked.value as unknown as HeatData)).toEqual([]);
  });

  it("comes for a matrix, and does not come for categories", () => {
    const records: readonly ComponentRecord[] = Object.values(catalog);
    expect(rank(records, { rows: HEAT_RECORD.preview.rows, words: ["heat"] }).map((record) => record.id)).toEqual(["chart.heat"]);
    expect(rank([RECORD], { shapes: ["categories"] })).toEqual([]);
  });
});

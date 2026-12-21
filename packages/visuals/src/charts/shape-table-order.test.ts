import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { createSelection } from "./selection.ts";
import { tableOf, type ShapeTablePart } from "./shape-table-model.ts";
import { nextShapeTableSort, shapeTableRows } from "./shape-table-order.ts";
import { createShapeTable, type ShapeTableOptions } from "./shape-table-view.ts";
import type { ChartRenderCause } from "./telemetry.ts";

/** This function gives the only part of a table with any fields. */
const partOf = (rows: readonly Readonly<Record<string, unknown>>[]): ShapeTablePart => tableOf("table", { rows }).parts[0]!;

const JOBS = [
  { job: "job 10", runner: "Linux", minutes: 4 },
  { job: "job 9", runner: "windows", minutes: 12 },
  { job: "Job 2", runner: "Linux", minutes: null },
  { job: "job 1", runner: "Mac", minutes: 4 },
];

describe("shapeTableRows", () => {
  it("keeps the sequence of the data with no sort and no filter, and with a sort by a column that the table does not have", () => {
    expect(shapeTableRows(partOf(JOBS))).toEqual([0, 1, 2, 3]);
    expect(shapeTableRows(partOf(JOBS), { sort: { field: "price" }, filter: "  " })).toEqual([0, 1, 2, 3]);
  });

  it("sorts numbers by their value, with equal values in the sequence of the data and an empty cell at the end", () => {
    expect(shapeTableRows(partOf(JOBS), { sort: { field: "minutes" } })).toEqual([0, 3, 1, 2]);
    expect(shapeTableRows(partOf(JOBS), { sort: { field: "minutes", descending: true } })).toEqual([1, 0, 3, 2]);
  });

  it("sorts texts as a person reads them", () => {
    expect(shapeTableRows(partOf(JOBS), { sort: { field: "job" } })).toEqual([3, 2, 1, 0]);
  });

  it("sorts times by the instant, also when the rows have texts and numbers", () => {
    const { parts } = tableOf("time-series", { points: [{ time: "2026-12-03", value: 1 }, { time: 5, value: 2 }, { time: "2026-12-01T00:00:00Z", value: 3 }] });
    expect(shapeTableRows(parts[0]!, { sort: { field: "time" } })).toEqual([1, 2, 0]);
  });

  it("puts the numbers of a column before its texts", () => {
    expect(shapeTableRows(partOf([{ a: "x" }, { a: 7 }, { a: "b" }, { a: -1 }]), { sort: { field: "a" } })).toEqual([3, 1, 2, 0]);
  });

  it("keeps a row when each word is in one of its cells, in each case", () => {
    expect(shapeTableRows(partOf(JOBS), { filter: "LINUX" })).toEqual([0, 2]);
    expect(shapeTableRows(partOf(JOBS), { filter: "job linux 10" })).toEqual([0]);
    expect(shapeTableRows(partOf(JOBS), { filter: "job plan9" })).toEqual([]);
  });

  it("filters by the text that the page gives to a cell", () => {
    const text = (value: unknown): string => (typeof value === "number" ? `${String(value)} min` : String(value ?? ""));
    expect(shapeTableRows(partOf(JOBS), { filter: "12 min" }, text)).toEqual([1]);
  });

  it("gives each kept row one time, in a sequence that the direction turns, for any data", () => {
    const cell = fc.oneof(fc.integer({ min: -5, max: 5 }), fc.constantFrom("a", "B", "b2", "b10"), fc.boolean(), fc.constant(null));
    fc.assert(
      fc.property(fc.array(fc.record({ a: cell, b: cell }), { minLength: 1, maxLength: 20 }), fc.constantFrom("", "b", "1", "tr"), (rows, filter) => {
        const part = partOf(rows);
        const kept = shapeTableRows(part, { filter });
        const up = shapeTableRows(part, { sort: { field: "a" }, filter });
        const down = shapeTableRows(part, { sort: { field: "a", descending: true }, filter });
        expect([...up].sort((x, y) => x - y)).toEqual(kept);
        expect([...down].sort((x, y) => x - y)).toEqual(kept);
        const at = part.columns.findIndex((column) => column.field === "a");
        const numbers = (order: readonly number[]): number[] => order.map((index) => part.rows[index]?.[at]).filter((value): value is number => typeof value === "number");
        expect(numbers(up)).toEqual([...numbers(kept)].sort((x, y) => x - y));
        expect(numbers(down)).toEqual([...numbers(kept)].sort((x, y) => y - x));
        const empty = (order: readonly number[]): boolean[] => order.map((index) => (part.rows[index]?.[at] ?? null) === null);
        // An empty cell is at the end in the two directions.
        for (const order of [up, down]) expect(empty(order)).toEqual([...empty(order)].sort((x, y) => Number(x) - Number(y)));
      }),
    );
  });
});

describe("nextShapeTableSort", () => {
  it("goes from the smallest value first to the largest value first, and then to the sequence of the data", () => {
    const first = nextShapeTableSort(undefined, "a");
    const second = nextShapeTableSort(first, "a");
    expect([first, second, nextShapeTableSort(second, "a"), nextShapeTableSort(second, "b")]).toEqual([{ field: "a" }, { field: "a", descending: true }, undefined, { field: "b" }]);
  });
});

/** This function makes a table view in a fake page. */
function show(more: Partial<ShapeTableOptions> = {}): { readonly host: FakeElement; readonly view: ReturnType<typeof createShapeTable>; readonly names: () => string[]; readonly sort: (name: string) => void; readonly type: (words: string) => void } {
  const host = fakeHost();
  const view = createShapeTable(host as unknown as HTMLElement, { shape: "table", data: { rows: JOBS }, label: "Jobs", sortable: true, filterable: true, ...more });
  return {
    host,
    view,
    names: () => host.all("visuals-table-row").map((row) => row.all("visuals-table-head")[0]?.textContent ?? ""),
    sort: (name) => void host.all("visuals-table-sort").find((button) => button.textContent.startsWith(name))?.dispatchEvent(new Event("click")),
    type: (words) => {
      const field = host.all("visuals-table-filter")[0]!;
      field.value = words;
      field.dispatchEvent(new Event("input"));
    },
  };
}

describe("the sort and the filter of createShapeTable", () => {
  it("has no button and no field when the page does not ask for them", () => {
    const { host, names } = show({ sortable: undefined, filterable: undefined });
    expect([host.all("visuals-table-sort").length, host.all("visuals-table-tools").length]).toEqual([0, 0]);
    expect(host.all("visuals-table-head").some((head) => head.getAttribute("aria-sort") !== null)).toBe(false);
    expect(names()).toEqual(["job 10", "job 9", "Job 2", "job 1"]);
  });

  it("sorts by the button of a column, and tells the direction in aria-sort", () => {
    const { host, names, sort } = show();
    const states = (): (string | null)[] => host.all("visuals-table-names")[0]!.all("visuals-table-head").map((head) => head.getAttribute("aria-sort"));
    expect(states()).toEqual(["none", "none", "none"]);
    sort("job");
    expect(names()).toEqual(["job 1", "Job 2", "job 9", "job 10"]);
    expect(states()).toEqual(["ascending", "none", "none"]);
    sort("job");
    expect([names()[0], states()[0]]).toEqual(["job 10", "descending"]);
    sort("job");
    expect([names(), states()[0]]).toEqual([["job 10", "job 9", "Job 2", "job 1"], "none"]);
  });

  it("filters by the field, and tells the count of the rows", () => {
    const { host, view, names, type } = show();
    const count = host.all("visuals-table-count")[0]!;
    expect([count.getAttribute("role"), count.textContent]).toEqual(["status", ""]);
    type("linux");
    expect([names(), count.textContent]).toEqual([["job 10", "Job 2"], "2 of 4 rows"]);
    expect(view.table().parts[0]?.rows.length).toBe(4);
    type("none of them");
    expect([names(), count.textContent, host.all("visuals-table-grid").length]).toEqual([[], "0 of 4 rows", 1]);
    type("");
    expect([names().length, count.textContent]).toEqual([4, ""]);
  });

  it("keeps the sort and the filter for new data, and hides the field for data with no row", () => {
    const { host, view, names, sort, type } = show();
    sort("minutes");
    type("job");
    view.setData({ rows: [{ job: "job 7", runner: "Linux", minutes: 9 }, { job: "job 8", runner: "Mac", minutes: 3 }, { job: "other", runner: "Mac", minutes: 1 }] });
    expect(names()).toEqual(["job 8", "job 7"]);
    const page = host.ownerDocument as { activeElement?: FakeElement | null };
    host.all("visuals-table-sort")[2]?.focus();
    view.setData({ rows: JOBS });
    expect(page.activeElement).toBe(host.all("visuals-table-sort")[2]);
    view.setData({ rows: [] });
    expect(host.all("visuals-table-tools")[0]?.hidden).toBe(true);
  });

  it("keeps the elements of the rows and their records, and the arrow keys follow the rows that a person sees", () => {
    const model = createSelection(["job 9"]);
    const { host, sort, type } = show({ selection: { model, keys: ({ cells }) => [String(cells[0])] } });
    const rows = (): FakeElement[] => host.all("visuals-table-row");
    const [ten, nine] = rows();
    sort("job");
    type("job 9");
    expect(rows()).toEqual([nine]);
    expect(nine?.getAttribute("data-selected")).toBe("all");
    expect(nine?.getAttribute("tabindex")).toBe("0");
    type("");
    expect(rows()[2]).toBe(nine);
    nine?.focus();
    nine?.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "ArrowDown" }));
    expect((host.ownerDocument as { activeElement?: unknown }).activeElement).toBe(ten);
    expect(rows().filter((row) => row.getAttribute("tabindex") === "0")).toEqual([ten]);
  });

  it("records a new sequence of the rows as a render with the cause order", () => {
    const causes: unknown[] = [];
    const span = { setAttributes: (): void => {}, setStatus: (): void => {}, recordException: (): void => {}, end: (): void => {} };
    const { sort, type } = show({ telemetry: { tracer: { startSpan: (_name, options) => (causes.push(options?.attributes?.["visuals.chart.cause"] as ChartRenderCause), span) } } });
    sort("job");
    type("mac");
    expect(causes).toEqual(["create", "order", "order"]);
  });

  it("has a style for each class of its parts", () => {
    const css = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8");
    for (const name of ["tools", "label", "filter", "count", "sort", "sign"]) expect(css).toContain(`.visuals-table-${name}`);
  });
});

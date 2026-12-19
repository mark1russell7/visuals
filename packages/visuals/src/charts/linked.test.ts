import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { mountBars } from "./bars-mount.ts";
import { createBars, type BarsPick } from "./bars-view.ts";
import type { BarItem } from "./bars-model.ts";
import { mountLine } from "./line-mount.ts";
import type { LinePoint } from "./line-model.ts";
import { createLine } from "./line-view.ts";
import { createSelection, type ChartSelection, type Selection } from "./selection.ts";
import { createShapeTable, type ShapeTableRow } from "./shape-table-view.ts";

const HOUR = 3_600_000;

/** One record of the page: a job with its step and its hour. */
interface Job {
  readonly id: string;
  readonly step: string;
  readonly hour: number;
  readonly minutes: number;
}
const JOBS: readonly Job[] = [
  { id: "j1", step: "Build", hour: 0, minutes: 4 },
  { id: "j2", step: "Test", hour: 0, minutes: 9 },
  { id: "j3", step: "Build", hour: 1, minutes: 6 },
  { id: "j4", step: "Lint", hour: 2, minutes: 2 },
  { id: "j5", step: "Test", hour: 2, minutes: 7 },
];

const idsOf = (jobs: readonly Job[], keep: (job: Job) => boolean): readonly string[] => jobs.filter(keep).map((job) => job.id);
const minutesOf = (jobs: readonly Job[]): number => jobs.reduce((sum, job) => sum + job.minutes, 0);
const barsOf = (jobs: readonly Job[]) => ({ items: [...new Set(jobs.map((job) => job.step))].map((name): BarItem => ({ name, value: minutesOf(jobs.filter((job) => job.step === name)) })) });
const pointsOf = (jobs: readonly Job[]) => ({ points: [...new Set(jobs.map((job) => job.hour))].map((hour): LinePoint => ({ time: hour * HOUR, value: minutesOf(jobs.filter((job) => job.hour === hour)) })) });
const rowsOf = (jobs: readonly Job[]) => ({ rows: jobs });

/** This function gives the selection of each viewer over one model. `jobs` gives the records of the present. */
const linksOf = (model: Selection, jobs: () => readonly Job[]) => ({
  bars: { model, keys: (item) => idsOf(jobs(), (job) => job.step === item.name) } satisfies ChartSelection<BarItem>,
  line: { model, keys: (point) => idsOf(jobs(), (job) => job.hour * HOUR === point.time) } satisfies ChartSelection<LinePoint>,
  table: { model, keys: ({ cells }) => [String(cells[0])] } satisfies ChartSelection<ShapeTableRow>,
});

/** This function puts the three viewers with one selection in three new pages, and reads what each of them highlights. */
function linked(onSelect?: (bar: BarsPick) => void) {
  const model = createSelection();
  let jobs = JOBS;
  const links = linksOf(model, () => jobs);
  const hosts = { bars: fakeHost(640), line: fakeHost(640), table: fakeHost(640) };
  const at = (host: FakeElement): HTMLElement => host as unknown as HTMLElement;
  const bars = createBars(at(hosts.bars), { label: "Minutes of each step", data: barsOf(jobs), selection: links.bars, onSelect });
  const line = createLine(at(hosts.line), { label: "Minutes of each hour", data: pointsOf(jobs), selection: links.line });
  const table = createShapeTable(at(hosts.table), { label: "Jobs", shape: "table", data: rowsOf(jobs), selection: links.table });
  const marks = (): readonly FakeElement[] => hosts.bars.all("visuals-bars-picture")[0]!.all("visuals-bars-mark");
  const rows = (): readonly FakeElement[] => hosts.table.all("visuals-table-row");
  const picked = (): readonly FakeElement[] => hosts.line.all("visuals-line-picked")[0]!.all("visuals-line-dot");
  return {
    model, hosts, bars, line, table, marks, rows, picked,
    slider: (viewer: "bars" | "line"): FakeElement => hosts[viewer].all(`visuals-${viewer}-range`)[0]!,
    plot: (viewer: "bars" | "line"): FakeElement => hosts[viewer].all(`visuals-${viewer}-plot`)[0]!,
    /** The selected part of each step, of each hour with a dot, and of each job. */
    steps: () => marks().map((mark) => mark.getAttribute("data-selected")),
    hours: () => picked().map((dot) => [Number(dot.getAttribute("cx")), dot.getAttribute("data-selected")] as const),
    jobs: () => rows().flatMap((row, index) => (row.getAttribute("data-selected") === null ? [] : [jobs[index]!.id])),
    setJobs(next: readonly Job[]): void {
      jobs = next;
      bars.setData(barsOf(next));
      line.setData(pointsOf(next));
      table.setData(rowsOf(next));
    },
  };
}
type Linked = ReturnType<typeof linked>;

const key = (name: string, held: object = {}): Event => Object.assign(new Event("keydown", { cancelable: true }), { key: name, ...held });
const click = (x = 0, y = 0, held: object = {}): Event => Object.assign(new Event("click", { cancelable: true }), { clientX: x, clientY: y, ...held });
/** This function gives the number of the x or of the y of the first point of the path of a bar, and the middle of the bar. */
const middle = (mark: FakeElement): { readonly x: number; readonly y: number } => {
  const [, x, y, top] = /^M([\d.]+) ([\d.]+)V([\d.]+)/.exec(mark.getAttribute("d") ?? "")!.map(Number);
  return { x: x! + 5, y: (y! + top!) / 2 };
};

/** This function expects that no viewer highlights a record. */
function expectReset(page: Linked): void {
  expect(page.model.keys().size).toBe(0);
  expect(page.steps()).toEqual([null, null, null]);
  expect(page.hours()).toEqual([]);
  expect(page.jobs()).toEqual([]);
  expect(page.rows().map((row) => row.getAttribute("aria-selected"))).toEqual(JOBS.map(() => "false"));
  for (const picture of [...page.hosts.bars.all("visuals-bars-picture"), ...page.hosts.line.all("visuals-line-picture")]) expect(picture.getAttribute("data-selection")).toBeNull();
}

describe("a selection that the bars, the line and the table share", () => {
  it("highlights the records of a clicked bar in the line chart and in the table", () => {
    const page = linked();
    const { x, y } = middle(page.marks()[0]!);
    page.plot("bars").dispatchEvent(click(x, y));
    expect([...page.model.keys()]).toEqual(["j1", "j3"]);
    expect(page.steps()).toEqual(["all", null, null]);
    // The step Build has one of the two jobs of hour 0, and the only job of hour 1.
    expect(page.hours().map(([, part]) => part)).toEqual(["some", "all"]);
    expect(page.hosts.line.all("visuals-line-picture")[0]!.getAttribute("data-selection")).toBe("");
    expect(page.jobs()).toEqual(["j1", "j3"]);
    // The dots are at the places of their times, from the left to the right.
    const [first, second] = page.hours();
    expect(first![0]).toBeLessThan(second![0]);
  });

  it("highlights the records of a clicked time in the bars and in the table", () => {
    const page = linked();
    page.plot("line").dispatchEvent(click(640, 100));
    expect([...page.model.keys()]).toEqual(["j4", "j5"]);
    expect(page.steps()).toEqual([null, "some", "all"]);
    expect(page.hours().map(([, part]) => part)).toEqual(["all"]);
    expect(page.jobs()).toEqual(["j4", "j5"]);
  });

  it("highlights the record of a clicked row in the bars and in the line chart", () => {
    const page = linked();
    page.rows()[3]!.dispatchEvent(click());
    expect([...page.model.keys()]).toEqual(["j4"]);
    expect(page.steps()).toEqual([null, null, "all"]);
    expect(page.hours().map(([, part]) => part)).toEqual(["some"]);
    expect(page.rows().map((row) => row.getAttribute("aria-selected"))).toEqual(["false", "false", "false", "true", "false"]);
  });

  it("resets each viewer after a clear from the page", () => {
    const page = linked();
    page.model.set(["j1", "j5"]);
    expect(page.steps()).toEqual(["some", "some", null]);
    expect(page.hours()).toHaveLength(2);
    expect(page.jobs()).toEqual(["j1", "j5"]);
    page.model.clear();
    expectReset(page);
  });

  it("resets each viewer after Escape in each of them, after a click on an empty place and after a second click", () => {
    const page = linked();
    const { x, y } = middle(page.marks()[0]!);
    for (const clear of [
      () => page.slider("bars").dispatchEvent(key("Escape")),
      () => page.slider("line").dispatchEvent(key("Escape")),
      () => page.rows()[2]!.dispatchEvent(key("Escape")),
      () => page.plot("bars").dispatchEvent(click(-50, -50)),
      () => page.plot("bars").dispatchEvent(click(x, y)),
    ]) {
      page.model.set(["j1", "j3"]);
      expect(page.steps()[0]).toBe("all");
      clear();
      expectReset(page);
    }
  });
});

describe("the keyboard path of a selection", () => {
  it("selects the chosen bar with Enter and adds the next bar with Shift and Enter", () => {
    const page = linked();
    const slider = page.slider("bars");
    expect(slider.getAttribute("aria-keyshortcuts")).toBe("Enter Space Shift+Enter Escape");
    const enter = key("Enter");
    slider.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    expect([...page.model.keys()]).toEqual(["j1", "j3"]);
    expect(slider.getAttribute("aria-valuetext")).toMatch(/Build.* Selected\.$/);
    slider.value = "2";
    slider.dispatchEvent(new Event("input"));
    expect(slider.getAttribute("aria-valuetext")).not.toContain("Selected");
    slider.dispatchEvent(key("Enter", { shiftKey: true }));
    expect(page.jobs()).toEqual(["j1", "j3", "j4"]);
  });

  it("selects the chosen time of the line chart with the key Space", () => {
    const page = linked();
    const slider = page.slider("line");
    slider.value = "1";
    const space = key(" ");
    slider.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(true);
    expect([...page.model.keys()]).toEqual(["j3"]);
    expect(slider.getAttribute("aria-valuetext")).toMatch(/ Selected\.$/);
    expect(page.steps()).toEqual(["some", null, null]);
  });

  it("goes through the rows of the table with the arrow keys, with one tab stop", () => {
    const page = linked();
    const stops = (): readonly number[] => page.rows().flatMap((row, at) => (row.getAttribute("tabindex") === "0" ? [at] : []));
    expect(page.hosts.table.all("visuals-table-grid")[0]!.getAttribute("role")).toBe("grid");
    expect(stops()).toEqual([0]);
    page.rows()[0]!.dispatchEvent(key("ArrowUp"));
    expect(stops()).toEqual([0]);
    page.rows()[0]!.dispatchEvent(key("ArrowDown"));
    expect(stops()).toEqual([1]);
    expect(page.hosts.table.ownerDocument).toHaveProperty("activeElement", page.rows()[1]);
    page.rows()[1]!.dispatchEvent(key("Enter"));
    expect(page.jobs()).toEqual(["j2"]);
    page.rows()[1]!.dispatchEvent(key("ArrowUp"));
    page.rows()[0]!.dispatchEvent(key(" ", { shiftKey: true }));
    expect(page.jobs()).toEqual(["j1", "j2"]);
  });
});

describe("the viewers of a shared selection", () => {
  it("keep the selection, and the row with the focus, after new data", () => {
    const page = linked();
    page.rows()[1]!.dispatchEvent(click());
    page.setJobs([{ id: "j0", step: "Lint", hour: 0, minutes: 3 }, ...JOBS]);
    expect(page.steps()).toEqual([null, null, "some"]);
    expect(page.jobs()).toEqual(["j2"]);
    expect(page.rows()[2]!.getAttribute("tabindex")).toBe("0");
    expect(page.hosts.table.ownerDocument).toHaveProperty("activeElement", page.rows()[2]);
  });

  it("do not follow the selection after their end", () => {
    const page = linked();
    const [marks, rows, dots] = [page.marks(), page.rows(), page.hosts.line.all("visuals-line-picked")[0]!];
    page.bars.dispose();
    page.line.dispose();
    page.table.dispose();
    page.model.set(["j1"]);
    expect([...marks, ...rows].filter((mark) => mark.getAttribute("data-selected") !== null)).toEqual([]);
    expect(dots.children).toEqual([]);
  });

  it("start `onSelect` of the bars after the change of the keys", () => {
    const seen: unknown[] = [];
    const page: Linked = linked((bar) => seen.push([bar.names, [...page.model.keys()]]));
    page.slider("bars").dispatchEvent(key("Enter"));
    expect(seen).toEqual([[["Build"], ["j1", "j3"]]]);
  });

  it("get the selection from a host of components too", () => {
    const model = createSelection(["j1"]);
    const links = linksOf(model, () => JOBS);
    const hosts = [fakeHost(), fakeHost()] as const;
    mountBars(hosts[0] as unknown as HTMLElement, { rows: barsOf(JOBS), selection: links.bars });
    mountLine(hosts[1] as unknown as HTMLElement, { rows: pointsOf(JOBS), selection: links.line });
    expect(hosts[0].all("visuals-bars-mark")[0]!.getAttribute("data-selected")).toBe("some");
    expect(hosts[1].all("visuals-line-picked")[0]!.all("visuals-line-dot")).toHaveLength(1);
  });

  it("have no part of a selection when the page gives none", () => {
    const host = fakeHost();
    createShapeTable(host as unknown as HTMLElement, { label: "Jobs", shape: "table", data: rowsOf(JOBS) });
    expect(host.all("visuals-table-grid")[0]!.getAttribute("role")).toBeNull();
    expect(host.all("visuals-table-row")[0]!.getAttribute("tabindex")).toBeNull();
    const other = fakeHost();
    createLine(other as unknown as HTMLElement, { label: "Minutes", data: pointsOf(JOBS) });
    expect(other.all("visuals-line-range")[0]!.getAttribute("aria-keyshortcuts")).toBeNull();
  });
});

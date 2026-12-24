// Tests of the shared selection of the dot plot, the flow, the graph, the heat map and the lanes. `linked.test.ts` has the bars, the line and the table.
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { mountDots } from "./dots-mount.ts";
import { createFlow } from "./flow-view.ts";
import { mountFlow } from "./flow-mount.ts";
import { mountGraph, mountTree } from "./graph-mount.ts";
import { mountHeat } from "./heat-mount.ts";
import { mountLanes } from "./lanes-mount.ts";
import { tableSelection } from "./linked-marks.ts";
import { PICK_KEYS, createSelection, type ChartSelection, type Selection } from "./selection.ts";

const HOUR = 3_600_000;

/** One record of the page: a job with its team, its machine, its start and its minutes. */
interface Job {
  readonly id: string;
  readonly team: string;
  readonly machine: string;
  readonly hour: number;
  readonly minutes: number;
}
// The lanes and the slider of the dot plot have a sequence that is not the sequence of the rows.
const JOBS: readonly Job[] = [
  { id: "j1", team: "Red", machine: "m1", hour: 0, minutes: 30 },
  { id: "j2", team: "Blue", machine: "m2", hour: 1, minutes: 12 },
  { id: "j3", team: "Red", machine: "m2", hour: 2, minutes: 48 },
  { id: "j4", team: "Blue", machine: "m1", hour: 3, minutes: 6 },
];

/** The events of a person on a fake page. */
const key = (name: string, held: object = {}): Event => Object.assign(new Event("keydown", { cancelable: true }), { key: name, ...held });
const click = (x: number, y: number, held: object = {}): Event => Object.assign(new Event("click", { cancelable: true }), { clientX: x, clientY: y, ...held });
const attrNumber = (mark: FakeElement, name: string): number => Number(mark.getAttribute(name));

/** One chart of the test: its mount, the class of its marks, and a point in one of its marks. */
interface Chart {
  readonly name: string;
  readonly mount: (host: HTMLElement, model: Selection) => { destroy(): void };
  readonly mark: string;
  /** The event of a click on a mark, and the element that gets it. The default is a click on the plot at a point of the mark. */
  readonly point: (mark: FakeElement) => { readonly x: number; readonly y: number };
  /** The jobs behind each mark, in the sequence of the marks. */
  readonly jobs: readonly (readonly string[])[];
}

const linkOf = <Row>(model: Selection, keys: ChartSelection<Row>["keys"]): ChartSelection<Row> => ({ model, keys });
const jobAt = (_: unknown, index: number): readonly string[] => [JOBS[index]!.id];

const FLOW = { links: ["Red", "Blue"].map((team) => ({ source: team, target: "Machines", amount: JOBS.filter((job) => job.team === team).reduce((sum, job) => sum + job.minutes, 0) })) };
const teamJobs = (team: string): readonly string[] => JOBS.filter((job) => job.team === team).map((job) => job.id);

const CHARTS: readonly Chart[] = [
  {
    name: "dots",
    mount: (host, model) => mountDots(host, { rows: { values: JOBS.map((job) => ({ value: job.minutes, row: job.team })) }, selection: linkOf(model, jobAt) }),
    mark: "visuals-dots-dot",
    point: (mark) => ({ x: attrNumber(mark, "cx"), y: attrNumber(mark, "cy") }),
    jobs: JOBS.map((job) => [job.id]),
  },
  {
    name: "flow",
    mount: (host, model) => mountFlow(host, { rows: FLOW, selection: linkOf(model, (link) => teamJobs(link.source)) }),
    mark: "visuals-flow-band",
    point: (mark) => {
      const [, x, y] = /^M([\d.]+)[ ,]([\d.]+)/.exec(mark.getAttribute("d") ?? "")!.map(Number);
      return { x: x! + 1, y: y! + 2 };
    },
    jobs: [teamJobs("Red"), teamJobs("Blue")],
  },
  {
    name: "lanes",
    mount: (host, model) =>
      mountLanes(host, { rows: { spans: JOBS.map((job) => ({ lane: job.machine, start: job.hour * HOUR, end: (job.hour + 1) * HOUR, label: job.id })) }, selection: linkOf(model, jobAt) }),
    mark: "visuals-lanes-mark",
    point: (mark) => {
      const bar = mark.all("visuals-lanes-bar")[0]!;
      return { x: attrNumber(bar, "x") + attrNumber(bar, "width") / 2, y: attrNumber(bar, "y") + attrNumber(bar, "height") / 2 };
    },
    // The bars go by lane: m1 has the jobs 1 and 4, and m2 has the jobs 2 and 3.
    jobs: [["j1"], ["j4"], ["j2"], ["j3"]],
  },
];

/** This function puts a chart with a selection in a new page. */
function start(chart: Chart, keys: readonly string[] = []) {
  const model = createSelection(keys);
  const host = fakeHost(640);
  const mount = chart.mount(host as unknown as HTMLElement, model);
  const picture = (): FakeElement => host.all(`visuals-${chart.name}-picture`)[0]!;
  const marks = (): readonly FakeElement[] => picture().all(chart.mark);
  return {
    model, host, mount, picture, marks,
    parts: () => marks().map((mark) => mark.getAttribute("data-selected")),
    plot: host.all(`visuals-${chart.name}-plot`)[0]!,
    range: host.all(`visuals-${chart.name}-range`)[0]!,
    keys: () => [...model.keys()].sort(),
  };
}

describe.each(CHARTS)("a shared selection in the chart $name", (chart) => {
  it("highlights the marks of the selected records, and tells a part of the records", () => {
    const page = start(chart);
    expect(page.picture().hasAttribute("data-selection")).toBe(false);
    expect(page.parts().filter((part) => part !== null)).toEqual([]);
    page.model.set(["j1"]);
    expect(page.picture().hasAttribute("data-selection")).toBe(true);
    expect(page.parts()).toEqual(chart.jobs.map((jobs) => (jobs.includes("j1") ? (jobs.length === 1 ? "all" : "some") : null)));
    page.model.set(JOBS.map((job) => job.id));
    expect(page.parts()).toEqual(chart.jobs.map(() => "all"));
    page.model.clear();
    expect(page.parts().filter((part) => part !== null)).toEqual([]);
  });

  it("selects the records of each mark with a click, adds with Shift, and clears with a second click", () => {
    const page = start(chart);
    chart.jobs.forEach((jobs, index) => {
      const { x, y } = chart.point(page.marks()[index]!);
      page.plot.dispatchEvent(click(x, y));
      expect(page.keys()).toEqual([...jobs].sort());
      page.plot.dispatchEvent(click(x, y));
      expect(page.keys()).toEqual([]);
    });
    for (const mark of page.marks()) {
      const { x, y } = chart.point(mark);
      page.plot.dispatchEvent(click(x, y, { shiftKey: true }));
    }
    expect(page.keys()).toEqual(["j1", "j2", "j3", "j4"]);
    page.plot.dispatchEvent(click(-50, -50));
    expect(page.keys()).toEqual([]);
  });

  it("selects with the keys of the slider, and tells a screen reader", () => {
    const page = start(chart);
    expect(page.range.getAttribute("aria-keyshortcuts")).toBe(PICK_KEYS);
    const seen: string[] = [];
    for (let at = 0; at < chart.jobs.length; at += 1) {
      page.range.value = String(at);
      page.range.dispatchEvent(new Event("input"));
      const plain = page.range.getAttribute("aria-valuetext")!;
      page.range.dispatchEvent(key("Enter"));
      expect(page.range.getAttribute("aria-valuetext")).toBe(`${plain}${plain.endsWith(".") ? "" : "."} Selected.`);
      seen.push(...page.keys());
    }
    expect(seen.sort()).toEqual(["j1", "j2", "j3", "j4"]);
    page.range.dispatchEvent(key("Escape"));
    expect(page.keys()).toEqual([]);
  });

  it("shows a selection of the page before the first picture, and does not follow it after the end", () => {
    const page = start(chart, ["j2"]);
    const marks = page.marks();
    expect(page.parts().filter((part) => part !== null)).toHaveLength(1);
    page.mount.destroy();
    page.model.set(["j1", "j2", "j3", "j4"]);
    expect(marks.filter((mark) => mark.getAttribute("data-selected") !== null)).toHaveLength(1);
    page.range.dispatchEvent(key("Escape"));
    expect(page.keys()).toHaveLength(4);
  });
});

describe("a shared selection in the graph and in the tree", () => {
  const nodes = JOBS.map((job, at) => ({ id: job.id, label: job.id, parent: at === 0 ? null : "j1" }));
  const edges = [{ source: "j1", target: "j2" }, { source: "j2", target: "j3" }, { source: "j3", target: "j4" }];
  const at = (mark: FakeElement | undefined): Event => Object.assign(click(0, 0), { composedPath: () => (mark === undefined ? [] : [mark]) });

  it.each(["graph", "tree"] as const)("highlights and selects the nodes of a %s", (shape) => {
    const model = createSelection(["j3"]);
    const host = fakeHost(640);
    const page = host as unknown as HTMLElement;
    const selection = linkOf<{ readonly id: string | number }>(model, (node) => [String(node.id)]);
    const mount = shape === "graph" ? mountGraph(page, { rows: { nodes, edges }, selection }) : mountTree(page, { rows: { nodes }, selection });
    const marks = host.all("visuals-graph-node");
    const selected = (): readonly string[] => marks.flatMap((mark) => (mark.getAttribute("data-selected") === "all" ? [nodes[attrNumber(mark, "data-index")]!.id] : []));
    const plot = host.all("visuals-graph-plot")[0]!;
    const range = host.all("visuals-graph-range")[0]!;
    expect(selected()).toEqual(["j3"]);
    for (const mark of marks) {
      plot.dispatchEvent(at(mark));
      expect(selected()).toEqual([nodes[attrNumber(mark, "data-index")]!.id]);
      expect(range.getAttribute("aria-valuetext")).toMatch(/\. Selected\.$/);
    }
    plot.dispatchEvent(at(undefined));
    expect(model.keys().size).toBe(0);
    range.value = "1";
    range.dispatchEvent(key(" "));
    expect(selected()).toHaveLength(1);
    mount.destroy();
    model.clear();
    expect(selected()).toHaveLength(1);
  });
});

describe("a shared selection in the heat map", () => {
  // The pair of Blue and m3 has no item, and the pair of Red and m3 has two records.
  const cells = [
    { row: "Red", column: "m1", value: 1 },
    { row: "Red", column: "m3", value: 2 },
    { row: "Blue", column: "m1", value: 3 },
  ];
  const keys = [["j1"], ["j2", "j3"], ["j4"]];
  const heat = (model: Selection) => {
    const host = fakeHost(640);
    const mount = mountHeat(host as unknown as HTMLElement, { rows: { cells }, selection: { model, keys: (_, index) => keys[index]! } });
    const marks = host.all("visuals-heat-cell");
    return { host, mount, marks, grid: host.all("visuals-heat-grid")[0]!, parts: () => marks.map((mark) => mark.getAttribute("data-selected")) };
  };

  it("highlights the cells of the selected records, and tells a screen reader", () => {
    const model = createSelection();
    const { marks, grid, parts } = heat(model);
    expect(grid.getAttribute("aria-keyshortcuts")).toBe(PICK_KEYS);
    model.set(["j2", "j4"]);
    expect(parts()).toEqual([null, "some", "all", null]);
    expect(marks.map((mark) => mark.getAttribute("aria-selected"))).toEqual(["false", "false", "true", "false"]);
    expect(marks[1]!.getAttribute("aria-label")).toMatch(/\. Partly selected\.$/);
    expect(grid.hasAttribute("data-selection")).toBe(true);
    model.clear();
    expect(parts()).toEqual([null, null, null, null]);
    expect(marks[1]!.getAttribute("aria-label")).not.toMatch(/selected/);
  });

  it("selects with a click and with the keys, and clears with Escape or a cell with no record", () => {
    const model = createSelection();
    const { marks, mount, parts } = heat(model);
    marks[1]!.dispatchEvent(click(0, 0));
    expect([...model.keys()]).toEqual(["j2", "j3"]);
    marks[0]!.dispatchEvent(key("Enter", { shiftKey: true }));
    expect(parts()).toEqual(["all", "all", null, null]);
    marks[3]!.dispatchEvent(click(0, 0));
    expect(model.keys().size).toBe(0);
    marks[2]!.dispatchEvent(key(" "));
    expect([...model.keys()]).toEqual(["j4"]);
    marks[2]!.dispatchEvent(key("Escape"));
    expect(model.keys().size).toBe(0);
    mount.destroy();
    model.set(["j1"]);
    expect(parts()).toEqual([null, null, null, null]);
  });
});

describe("the table of a chart that cannot draw", () => {
  it("has the selection of the chart", () => {
    const model = createSelection();
    const host = fakeHost(640);
    // A loop has no picture, so the chart shows its table.
    const links = [{ source: "a", target: "b", amount: 1 }, { source: "b", target: "a", amount: 2 }];
    createFlow(host as unknown as HTMLElement, { label: "A loop", data: { links }, selection: linkOf(model, (link) => [link.source]) });
    model.set(["b"]);
    expect(host.all("visuals-table-row").map((row) => row.getAttribute("data-selected"))).toEqual([null, "all"]);
  });

  it("gives no record for a row of a different part, and for a row that is no record", () => {
    const rows = [{ id: "a" }, null] as readonly { readonly id: string }[];
    const table = tableSelection({ model: createSelection(), keys: (row: { readonly id: string }) => [row.id] }, () => rows, "nodes")!;
    expect(table.keys({ part: "nodes", cells: [] }, 0)).toEqual(["a"]);
    expect([table.keys({ part: "edges", cells: [] }, 0), table.keys({ part: "nodes", cells: [] }, 1), table.keys({ part: "nodes", cells: [] }, 2)]).toEqual([[], [], []]);
    expect(tableSelection(undefined, () => rows)).toBeUndefined();
  });
});

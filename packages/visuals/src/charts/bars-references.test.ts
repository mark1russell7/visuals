import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { barText, barsModel, barsOmissions, barsSet, barsTable, barsText, type BarsData, type BarsModel } from "./bars-model.ts";
import { mountBars, type BarsProps } from "./bars-mount.ts";
import { createBars, type BarsPick } from "./bars-view.ts";

const SIZE = { width: 640, height: 320 };
const ONE: BarsData = { items: [{ name: "Build", value: 12 }, { name: "Test", value: 30 }, { name: "Lint", value: 4 }] };
const LINES = [{ name: "Target", value: 20 }, { name: "Limit", value: 40, alert: true }];

/** This function mounts a bar chart in a new page, and gives its parts and the events of the host. */
function mounted(props: BarsProps, rows: BarsData = ONE, width = 640) {
  const host = fakeHost(width);
  const events: unknown[] = [];
  const mount = mountBars(host as unknown as HTMLElement, { props, rows, emit: (event, payload) => events.push([event, payload]) });
  return { host, events, mount, one: (name: string): FakeElement => host.all(name)[0]! };
}

/** This function tells if a place on the axis of the values is in the plot. */
const inPlot = (model: BarsModel, at: number): boolean => {
  const flat = model.direction === "flat";
  const from = flat ? model.plot.x : model.plot.y, to = from + (flat ? model.plot.w : model.plot.h);
  return at >= from - 1e-6 && at <= to + 1e-6;
};

describe("the reference lines of a bar chart", () => {
  it("cross the plot at their values, for bars that go up and for flat bars", () => {
    for (const direction of ["up", "flat"] as const) {
      const model = barsModel(ONE, { size: SIZE, references: LINES, direction });
      expect(model.references.map((line) => [line.name, line.alert])).toEqual([
        ["Target", false],
        ["Limit", true],
      ]);
      expect(model.axis.max).toBeGreaterThanOrEqual(40);
      for (const line of model.references) expect(inPlot(model, line.at)).toBe(true);
      // A larger value is farther from the zero.
      expect(Math.abs(model.references[1]!.at - model.zero)).toBeGreaterThan(Math.abs(model.references[0]!.at - model.zero));
      // The name of a line does not go out of the picture.
      for (const { label } of model.references) {
        expect(label.box.x).toBeGreaterThanOrEqual(-1e-6);
        expect(label.box.x + label.box.w).toBeLessThanOrEqual(model.size.width + 1e-6);
        expect(label.box.y).toBeGreaterThanOrEqual(-1e-6);
      }
    }
  });

  it("are in the legend, in the picture and in the text for a screen reader", () => {
    const { one } = mounted({ references: LINES });
    expect(one("visuals-chart-legend").all("visuals-chart-entry").map((entry) => entry.textContent)).toEqual(["Target", "Limit"]);
    expect(one("visuals-bars-picture").all("visuals-bars-reference").map((line) => line.getAttribute("data-alert"))).toEqual([null, ""]);
    expect(one("visuals-bars-picture").all("visuals-bars-reference-name").map((name) => name.textContent)).toEqual(["Target", "Limit"]);
    expect(one("visuals-bars-summary").textContent).toBe("Build: 12. Test: 30. Lint: 4. Target: 20. Limit: 40.");
  });
});

describe("the limit of the axis of the values", () => {
  it("ends the axis at the limit", () => {
    const model = barsModel(ONE, { size: SIZE, values: { max: 50 } });
    expect(model.axis.max).toBe(50);
    expect(model.axis.min).toBe(0);
  });

  it("does not cut a bar: a limit below a value is not used, and barsOmissions tells it", () => {
    const model = barsModel(ONE, { size: SIZE, values: { max: 20 } });
    expect(model.axis.max).toBeGreaterThanOrEqual(30);
    expect(barsOmissions(barsSet(ONE), { values: { max: 20 } })).toEqual([{ part: "values.max", message: "values.max is below the highest value: 20 is below 30" }]);
  });

  it("is a part that the chart does not draw when each value is 0 and the limit is 0, because the axis then has no length", () => {
    const zeros: BarsData = { items: [{ name: "Build", value: 0 }, { name: "Test", value: 0 }] };
    const model = barsModel(zeros, { size: SIZE, values: { max: 0 } });
    expect(model.axis.min).toBe(0);
    expect(model.axis.max).toBeGreaterThan(0);
    expect(barsOmissions(barsSet(zeros), { values: { max: 0 } })).toEqual([{ part: "values.max", message: "values.max is not above the start of the axis: 0 is not above 0" }]);
  });

  it("keeps each bar and each reference line in the plot, for any data, lines and limit", () => {
    const value = fc.double({ min: -1e6, max: 1e6, noNaN: true });
    const anyCase = fc.record({
      values: fc.uniqueArray(fc.record({ name: fc.constantFrom("a", "b", "c", "d", "e"), value }), { selector: (item) => item.name, minLength: 1 }),
      references: fc.array(fc.record({ name: fc.constantFrom("Target", "Limit"), value }), { maxLength: 3 }),
      max: fc.option(value, { nil: undefined }),
      direction: fc.constantFrom("up" as const, "flat" as const),
    });
    fc.assert(
      fc.property(anyCase, ({ values, references, max, direction }) => {
        const data: BarsData = { items: values };
        const model = barsModel(data, { size: SIZE, references, values: { max }, direction });
        const flat = direction === "flat";
        for (const { box } of model.bars) {
          expect(inPlot(model, flat ? box.x : box.y)).toBe(true);
          expect(inPlot(model, flat ? box.x + box.w : box.y + box.h)).toBe(true);
        }
        for (const line of model.references) expect(inPlot(model, line.at)).toBe(true);
        const told = barsOmissions(barsSet(data, { references }), { references, values: { max } }).some((omission) => omission.part === "values.max");
        if (max !== undefined && !told) expect(model.axis.max).toBe(max);
      }),
      { seed: seedOf("charts/bars-references"), numRuns: 300 },
    );
  });
});

describe("a marked bar and the notes", () => {
  it("marks the bars of one name, and the text, the table and the readout tell the mark and the note", () => {
    const choice = { marked: "Test", notes: { Test: "Two runs failed", Lint: "Cached" } };
    const set = barsSet(ONE, choice);
    expect(set.marked).toBe(1);
    expect(barsModel(ONE, { size: SIZE, ...choice }).bars.map((bar) => bar.marked)).toEqual([false, true, false]);
    expect(barText(set, 1, 0)).toBe("Test: 30. Marked. Two runs failed.");
    expect(barsText(set)).toBe("Build: 12. Test: 30. Marked. Two runs failed. Lint: 4. Cached.");
    expect(barsTable(ONE, {}, undefined, choice)).toEqual({
      head: ["Name", "Value", "Note"],
      rows: [
        ["Build", "12", ""],
        ["Test", "30", "Marked. Two runs failed"],
        ["Lint", "4", "Cached"],
      ],
    });
    const { one } = mounted(choice);
    const picture = one("visuals-bars-picture");
    expect(picture.getAttribute("data-marked")).toBe("true");
    expect(picture.all("visuals-bars-mark").map((mark) => mark.getAttribute("data-marked"))).toEqual([null, "", null]);
    expect(picture.all("visuals-bars-name").map((name) => name.getAttribute("data-marked"))).toEqual([null, "", null]);
    one("visuals-bars-range").value = "1";
    one("visuals-bars-range").dispatchEvent(new Event("input"));
    expect(one("visuals-bars-note").textContent).toBe("Marked. Two runs failed");
  });

  it("is a part that the chart does not draw for a name with no bar of its own", () => {
    const set = barsSet(ONE, { limit: 2, marked: "Lint", notes: { Pack: "New" } });
    expect(set.marked).toBeUndefined();
    expect(barsOmissions(set, { marked: "Lint", notes: { Pack: "New" } })).toEqual([
      { part: "marked", message: "marked names a bar that the chart does not draw, because it is in the bar of the other names: Lint" },
      { part: 'notes["Pack"]', message: 'notes["Pack"] names a bar that the chart does not draw, because the data does not have it: Pack' },
    ]);
  });
});

describe("the select of a bar", () => {
  /** This function makes a view that keeps each selected bar. */
  function selecting() {
    const host = fakeHost(640);
    const selected: BarsPick[] = [];
    const view = createBars(host as unknown as HTMLElement, { label: "Jobs", data: ONE, onSelect: (bar) => selected.push(bar) });
    const one = (name: string): FakeElement => host.all(name)[0]!;
    return { view, selected, one };
  }

  it("selects the bar of a click, and a pointer that only moves selects nothing", () => {
    const { selected, one, view } = selecting();
    const plot = one("visuals-bars-plot");
    expect(one("visuals-bars").getAttribute("data-select")).toBe("");
    plot.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: 630, clientY: 40, pointerType: "mouse" }));
    expect(view.bar()).toEqual({ names: ["Lint"], series: null });
    expect(selected).toEqual([]);
    plot.dispatchEvent(Object.assign(new Event("click"), { clientX: 630, clientY: 40 }));
    expect(selected).toEqual([{ names: ["Lint"], series: null }]);
  });

  it("tells the keys of the select to a screen reader only when the chart has onSelect", () => {
    expect(selecting().one("visuals-bars-range").getAttribute("aria-keyshortcuts")).toBe("Enter Space");
    expect(mounted({}).one("visuals-bars-range").getAttribute("aria-keyshortcuts")).toBe("Enter Space");
    const host = fakeHost(640);
    createBars(host as unknown as HTMLElement, { label: "Jobs", data: ONE });
    expect(host.all("visuals-bars-range")[0]!.getAttribute("aria-keyshortcuts")).toBeNull();
  });

  it("does not tell the keys of a select or show a pointer for a click in a mounted chart with no function emit", () => {
    const host = fakeHost(640);
    mountBars(host as unknown as HTMLElement, { props: {}, rows: ONE });
    expect(host.all("visuals-bars-range")[0]!.getAttribute("aria-keyshortcuts")).toBeNull();
    // The style sheet shows a pointer over the plot only for a chart with the attribute data-select.
    expect(host.all("visuals-bars")[0]!.getAttribute("data-select")).toBeNull();
    // A key Enter on the chosen bar does not throw.
    host.all("visuals-bars-range")[0]!.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "Enter" }));
  });

  it("selects the chosen bar with the key Enter or Space, and not with an arrow key", () => {
    const { selected, one } = selecting();
    const range = one("visuals-bars-range");
    range.value = "1";
    range.dispatchEvent(new Event("input"));
    range.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "ArrowRight" }));
    expect(selected).toEqual([]);
    range.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "Enter" }));
    const space = Object.assign(new Event("keydown", { cancelable: true }), { key: " " });
    range.dispatchEvent(space);
    // The key Space does not scroll the page.
    expect(space.defaultPrevented).toBe(true);
    expect(selected).toEqual([
      { names: ["Test"], series: null },
      { names: ["Test"], series: null },
    ]);
  });

  it("emits the event select from a mounted chart", () => {
    const { one, events } = mounted({});
    one("visuals-bars-range").dispatchEvent(Object.assign(new Event("keydown"), { key: "Enter" }));
    expect(events).toEqual([
      ["pick", { names: ["Build"], series: null }],
      ["select", { names: ["Build"], series: null }],
    ]);
  });

  it("selects nothing in a chart with no data", () => {
    const host = fakeHost(640);
    const selected: BarsPick[] = [];
    createBars(host as unknown as HTMLElement, { label: "Jobs", data: { items: [] }, onSelect: (bar) => selected.push(bar) });
    host.all("visuals-bars-range")[0]!.dispatchEvent(Object.assign(new Event("keydown"), { key: "Enter" }));
    expect(selected).toEqual([]);
  });
});

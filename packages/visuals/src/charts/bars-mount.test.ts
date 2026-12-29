import { describe, expect, it } from "vitest";
import { BARS_NARROW, type BarsData } from "./bars-model.ts";
import { mountBars } from "./bars-mount.ts";
import { createBars } from "./bars-view.ts";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";

const ONE: BarsData = { items: [{ name: "Build", value: 12 }, { name: "Test", value: 30 }, { name: "Lint", value: 4 }] };
const TWO: BarsData = {
  items: [
    { name: "Build", value: 12, series: "Linux" },
    { name: "Test", value: 30, series: "Linux" },
    { name: "Build", value: 8, series: "Windows" },
    { name: "Test", value: 21, series: "Windows" },
  ],
};

/** This function mounts a chart in a new page, and gives its parts and the events of the host. */
function mounted(props?: Parameters<typeof mountBars>[1]["props"], rows: BarsData | null = ONE, width = 640) {
  const host = fakeHost(width);
  const events: unknown[] = [];
  const mount = mountBars(host as unknown as HTMLElement, { props, rows, emit: (event, payload) => events.push([event, payload]) });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  /** This function moves the slider as an arrow key does. */
  const slide = (stop: number): void => {
    one("visuals-bars-range").value = String(stop);
    one("visuals-bars-range").dispatchEvent(new Event("input"));
  };
  return { host, events, mount, one, slide };
}

describe("mountBars", () => {
  it("draws one bar for each row, with no legend for one series", () => {
    const { one } = mounted({ label: "Jobs" });
    expect(one("visuals-bars").getAttribute("data-state")).toBe("ready");
    expect(one("visuals-bars").getAttribute("aria-label")).toBe("Jobs");
    expect(one("visuals-bars").getAttribute("data-direction")).toBe("up");
    const picture = one("visuals-bars-picture");
    expect(picture.all("visuals-bars-mark")).toHaveLength(3);
    expect(picture.all("visuals-bars-name").map((name) => name.textContent)).toEqual(["Build", "Test", "Lint"]);
    expect(picture.all("visuals-bars-value").map((value) => value.textContent)).toEqual(["12", "30", "4"]);
    expect(one("visuals-chart-legend").children).toEqual([]);
  });

  it("names each series in the legend, with the sign of its bars", () => {
    const { one } = mounted({}, TWO);
    const entries = one("visuals-chart-legend").all("visuals-chart-entry");
    expect(entries.map((entry) => entry.textContent)).toEqual(["Linux", "Windows"]);
    expect(entries.map((entry) => entry.all("visuals-bars-mark")[0]?.getAttribute("data-series"))).toEqual(["1", "2"]);
  });

  it("keeps the columns on a narrow screen when they fit", () => {
    const { one } = mounted({}, ONE, BARS_NARROW - 100);
    expect(one("visuals-bars").getAttribute("data-direction")).toBe("up");
    expect(one("visuals-bars-picture").getAttribute("height")).toBe("320");
  });

  it("has flat bars with the height of their rows on a narrow screen when a name does not fit", () => {
    const { one } = mounted({}, { items: [...ONE.items, { name: "Check the links of the pages", value: 3 }] }, BARS_NARROW - 100);
    expect(one("visuals-bars").getAttribute("data-direction")).toBe("flat");
    // The plot of the fake page is 320 pixels high.
    expect(Number(one("visuals-bars-picture").getAttribute("height"))).toBeLessThan(200);
    expect(mounted().one("visuals-bars-picture").getAttribute("height")).toBe("320");
  });

  it("has a stop of the keyboard on each bar, with a text for a screen reader", () => {
    const { one, slide } = mounted({ stacked: true }, TWO);
    const range = one("visuals-bars-range");
    expect(range.max).toBe("3");
    const texts = [0, 1, 2, 3].map((stop) => {
      slide(stop);
      expect(one("visuals-bars-picture").all("visuals-bars-mark").map((mark) => mark.getAttribute("data-on"))).toEqual([0, 1, 2, 3].map((at) => (at === stop ? "" : null)));
      return range.getAttribute("aria-valuetext");
    });
    expect(texts).toEqual(["Build. Linux: 12. Total: 20.", "Build. Windows: 8. Total: 20.", "Test. Linux: 30. Total: 51.", "Test. Windows: 21. Total: 51."]);
    expect(one("visuals-bars-summary").textContent).toBe("Build. Linux: 12. Windows: 8. Test. Linux: 30. Windows: 21.");
  });

  it("gives one read to the pointer and to the arrow keys, and emits the event pick", () => {
    const { one, events, slide } = mounted();
    const plot = one("visuals-bars-plot"), readout = one("visuals-bars-readout");
    plot.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: 630, clientY: 40, pointerType: "mouse" }));
    const byPointer = readout.textContent;
    expect(byPointer).toBe("Lint4");
    plot.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }));
    expect(readout.textContent).toBe("");
    expect(one("visuals-bars-ring").getAttribute("data-on")).toBeNull();
    slide(2);
    expect(readout.textContent).toBe(byPointer);
    expect(one("visuals-bars-ring").getAttribute("data-on")).toBe("");
    one("visuals-bars-range").dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    const lint = ["pick", { names: ["Lint"], series: null }], none = ["pick", { names: null, series: null }];
    expect(events).toEqual([lint, none, lint, none]);
  });

  it("puts the names above the limit in one bar, and tells them in the event", () => {
    const { one, events, slide } = mounted({ limit: 2 });
    expect(one("visuals-bars-picture").all("visuals-bars-name").map((name) => name.textContent)).toEqual(["Test", "Other (2)"]);
    slide(1);
    expect(one("visuals-bars-readout").textContent).toBe("Other (2)16");
    expect(events).toEqual([["pick", { names: ["Build", "Lint"], series: null }]]);
  });

  it("keeps the chosen bar after new rows, and resets a prop that is absent", () => {
    const { one, mount, slide } = mounted({ label: "Jobs", stacked: true }, TWO);
    slide(2);
    // The new rows have a name before the chosen bar.
    mount.update({ items: [{ name: "Plan", value: 1, series: "Linux" }, ...TWO.items] }, {});
    expect(one("visuals-bars-range").value).toBe("3");
    expect(one("visuals-bars-readout").textContent).toBe("TestLinux 30");
    expect(one("visuals-bars").getAttribute("aria-label")).toBe("Values by name");
    mount.update(ONE, {});
    expect(one("visuals-bars-readout").textContent).toBe("");
  });

  it("tells a fault and the absence of data, and draws no picture", () => {
    const { one, mount } = mounted(null, null);
    expect(one("visuals-bars").getAttribute("data-state")).toBe("empty");
    expect(one("visuals-bars-message").textContent).toBe("No data");
    mount.update({ items: [{ name: "Build", value: 1 }, { name: "Build", value: 2 }] });
    expect(one("visuals-bars").getAttribute("data-state")).toBe("fault");
    expect(one("visuals-bars-message").textContent).toBe("The chart has no picture: items[1] has the name of an item before it in its series: Build.");
    expect(one("visuals-bars-picture").children).toEqual([]);
    expect(one("visuals-bars-summary").textContent).toBe("");
  });

  it("leaves nothing in the host after destroy", () => {
    const { host, mount } = mounted();
    expect(host.children).toHaveLength(1);
    mount.destroy();
    mount.destroy();
    expect(host.children).toEqual([]);
  });
});

describe("createBars", () => {
  it("shows the bar that a page sets, and does not start onBar for it", () => {
    const host = fakeHost();
    let told = 0;
    const view = createBars(host as unknown as HTMLElement, { label: "Jobs", data: TWO, onBar: () => (told += 1) });
    view.setBar({ names: ["Test"], series: "Windows" });
    expect(view.bar()).toEqual({ names: ["Test"], series: "Windows" });
    expect(host.all("visuals-bars-readout")[0]?.textContent).toBe("TestWindows 21");
    view.setBar({ names: ["Pack"], series: "Windows" });
    expect(view.bar()).toBeUndefined();
    expect(told).toBe(0);
  });
});

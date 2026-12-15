import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { mountLine } from "./line-mount.ts";
import type { LineData } from "./line-model.ts";

const ROWS: LineData = {
  points: [
    { series: "Plan", time: 0, value: 1, lo: 0, hi: 2 },
    { series: "Plan", time: 60_000, value: 3, lo: 1, hi: 5 },
    { series: "Real", time: 0, value: 1 },
    { series: "Real", time: 60_000, value: 2 },
  ],
};

/** This function mounts a chart in a new page, and gives its parts and the events of the host. */
function mounted(props?: Parameters<typeof mountLine>[1]["props"], rows: LineData | null = ROWS) {
  const host = fakeHost();
  const events: unknown[] = [];
  const mount = mountLine(host as unknown as HTMLElement, { props, rows, emit: (event, payload) => events.push([event, payload]) });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  return { host, events, mount, one };
}

describe("mountLine", () => {
  it("draws the lines, the bands and the difference curve of its rows", () => {
    const { one } = mounted({ label: "Pages", difference: ["Plan", "Real"] });
    expect(one("visuals-line").getAttribute("data-state")).toBe("ready");
    expect(one("visuals-line").getAttribute("aria-label")).toBe("Pages");
    const picture = one("visuals-line-picture");
    expect(picture.all("visuals-line-line")).toHaveLength(3);
    expect(picture.all("visuals-line-band")).toHaveLength(1);
    expect(picture.all("visuals-line-head")[0]?.textContent).toBe("Plan minus Real");
  });

  it("gives one read to the pointer and to the arrow keys, and emits the event pick", () => {
    const { one, events } = mounted({ difference: ["Plan", "Real"] });
    const plot = one("visuals-line-plot"), range = one("visuals-line-range"), readout = one("visuals-line-readout");
    plot.dispatchEvent(Object.assign(new Event("pointermove"), { clientX: 470, pointerType: "mouse" }));
    const byPointer = readout.textContent;
    expect(byPointer).toContain("Jan 1, 1970, 00:01 UTC");
    expect(byPointer).toContain("Plan minus Real +1");
    plot.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }));
    expect(readout.textContent).toBe("");
    // An arrow key moves the slider of the browser, and the slider gives the event `input`.
    range.value = "1";
    range.dispatchEvent(new Event("input"));
    expect(readout.textContent).toBe(byPointer);
    expect(one("visuals-line-cross").all("visuals-line-dot")).toHaveLength(3);
    range.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    expect(events).toEqual([["pick", { time: 60_000 }], ["pick", { time: null }], ["pick", { time: 60_000 }], ["pick", { time: null }]]);
  });

  it("keeps the chosen time after new rows, and resets a prop that is absent", () => {
    const { one, mount } = mounted({ label: "Pages", difference: ["Plan", "Real"] });
    const range = one("visuals-line-range");
    range.value = "0";
    range.dispatchEvent(new Event("input"));
    // The new rows have a time before the chosen time.
    mount.update({ points: [...ROWS.points, { series: "Plan", time: -60_000, value: 0 }] }, {});
    expect(range.value).toBe("1");
    expect(one("visuals-line-at").textContent).toBe("Jan 1, 1970, 00:00 UTC");
    expect(one("visuals-line").getAttribute("data-difference")).toBeNull();
    expect(one("visuals-line").getAttribute("aria-label")).toBe("Values over time");
  });

  it("tells a fault and the absence of data, and draws no picture", () => {
    const { one, mount } = mounted(null, null);
    expect(one("visuals-line").getAttribute("data-state")).toBe("empty");
    expect(one("visuals-line-message").textContent).toBe("No data");
    mount.update({ points: [{ time: 0, value: 5, lo: 6, hi: 7 }] });
    expect(one("visuals-line").getAttribute("data-state")).toBe("fault");
    expect(one("visuals-line-message").textContent).toBe("The chart has no picture: the band of points[0] does not hold its value: 5 is not from 6 to 7.");
    expect(one("visuals-line-picture").children).toEqual([]);
  });

  it("leaves nothing in the host after destroy", () => {
    const { host, mount } = mounted();
    expect(host.children).toHaveLength(1);
    mount.destroy();
    mount.destroy();
    expect(host.children).toEqual([]);
  });
});

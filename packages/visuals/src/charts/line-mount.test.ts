import { describe, expect, it } from "vitest";
import { mountLine } from "./line-mount.ts";
import type { LineData } from "./line-model.ts";

/** An element of a page for a test. It has no layout: each plot has one fixed size. */
class FakeElement extends EventTarget {
  readonly attributes = new Map<string, string>();
  children: (FakeElement | string)[] = [];
  parent: FakeElement | undefined;
  value = "0";
  max = "";
  disabled = false;
  hidden = false;
  className = "";
  readonly clientWidth = 480;
  readonly clientHeight = 320;
  readonly ownerDocument: object;
  constructor(page: object) {
    super();
    this.ownerDocument = page;
  }
  get textContent(): string {
    return this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
  }
  set textContent(text: string) {
    this.replaceChildren(...(text === "" ? [] : [text]));
  }
  append(...items: (FakeElement | string)[]): void {
    for (const item of items) if (typeof item !== "string") item.parent = this;
    this.children.push(...items);
  }
  replaceChildren(...items: (FakeElement | string)[]): void {
    this.children = [];
    this.append(...items);
  }
  remove(): void {
    if (this.parent !== undefined) this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.attributes.set(name, "");
    else this.attributes.delete(name);
  }
  getBoundingClientRect(): { readonly left: number } {
    return { left: 0 };
  }
  getRootNode(): object {
    return this.ownerDocument;
  }
  focus(): void {
    this.dispatchEvent(new Event("focus"));
  }
  /** This function gives each element below this element that has a class. */
  all(name: string): FakeElement[] {
    const below = this.children.filter((child): child is FakeElement => typeof child !== "string");
    return below.flatMap((child) => [...((child.getAttribute("class") ?? child.className).split(" ").includes(name) ? [child] : []), ...child.all(name)]);
  }
}

/** This function makes a page with one host element. */
function fakeHost(): FakeElement {
  const page: object = { createElement: () => new FakeElement(page), createElementNS: () => new FakeElement(page), activeElement: null, defaultView: null };
  return new FakeElement(page);
}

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

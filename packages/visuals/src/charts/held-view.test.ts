import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { createHeldBar } from "./held-view.ts";

const hours = (value: number): string => `${String(value)} h`;

/** This function gives the one element below `root` with a class. */
function one(root: FakeElement, name: string): FakeElement {
  const [found, ...more] = root.all(name);
  if (found === undefined || more.length > 0) throw new Error(`The view has ${String(more.length + (found === undefined ? 0 : 1))} elements of the class ${name}.`);
  return found;
}

describe("the view of a held bar", () => {
  it("shows the text of each value, and the parts of the bar as fractions of the width", () => {
    const host = fakeHost();
    const view = createHeldBar(host as unknown as HTMLElement, { label: "The router", bar: { held: 2, upTo: 5, need: 4 }, scale: 10, format: hours });
    const root = view.element as unknown as FakeElement;
    expect(host.children).toEqual([root]);
    expect(root.getAttribute("data-state")).toBe("short");
    expect(root.getAttribute("aria-label")).toBe("The router");
    expect(one(root, "visuals-held-text").textContent).toBe("2 h of 4 h, up to 5 h, 2 h short");
    expect(one(root, "visuals-held-picture").getAttribute("aria-hidden")).toBe("true");
    expect(one(root, "visuals-held-held").getAttribute("width")).toBe("20%");
    expect(one(root, "visuals-held-up-to").getAttribute("width")).toBe("50%");
    expect(one(root, "visuals-held-gap").getAttribute("x")).toBe("20%");
    expect(one(root, "visuals-held-gap").getAttribute("width")).toBe("20%");
    expect(one(root, "visuals-held-gap").getAttribute("display")).toBe("inline");
    expect(one(root, "visuals-held-need").getAttribute("x1")).toBe("40%");
  });

  it("hides the gap and the best case when the bar meets its need and has no best case", () => {
    const view = createHeldBar(fakeHost() as unknown as HTMLElement, { label: "The phone", bar: { held: 6, need: 4 }, format: hours });
    const root = view.element as unknown as FakeElement;
    expect(root.getAttribute("data-state")).toBe("met");
    expect(one(root, "visuals-held-gap").getAttribute("display")).toBe("none");
    expect(one(root, "visuals-held-up-to").getAttribute("display")).toBe("none");
    expect(one(root, "visuals-held-text").textContent).toBe("6 h of 4 h, 2 h spare");
  });

  it("keeps its look for new values, and shows the fault of values with a fault", () => {
    const view = createHeldBar(fakeHost() as unknown as HTMLElement, { label: "The host", bar: { held: 1, need: 2 }, scale: 4, format: hours, logger: { warn: () => undefined } });
    view.setData({ held: 3, need: 2 });
    const root = view.element as unknown as FakeElement;
    expect(one(root, "visuals-held-held").getAttribute("width")).toBe("75%");
    expect(one(root, "visuals-held-text").textContent).toBe("3 h of 2 h, 1 h spare");
    view.setData({ held: -1, need: 2 }, { label: "The host, again" });
    expect(root.getAttribute("data-state")).toBe("fault");
    expect(root.getAttribute("aria-label")).toBe("The host, again");
    expect(one(root, "visuals-held-text").textContent).toBe("The bar has no picture: held is -1, not a finite number of 0 or more.");
    expect(view.picture().state).toBe("fault");
  });

  it("leaves the page when the page disposes of it", () => {
    const host = fakeHost();
    const view = createHeldBar(host as unknown as HTMLElement, { label: "The router", bar: { held: 1, need: 1 } });
    view.dispose();
    view.dispose();
    expect(host.children).toEqual([]);
  });
});

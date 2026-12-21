import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { lensesOfOptions, mountLensBar, type LensRows } from "./lenses-mount.ts";

const ROWS: LensRows = {
  options: [
    { id: "fifo", title: "Oldest first", summary: "The oldest job starts first." },
    { id: 2, title: "Shortest first", summary: null },
  ],
};

const buttons = (host: FakeElement): FakeElement[] => host.all("visuals-lenses-lens");
const checked = (host: FakeElement): string[] => buttons(host).filter((button) => button.getAttribute("aria-checked") === "true").map((button) => button.textContent);

describe("mountLensBar", () => {
  it("gives one lens for each option, with the id as text and the summary as the sentence", () => {
    expect(lensesOfOptions(ROWS)).toEqual([
      { id: "fifo", name: "Oldest first", say: "The oldest job starts first." },
      { id: "2", name: "Shortest first", say: undefined },
    ]);
    expect(lensesOfOptions(null)).toEqual([]);
  });

  it("draws a button for each option, chooses the lens of the props, and emits a lens that a person chooses", () => {
    const host = fakeHost();
    const events: unknown[] = [];
    const mount = mountLensBar(host as unknown as HTMLElement, { rows: ROWS, props: { label: "Order", lens: "2" }, emit: (event, payload) => events.push([event, payload]) });
    expect(host.all("visuals-lenses-row")[0]!.getAttribute("aria-label")).toBe("Order");
    expect(checked(host)).toEqual(["Shortest first"]);
    buttons(host)[0]!.dispatchEvent(new Event("click"));
    expect(events).toEqual([["lens", { id: "fifo" }]]);

    // New rows keep the chosen lens. A new label makes a new bar with the same lens.
    mount.update({ options: [...ROWS.options, { id: "fair", title: "Fair share" }] }, { label: "Order" });
    expect([buttons(host).length, checked(host)]).toEqual([3, ["Oldest first"]]);
    mount.update(ROWS, { label: "Another order" });
    expect([host.all("visuals-lenses").length, host.all("visuals-lenses-row")[0]!.getAttribute("aria-label"), checked(host)]).toEqual([1, "Another order", ["Oldest first"]]);
    mount.destroy();
    expect(host.all("visuals-lenses")).toHaveLength(0);
  });
});

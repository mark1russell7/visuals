import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { checkLenses, choiceKey } from "./lenses-model.ts";
import { createLensBar } from "./lenses-view.ts";
import { createSelection } from "./selection.ts";

const LENSES = [
  { id: "fifo", name: "FIFO", say: "The oldest job starts first." },
  { id: "sjf", name: "Shortest first", say: "The shortest job starts first." },
  { id: "fair", name: "Fair share" },
];

const buttons = (root: FakeElement): FakeElement[] => root.all("visuals-lenses-lens");
const checked = (root: FakeElement): string[] => buttons(root).filter((button) => button.getAttribute("aria-checked") === "true").map((button) => button.textContent);
const press = (button: FakeElement, key: string): void => void button.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key }));

describe("the lens bar", () => {
  it("keeps the lens of two bars equal through one choice, with a click and with the keys", () => {
    const choice = createSelection();
    const chosen: string[] = [];
    const first = createLensBar(fakeHost() as unknown as HTMLElement, { label: "Order", lenses: LENSES, choice, onLens: (id) => chosen.push(id) });
    const second = createLensBar(fakeHost() as unknown as HTMLElement, { label: "Order again", lenses: LENSES, choice });
    const a = first.element as unknown as FakeElement;
    const b = second.element as unknown as FakeElement;
    expect([first.lens(), second.lens(), [...choice.keys()]]).toEqual(["fifo", "fifo", ["fifo"]]);

    buttons(a)[1]!.dispatchEvent(new Event("click"));
    expect([checked(a), checked(b)]).toEqual([["Shortest first"], ["Shortest first"]]);
    expect(b.textContent).toContain("The shortest job starts first.");

    press(buttons(a)[1]!, "ArrowRight");
    press(buttons(a)[2]!, "ArrowRight");
    expect([second.lens(), chosen]).toEqual(["fifo", ["sjf", "fair", "fifo"]]);
    // One tab stop: the chosen lens.
    expect(buttons(a).map((button) => button.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  });

  it("does not start onLens for a choice of the page, and shows no button for lenses with a fault", () => {
    const chosen: string[] = [];
    const warnings: string[] = [];
    const view = createLensBar(fakeHost() as unknown as HTMLElement, { label: "Order", lenses: LENSES, onLens: (id) => chosen.push(id), logger: { warn: (_message, attributes) => warnings.push(attributes["visuals.chart.reason"]!) } });
    view.setLens("fair");
    view.setLens("no such lens");
    expect([view.lens(), chosen]).toEqual(["fair", []]);
    view.setLenses([LENSES[0]!, LENSES[0]!]);
    expect((view.element as unknown as FakeElement).getAttribute("data-state")).toBe("fault");
    expect(buttons(view.element as unknown as FakeElement)).toEqual([]);
    expect(warnings).toEqual(["lenses[1] has the id fifo of a lens before it"]);
  });

  it("goes around the ends of a row with the keys", () => {
    expect([choiceKey("ArrowLeft", 0, 3), choiceKey("ArrowDown", 2, 3), choiceKey("End", 0, 3), choiceKey("a", 0, 3), choiceKey("Home", 0, 0)]).toEqual([2, 0, 2, undefined, undefined]);
    expect(checkLenses(LENSES)).toEqual([]);
  });
});

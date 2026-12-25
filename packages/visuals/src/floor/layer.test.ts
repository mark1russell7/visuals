import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { PerspectiveCamera } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Point3 } from "@mark1russell7/layout-contract";
import { FakeElement } from "../../test/fake-page.ts";
import type { StageView } from "../extent.ts";
import { createFloorPanels, FLOOR_PINS, type FloorCloseCause, type FloorPanelOptions, type FloorPanels, type FloorPanelsOptions } from "./layer.ts";

/** The page of the tests: the element with the focus, and each new element. */
interface Page {
  activeElement: FloorElement | null;
  createElement(): FloorElement;
  createElementNS(): FloorElement;
}

/** An element with the parts that the layer uses. The height of a panel is a value of the test. */
class FloorElement extends FakeElement {
  readonly page: Page;
  readonly nodeType = 1;
  override readonly style: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  id = "";
  override clientWidth = 1280;
  offsetHeight = 200;
  scrollTop = 0;
  override readonly classList = {
    add: (name: string): void => this.mark(name, true),
    toggle: (name: string, on: boolean): void => this.mark(name, on),
  };

  constructor(page: Page) {
    super(page, 1280);
    this.page = page;
  }

  mark(name: string, on: boolean): void {
    const names = this.className.split(" ").filter((one) => one !== "" && one !== name);
    this.className = [...names, ...(on ? [name] : [])].join(" ");
  }
  get offsetWidth(): number {
    return Number.parseFloat(this.style["width"] ?? "0");
  }
  get isConnected(): boolean {
    return this.parent === undefined ? this === root : (this.parent as FloorElement).isConnected;
  }
  contains(other: unknown): boolean {
    for (let at = other as FakeElement | null | undefined; at !== undefined && at !== null; at = at.parent) if (at === this) return true;
    return false;
  }
  override focus(): void {
    this.page.activeElement = this;
  }
  /** This function starts an event at this element, and then at each element around it, as a browser does. */
  send(type: string, key = ""): void {
    for (let at: FakeElement | undefined = this; at !== undefined; at = at.parent) {
      // A dispatch sets the target of an event to its own element, so each element gets a new event with the target of the first one.
      const event = Object.assign(new Event(type, { cancelable: true }), { key });
      Object.defineProperty(event, "target", { value: this });
      at.dispatchEvent(event);
    }
  }
}

let root: FloorElement;
let page: Page;
let views: StageView[];
let log: string[];
let floor: FloorPanels | undefined;
const observers = new Set<FakeObserver>();

class FakeObserver {
  readonly targets = new Set<FloorElement>();
  readonly report: (entries: readonly { readonly target: FloorElement }[]) => void;
  constructor(report: (entries: readonly { readonly target: FloorElement }[]) => void) {
    this.report = report;
    observers.add(this);
  }
  observe(target: FloorElement): void {
    this.targets.add(target);
  }
  unobserve(target: FloorElement): void {
    this.targets.delete(target);
  }
  disconnect(): void {
    observers.delete(this);
  }
}

/** This function reports a new size of an element, as a browser does. */
function resized(target: FloorElement): void {
  for (const observer of observers) if (observer.targets.has(target)) observer.report([{ target }]);
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeObserver);
  const make = (): FloorElement => new FloorElement(page);
  page = { activeElement: null, createElement: make, createElementNS: make };
  root = new FloorElement(page);
  views = [];
  log = [];
});

afterEach(() => {
  floor?.dispose();
  floor = undefined;
  expect(observers.size).toBe(0);
  vi.unstubAllGlobals();
});

/** The corners of a square mark of 4 units, with its center at `x` and 0. */
const square = (x: number): Point3[] => [
  { x: x - 2, y: 0, z: -2 },
  { x: x + 2, y: 1, z: 2 },
];

function start(options: FloorPanelsOptions = {}): FloorPanels {
  floor = createFloorPanels(root as unknown as HTMLElement, {
    glide: (view) => void views.push(view),
    onOpen: (panel) => void log.push(`open ${panel.record}`),
    onClose: (panel, cause: FloorCloseCause, open) => void log.push(`close ${panel.record} ${cause} ${String(open)}`),
    ...options,
  });
  return floor;
}

const text = (value: string): Node => {
  const made = new FloorElement(page);
  made.textContent = value;
  return made as unknown as Node;
};
const open = (record: string, x = 0, pinned = false) => floor!.open({ anchor: { record, corners: square(x) }, title: `The ${record}`, body: text(`Facts of ${record}`), pinned });
const fake = (element: unknown): FloorElement => element as FloorElement;
const part = (element: unknown, name: string): FloorElement => fake(fake(element).all(name)[0]);
const records = (): string[] => floor!.panels.map((panel) => panel.record);

/** This function gives the layer one picture of a camera above the floor. */
function picture(content: FloorPanels["content"], z = 30, height = 30, at = z - 30): void {
  const camera = new PerspectiveCamera(32, 4, 0.1, 500);
  camera.position.set(0, height, z);
  camera.lookAt(0, 0, at);
  content.step?.({ camera, seconds: 0, settle: false, height: 320, fieldOfView: 32 });
}

describe("createFloorPanels", () => {
  it("opens a panel with its title, its content and its name for a screen reader", () => {
    start();
    const panel = open("a");
    const element = fake(panel.element);
    const title = part(element, "visuals-floor-title");
    expect(title.textContent).toBe("The a");
    expect(fake(panel.body).textContent).toBe("Facts of a");
    expect(element.getAttribute("role")).toBe("dialog");
    expect(element.getAttribute("aria-labelledby")).toBe(title.id);
    expect(part(floor!.element, "visuals-floor-status").textContent).toContain("The a");
    expect(page.activeElement).toBe(element);
    expect(views).toHaveLength(1);
    expect(log).toEqual(["open a"]);
  });

  it("puts the panel and its line in the picture with the camera of the stage", () => {
    start();
    const panel = open("a");
    picture(floor!.content);
    expect(fake(panel.element).style["transform"]).toMatch(/^matrix3d\((-?[\d.e-]+, ){15}-?[\d.e-]+\)$/);
    expect(part(floor!.element, "visuals-floor-lines").children.map((line) => fake(line).getAttribute("d"))).toEqual([expect.stringMatching(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/)]);
    // The camera is in front of the panel and looks away from it.
    picture(floor!.content, -80);
    expect(fake(panel.element).className).toContain("visuals-floor-off");
  });

  it("replaces a panel that is not pinned, and keeps a pinned panel", () => {
    start();
    open("a", 0, true);
    open("b", 10);
    open("c", 20);
    expect(records()).toEqual(["a", "c"]);
    expect(log).toEqual(["open a", "open b", "close b replaced 2", "open c"]);
  });

  it("gives a mark one panel, with the new content", () => {
    start();
    const first = open("a", 0, true);
    const again = floor!.open({ anchor: { record: "a", corners: square(0) }, title: "New", body: [text("One"), text("Two")] });
    expect(again).toBe(first);
    expect(first.pinned).toBe(true);
    expect(fake(first.body).textContent).toBe("OneTwo");
    expect(log).toEqual(["open a"]);
  });

  it("keeps pinned panels off each other, also after a panel becomes taller", () => {
    start();
    const a = open("a", 0, true);
    const b = open("b", 3, true);
    const apart = (): boolean => a.box.x + a.box.w <= b.box.x || b.box.x + b.box.w <= a.box.x || a.box.y + a.box.h <= b.box.y || b.box.y + b.box.h <= a.box.y;
    expect(apart()).toBe(true);
    const before = a.box.h;
    fake(a.element).offsetHeight = 900;
    resized(fake(a.element));
    expect(a.box.h).toBeGreaterThan(before);
    expect(apart()).toBe(true);
  });

  it("closes with Escape: the panel with the focus first, then the last panel that is not pinned", () => {
    start();
    const pinned = open("a", 0, true);
    open("b", 10);
    fake(pinned.body).send("keydown", "Escape");
    expect(records()).toEqual(["b"]);
    root.send("keydown", "Escape");
    expect(records()).toEqual([]);
    expect(log.slice(2)).toEqual(["close a escape 1", "close b escape 0"]);
  });

  it("keeps a pinned panel when Escape comes from the picture", () => {
    start();
    open("a", 0, true);
    root.send("keydown", "Escape");
    expect(records()).toEqual(["a"]);
  });

  it("gives the focus back to the element that had it, also after a panel replaced a panel", () => {
    start();
    const canvas = new FloorElement(page);
    root.append(canvas);
    canvas.focus();
    open("a");
    const second = open("b", 10);
    part(second.element, "visuals-floor-close").send("click");
    expect(page.activeElement).toBe(canvas);
    expect(log.at(-1)).toBe("close b button 0");
  });

  it("has a button that pins a panel", () => {
    start();
    const panel = open("a");
    const pin = part(panel.element, "visuals-floor-pin");
    expect(pin.getAttribute("aria-pressed")).toBe("false");
    pin.send("click");
    expect(panel.pinned).toBe(true);
    expect(pin.getAttribute("aria-pressed")).toBe("true");
    floor!.closeLoose();
    expect(records()).toEqual(["a"]);
  });

  it("gives a panel the width of a narrow picture", () => {
    root.clientWidth = 390;
    start({ width: 500 });
    const panel = open("a");
    expect(fake(panel.element).style["width"]).toBe("366px");
    root.clientWidth = 1280;
    resized(root);
    expect(fake(panel.element).style["width"]).toBe("500px");
  });

  it("stays after a stage disposes its content", () => {
    start();
    open("a", 0, true);
    floor!.content.dispose();
    expect(records()).toEqual(["a"]);
    expect(fake(floor!.element).isConnected).toBe(true);
  });

  it("moves no focus and no camera when the page asks for none", () => {
    start();
    floor!.open({ anchor: { record: "a", corners: square(0) }, title: "A", body: text("a"), focus: false, glide: false });
    expect(page.activeElement).toBeNull();
    expect(views).toHaveLength(0);
  });

  it("follows its mark", () => {
    start();
    const panel = open("a");
    const before = panel.box;
    panel.anchor(square(1));
    expect(panel.box).toEqual(before);
    panel.anchor([{ x: before.x, y: 0, z: before.y }, { x: before.x + 1, y: 0, z: before.y + 1 }]);
    expect(panel.box).not.toEqual(before);
  });

  it("hides a panel before the first picture, and gives it the focus when it shows", () => {
    start();
    const panel = open("a");
    const element = fake(panel.element);
    const focus = vi.spyOn(element, "focus");
    expect(element.className).toContain("visuals-floor-off");
    picture(floor!.content);
    expect(element.className).not.toContain("visuals-floor-off");
    expect(focus).toHaveBeenCalledTimes(1);
    // The panel takes the focus one time only.
    picture(floor!.content);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("leaves no node of a panel and no line after a close", () => {
    start();
    const panel = open("a");
    const lines = part(floor!.element, "visuals-floor-lines");
    expect(fake(floor!.element).children).toContain(fake(panel.element));
    expect(lines.children).toHaveLength(1);
    panel.close();
    expect(fake(floor!.element).children).not.toContain(fake(panel.element));
    expect(lines.children).toHaveLength(0);
  });

  it("does nothing for the key Escape after dispose", () => {
    const add = vi.spyOn(root, "addEventListener");
    const remove = vi.spyOn(root, "removeEventListener");
    start();
    open("a");
    const onKey = add.mock.calls.find(([type]) => type === "keydown")?.[1];
    expect(onKey).toBeDefined();
    floor!.dispose();
    expect(remove.mock.calls.some(([type, listener]) => type === "keydown" && listener === onKey)).toBe(true);
    const before = log.length;
    root.send("keydown", "Escape");
    expect(log).toHaveLength(before);
    expect(root.children).not.toContain(fake(floor!.element));
  });
});

/** The marks of the tests of the pins and of the state: some are near each other, so their panels do not all get the same side. */
const MARKS: Readonly<Record<string, number>> = { a: 0, b: 3, c: 8, d: 11, e: 15, f: 40 };
const detailsOf = (record: string): FloorPanelOptions | undefined =>
  MARKS[record] === undefined ? undefined : { anchor: { record, corners: square(MARKS[record]) }, title: `The ${record}`, body: text(`Facts of ${record}`), width: 200 + 40 * Object.keys(MARKS).indexOf(record) };

describe("the far line", () => {
  /** A camera that is near the panel of a mark at 0, and a camera that is far from it. Each of them looks at the panel. */
  const near = (): void => picture(floor!.content, 12, 14, 5);
  const far = (): void => picture(floor!.content, 12, 100, 5);

  const className = (panel: { readonly element: HTMLElement }): string => fake(panel.element).className;

  it("takes the place of the content when the camera is far, and the content comes back", () => {
    start();
    const panel = floor!.open({ anchor: { record: "a", corners: square(0) }, title: "The a", body: text("Facts"), far: "71 %" });
    const line = part(panel.element, "visuals-floor-read");
    near();
    expect([panel.far, line.hidden]).toEqual([false, true]);
    const { box } = panel;
    far();
    expect([panel.far, line.hidden]).toEqual([true, false]);
    expect(className(panel)).toContain("visuals-floor-far");
    expect(line.textContent).toBe("The a 71 %");
    // The content is still there, so the size and the place of the panel do not change.
    expect(fake(panel.body).textContent).toBe("Facts");
    expect(panel.box).toEqual(box);
    near();
    expect([panel.far, line.hidden]).toEqual([false, true]);
    expect(className(panel)).not.toContain("visuals-floor-far");
  });

  it("is a button that brings the camera to the panel", () => {
    start();
    const panel = open("a");
    far();
    views.length = 0;
    part(panel.element, "visuals-floor-read").send("click");
    expect(views).toHaveLength(1);
  });

  it("moves the focus from a control that it hides to the panel", () => {
    start();
    const panel = open("a");
    near();
    part(panel.element, "visuals-floor-pin").focus();
    far();
    expect(page.activeElement).toBe(fake(panel.element));
    const line = part(panel.element, "visuals-floor-read");
    line.focus();
    far();
    expect(page.activeElement).toBe(line);
    near();
    expect(page.activeElement).toBe(fake(panel.element));
  });

  it("has the limit of the page, and 0 keeps each content", () => {
    start({ farHeight: 0 });
    const panel = open("a");
    far();
    expect(panel.far).toBe(false);
  });

  it("has the first value of a sheet, until a page gives a different value", () => {
    start();
    const line = (): string => part(floor!.panels[0]!.element, "visuals-floor-read").textContent;
    const panel = floor!.open({ anchor: { record: "a", corners: square(0) }, title: "A", body: [text("x"), { rows: [{ label: "Memory", value: 71, unit: "%" }, { label: "Disk", value: 4 }] }] });
    expect(line()).toBe("A 71 %");
    panel.fill("A", { rows: [{ label: "Memory", value: 72, unit: "%" }] });
    expect(line()).toBe("A 72 %");
    panel.fill("A", { rows: [{ label: "Memory", value: 72, unit: "%" }] }, "full");
    expect(line()).toBe("A full");
    panel.fill("A", text("x"));
    expect(line()).toBe("A ");
  });
});

describe("a sheet", () => {
  it("shows its rows as a list of names and values", () => {
    start();
    const panel = floor!.open({
      anchor: { record: "a", corners: square(0) },
      title: "A",
      body: { rows: [{ label: "Memory", value: 108, unit: "GB", tone: "warn" }, { label: "Name", value: "<b>x</b>" }, { label: "Load", value: 0, tone: "none" }] },
    });
    const rows = fake(panel.body).all("visuals-floor-row").map(fake);
    expect(rows.map((row) => row.textContent)).toEqual(["Memory108 GB", "Name<b>x</b>", "Load0"]);
    expect(rows.map((row) => row.dataset["tone"])).toEqual(["warn", "none", "none"]);
    expect(rows.map((row) => row.all("visuals-floor-sign").map((sign) => sign.getAttribute("aria-label")))).toEqual([["Warning"], [], []]);
  });

  it("does not read a table of the page as a sheet", () => {
    start();
    const table = Object.assign(text("A table"), { rows: [] });
    expect(fake(open("a").body).textContent).toBe("Facts of a");
    floor!.panels[0]!.fill("A", table);
    expect(fake(floor!.panels[0]!.body).children).toEqual([table]);
  });
});

describe("the limit of the pins", () => {
  const limit = (maxPinned?: number): FloorPanels =>
    start({ maxPinned, onPin: (panel) => void log.push(`pin ${panel.record} ${String(panel.pinned)}`), onPinLimit: (closed, by) => void log.push(`limit ${closed.record} by ${by.record}`) });

  it("closes the panel with the oldest pin, and tells which one", () => {
    limit();
    for (const record of ["a", "b", "c", "d"]) open(record, MARKS[record], true);
    // The pin of `a` is now newer than the pin of `b`. A second pin of `c` changes nothing.
    floor!.panelOf("a")!.pin(false);
    floor!.panelOf("a")!.pin(true);
    floor!.panelOf("c")!.pin(true);
    expect(records()).toHaveLength(FLOOR_PINS);
    log.length = 0;
    open("e", 15, true);
    expect(log).toEqual(["close b replaced 4", "limit b by e", "open e"]);
    expect(records()).toEqual(["a", "c", "d", "e"]);
    const status = part(floor!.element, "visuals-floor-status").textContent;
    expect(status).toContain("The b: the panel is closed");
    expect(status).toContain("The e: the panel is open");
  });

  it("works for the button of a panel, and a closed panel does not count", () => {
    limit(1);
    const first = open("a", 0, true);
    const second = open("b", 3);
    log.length = 0;
    part(second.element, "visuals-floor-pin").send("click");
    expect(log).toEqual(["close a replaced 1", "limit a by b", "pin b true"]);
    first.pin(true);
    expect(records()).toEqual(["b"]);
  });

  it("gives the focus of the closed panel to the new panel, and then back to the first element", () => {
    limit(1);
    const canvas = new FloorElement(page);
    root.append(canvas);
    canvas.focus();
    const first = open("a", 0, true);
    picture(floor!.content);
    part(first.element, "visuals-floor-pin").focus();
    const second = open("b", 3);
    part(first.element, "visuals-floor-pin").focus();
    second.pin(true);
    expect(page.activeElement).toBe(fake(second.element));
    second.close();
    expect(page.activeElement).toBe(canvas);
  });

  it("is never more than the option, for each sequence of actions", () => {
    const record = fc.constantFrom(...Object.keys(MARKS));
    const action = fc.oneof(
      { weight: 3, arbitrary: fc.record({ type: fc.constant("open" as const), record, pinned: fc.option(fc.boolean(), { nil: undefined }) }) },
      { weight: 3, arbitrary: fc.record({ type: fc.constant("pin" as const), record, pinned: fc.boolean() }) },
      fc.record({ type: fc.constant("close" as const), record }),
      fc.record({ type: fc.constant("restore" as const), pins: fc.uniqueArray(record) }),
    );
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), fc.array(action, { maxLength: 30 }), (maxPinned, actions) => {
        const closed: string[] = [];
        start({ maxPinned, details: detailsOf, onPinLimit: (panel) => void closed.push(panel.record) });
        // The model: the records of the pins, from the oldest pin to the newest pin.
        let model: string[] = [];
        const expected: string[] = [];
        const put = (name: string, on: boolean): void => {
          if (!on) model = model.filter((one) => one !== name);
          else if (!model.includes(name)) model.push(name);
          if (model.length > maxPinned) expected.push(model.shift()!);
        };
        for (const one of actions) {
          if (one.type === "restore") {
            floor!.restore(one.pins.map((id) => ({ id, pinned: true })));
            model = one.pins.slice(-maxPinned);
          } else {
            const panel = floor!.panelOf(one.record);
            if (one.type === "open") {
              floor!.open({ ...detailsOf(one.record)!, pinned: one.pinned });
              if (panel === undefined || one.pinned !== undefined) put(one.record, one.pinned ?? false);
            } else if (one.type === "close") {
              panel?.close();
              put(one.record, false);
            } else if (panel !== undefined) {
              panel.pin(one.pinned);
              put(one.record, one.pinned);
            }
          }
          const pinned = floor!.panels.filter((each) => each.pinned);
          expect(pinned.length).toBeLessThanOrEqual(maxPinned);
          expect(floor!.state().flatMap((each) => (each.pinned ? [each.id] : []))).toEqual(model);
          expect(closed).toEqual(expected);
        }
        floor!.dispose();
      }),
      { seed: seedOf("floor/pins"), numRuns: 200 },
    );
  });
});

describe("state and restore", () => {
  it("gives the open panels as plain JSON", () => {
    start();
    const panel = open("a", 0, true);
    fake(panel.body).scrollTop = 40.4;
    open("b", 3);
    const state = floor!.state();
    expect(state).toEqual([{ id: "a", side: panel.side, pinned: true, scroll: 40 }, { id: "b", side: expect.any(String), pinned: false, scroll: 0 }]);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it("opens the panels again with no move of the focus and of the camera", () => {
    start({ details: detailsOf });
    floor!.restore([{ id: "a", side: "right", pinned: true, scroll: 40 }, { id: "b", side: "below", pinned: false, scroll: 0 }]);
    expect(records()).toEqual(["a", "b"]);
    expect(floor!.panels.map((panel) => panel.side)).toEqual(["right", "below"]);
    expect(fake(floor!.panels[0]!.body).scrollTop).toBe(40);
    expect(fake(floor!.panels[0]!.body).textContent).toBe("Facts of a");
    expect(log).toEqual(["open a", "open b"]);
    expect(page.activeElement).toBeNull();
    expect(views).toHaveLength(0);
  });

  it("ignores an id with no mark, and opens nothing with no details", () => {
    start({ details: (record) => (record === "empty" ? { ...detailsOf("a")!, anchor: { record, corners: [] } } : detailsOf(record)) });
    floor!.restore([{ id: "gone", side: "below", pinned: true, scroll: 0 }, { id: "empty" }, { id: "c", side: "below", pinned: true, scroll: 0 }]);
    expect(records()).toEqual(["c"]);
    floor!.dispose();
    start();
    floor!.restore([{ id: "a" }]);
    expect(records()).toEqual([]);
  });

  it("changes nothing for a value that is not a list, and closes each panel for an empty list", () => {
    start({ details: detailsOf });
    open("a", 0, true);
    floor!.restore(undefined);
    floor!.restore("a");
    expect(records()).toEqual(["a"]);
    floor!.restore([]);
    expect(records()).toEqual([]);
    expect(log.at(-1)).toBe("close a call 0");
  });

  it("keeps the element and the content of an open panel", () => {
    start({ details: detailsOf });
    const panel = open("a", 0, true);
    fake(panel.body).textContent = "Changed";
    floor!.restore([{ id: "a", side: "left", pinned: false, scroll: 3 }]);
    expect(floor!.panelOf("a")).toBe(panel);
    expect(fake(panel.body).textContent).toBe("Changed");
    expect([panel.side, panel.pinned, fake(panel.body).scrollTop]).toEqual(["left", false, 3]);
  });

  it("keeps the newest pins when the value has too many", () => {
    start({ details: detailsOf, maxPinned: 2 });
    floor!.restore(["a", "b", "c"].map((id) => ({ id, pinned: true })));
    expect(records()).toEqual(["b", "c"]);
  });

  it("keeps the side and the scroll while the picture has no size", () => {
    start({ details: (record) => ({ ...detailsOf(record)!, width: 0 }) });
    const state = [{ id: "a", side: "left", pinned: true, scroll: 12 }] as const;
    floor!.restore(state);
    expect(floor!.state()).toEqual(state);
    const element = fake(floor!.panels[0]!.element);
    element.style["width"] = "300px";
    resized(element);
    expect(floor!.panels[0]!.side).toBe("left");
    expect(fake(floor!.panels[0]!.body).scrollTop).toBe(12);
    expect(floor!.state()).toEqual(state);
  });

  it("gives the same state after restore, in a new layer and in the same layer", () => {
    const step = fc.record({ id: fc.constantFrom(...Object.keys(MARKS)), pinned: fc.boolean(), scroll: fc.nat({ max: 400 }), height: fc.integer({ min: 60, max: 700 }) });
    fc.assert(
      fc.property(fc.array(step, { maxLength: 12 }), fc.array(step, { maxLength: 6 }), (steps, more) => {
        start({ details: detailsOf });
        const play = (each: typeof steps): void => {
          for (const { id, pinned, scroll, height } of each) {
            const panel = floor!.open({ ...detailsOf(id)!, pinned });
            fake(panel.element).offsetHeight = height;
            resized(fake(panel.element));
            fake(panel.body).scrollTop = scroll;
          }
        };
        play(steps);
        const state = floor!.state();
        play(more);
        floor!.restore(state);
        expect(floor!.state()).toEqual(state);
        const elements = floor!.panels.map((panel) => panel.element);
        floor!.restore(floor!.state());
        expect(floor!.panels.map((panel) => panel.element)).toEqual(elements);
        floor!.dispose();
        start({ details: detailsOf });
        floor!.restore(JSON.parse(JSON.stringify(state)));
        expect(floor!.state()).toEqual(state);
        floor!.dispose();
      }),
      { seed: seedOf("floor/restore"), numRuns: 200 },
    );
  });
});

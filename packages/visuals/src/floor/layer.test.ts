import { PerspectiveCamera } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Point3 } from "@mark1russell7/layout-contract";
import { FakeElement } from "../../test/fake-page.ts";
import type { StageView } from "../extent.ts";
import { createFloorPanels, type FloorCloseCause, type FloorPanels, type FloorPanelsOptions } from "./layer.ts";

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
  readonly style: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  id = "";
  override clientWidth = 1280;
  offsetHeight = 200;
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
function picture(content: FloorPanels["content"], z = 30): void {
  const camera = new PerspectiveCamera(32, 4, 0.1, 500);
  camera.position.set(0, 30, z);
  camera.lookAt(0, 0, z - 30);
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

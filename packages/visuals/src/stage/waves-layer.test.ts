import { PerspectiveCamera, Raycaster } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import type { WaveSignal } from "../charts/waves-model.ts";
import type { StageFrame } from "./stage.ts";
import { createStageWaves, type StageWaves, type StageWavesOptions } from "./waves-layer.ts";

type Entry = { readonly target: FakeElement; readonly borderBoxSize: readonly { readonly inlineSize: number; readonly blockSize: number }[] };

/** The observers of the size of an element that are in use. */
const observers = new Set<FakeObserver>();

class FakeObserver {
  readonly targets: FakeElement[] = [];
  readonly report: (entries: readonly Entry[]) => void;
  constructor(report: (entries: readonly Entry[]) => void) {
    this.report = report;
    observers.add(this);
  }
  observe(target: FakeElement): void {
    this.targets.push(target);
  }
  disconnect(): void {
    observers.delete(this);
  }
}

/** This function gives each stack a size, as a browser does. */
const measure = (): void => {
  for (const observer of observers) observer.report(observer.targets.map((target) => ({ target, borderBoxSize: [{ inlineSize: 120, blockSize: 40 }] })));
};

/** The CSS pixels of one unit of the world at the plane of the marks. */
const UNIT = 200 / (10 * Math.tan((25 * Math.PI) / 180));

/** This function makes a picture of 800 by 400 pixels from a camera that looks along the axis `z`. */
function frameAt(x = 0): StageFrame {
  const camera = new PerspectiveCamera(50, 2, 0.1, 100);
  camera.position.set(x, 0, 10);
  camera.lookAt(x, 0, 0);
  return { camera, seconds: 0, settle: false, height: 400, fieldOfView: 50 };
}

const signal = (name: string, ...values: number[]): WaveSignal => ({ name, unit: "%", points: values.map((value, time) => ({ time, value })), limit: { near: 70, over: 90 } });
const quiet: StageWaves = { record: "a", at: { x: -2, y: 0, z: 0 }, signals: [signal("Memory", 30, 31), signal("Disk", 60, 72), signal("Load", 20, 95)], clear: 10 };
const calm: StageWaves = { record: "b", at: { x: 2, y: 0, z: 0 }, signals: [signal("Load", 10, 12)] };

function start(options: Partial<StageWavesOptions> = {}) {
  const host = fakeHost();
  const warnings: string[] = [];
  const content = createStageWaves(host as unknown as HTMLElement, { marks: [quiet, calm], logger: { warn: (_message, attributes) => void warnings.push(Object.values(attributes).join(" ")) }, ...options });
  const stacks = host.all("visuals-stage-stack");
  const off = (element: FakeElement): boolean => element.getAttribute("class")!.split(" ").includes("visuals-stage-off");
  const values = (stack: FakeElement): string[] => stack.all("visuals-stage-value").map((value) => value.textContent);
  return { host, content, stacks, off, values, warnings, groups: host.all("visuals-stage-group") };
}

beforeEach(() => void vi.stubGlobal("ResizeObserver", FakeObserver));
afterEach(() => {
  vi.unstubAllGlobals();
  observers.clear();
});

describe("createStageWaves", () => {
  it("shows the worst signals of each mark first, and not more than the page asks for", () => {
    const { stacks, values, host } = start();
    expect(stacks.map(values)).toEqual([["95%", "72%"], ["12%"]]);
    expect(stacks.map((stack) => stack.getAttribute("data-level"))).toEqual(["over", "ok"]);
    expect(host.all("visuals-wave").map((svg) => svg.getAttribute("viewBox"))).toEqual(["0 0 84 16", "0 0 84 16", "0 0 84 16"]);
    expect(start({ most: 1, width: 40, height: 10 }).stacks.map(values)).toEqual([["95%"], ["12%"]]);
  });

  it("puts each stack above its mark, and moves it with the camera", () => {
    const { content, stacks, off } = start();
    measure();
    content.step?.(frameAt());
    const left = Math.round(400 - 2 * UNIT - 60);
    // The mark has a radius of 10 pixels, and the space between the mark and the stack is 4 pixels.
    expect(stacks[0]!.style["transform"]).toBe(`translate(${String(left)}px, ${String(200 - 10 - 4 - 40)}px)`);
    expect(stacks.map(off)).toEqual([false, false]);
    content.step?.(frameAt(1));
    expect(stacks[0]!.style["transform"]).toBe(`translate(${String(Math.round(400 - 3 * UNIT - 60))}px, 146px)`);
  });

  it("gives the place to the worst mark when two stacks have one place", () => {
    const at = { x: 0, y: 0, z: 0 };
    const { content, stacks, off } = start({ marks: [{ ...calm, at }, { ...quiet, at, clear: undefined }], sides: ["above"] });
    measure();
    content.step?.(frameAt());
    expect(stacks.map(off)).toEqual([true, false]);
  });

  it("has a circle around the marks of a group, with its name and its worst level", () => {
    const { content, groups, off, host } = start({ groups: [{ name: "Cluster", records: ["a", "b"] }, { name: "Empty", records: ["x"] }], pad: 20 });
    content.step?.(frameAt());
    const [cluster, empty] = groups;
    const radius = 2 * UNIT + 20;
    expect([cluster!.style["width"], cluster!.style["height"], cluster!.style["transform"]]).toEqual([
      `${String(Math.round(2 * radius))}px`,
      `${String(Math.round(2 * radius))}px`,
      `translate(${String(Math.round(400 - radius))}px, ${String(Math.round(200 - radius))}px)`,
    ]);
    expect([cluster!.getAttribute("data-level"), host.all("visuals-stage-title")[0]!.textContent]).toEqual(["over", "Cluster"]);
    expect([off(cluster!), off(empty!)]).toEqual([false, true]);
  });

  it("removes a mark that the camera does not see", () => {
    const { content, stacks, off } = start({ visible: (at) => at.x > 0 });
    measure();
    content.step?.(frameAt());
    expect(stacks.map(off)).toEqual([true, false]);
  });

  it("shows new signals at the same places, and a mark with no new signal keeps its waves", () => {
    const { content, stacks, values, groups } = start({ groups: [{ name: "Cluster", records: ["a", "b"] }] });
    measure();
    content.step?.(frameAt());
    content.setSignals(new Map([["a", [signal("Load", 20, 15)]]]));
    expect(stacks.map(values)).toEqual([["15%"], ["12%"]]);
    expect(groups[0]!.getAttribute("data-level")).toBe("ok");
  });

  it("logs a signal with a fault, and shows the other marks", () => {
    const { stacks, values, warnings } = start({ marks: [{ ...quiet, signals: [signal("Load", Number.NaN)] }, calm] });
    expect(stacks.map(values)).toEqual([[], ["12%"]]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("a.signals[0].points[0].value");
  });

  it("shows a mark with no reading, with no value of its own", () => {
    const { stacks, values } = start({ marks: [{ ...calm, signals: [signal("Load")] }] });
    expect([values(stacks[0]!), stacks[0]!.getAttribute("data-level")]).toEqual([["–"], "unknown"]);
  });

  it("has the records and the points of its marks, no object and no pick, and shows a highlight", () => {
    const { content, stacks } = start();
    expect([content.has("a"), content.has("x"), content.objects, content.pick(new Raycaster()), content.extent.center]).toEqual([true, false, [], undefined, { x: 0, y: 0, z: 0 }]);
    content.paint({ sky: "#fff", ground: "#888" }, (record) => (record === "b" ? 2 : 0));
    expect(stacks.map((stack) => stack.getAttribute("data-highlight"))).toEqual([null, "2"]);
    expect(content.step?.(frameAt())).toBe(false);
  });

  it("is hidden from a screen reader, and leaves the page after dispose", () => {
    const { content, host } = start();
    expect(host.all("visuals-stage-waves")[0]!.getAttribute("aria-hidden")).toBe("true");
    content.dispose();
    expect([host.children, observers.size]).toEqual([[], 0]);
  });
});

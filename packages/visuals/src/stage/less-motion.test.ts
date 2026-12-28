import { afterEach, describe, expect, it, vi } from "vitest";
import { fitView } from "../extent.ts";
import { MOVE_TIME } from "../motion.ts";
import { createStage, type Stage, type StageContent } from "./stage.ts";

/** The controls that the stage made, so a test reads their damping and gives them a drag. */
const made = vi.hoisted((): { enableDamping?: boolean; drag: number; dispatchEvent: (event: Event) => boolean }[] => []);

// Node has no WebGL and no page, so the renderer and the controls are stand-ins. The stage and its loop are the true code.
vi.mock("three", async (load) => ({
  ...(await load<typeof import("three")>()),
  WebGLRenderer: class {
    setClearColor(): void {}
    setPixelRatio(): void {}
    setSize(): void {}
    render(): void {}
    dispose(): void {}
    forceContextLoss(): void {}
  },
}));
vi.mock("three/addons/controls/OrbitControls.js", async () => {
  const { Vector3 } = await vi.importActual<typeof import("three")>("three");
  return {
    OrbitControls: class extends EventTarget {
      readonly target = new Vector3();
      enableDamping?: boolean;
      /** The turn that a drag gave and that the camera did not make yet, in meters. */
      drag = 0;
      readonly object: { readonly position: { x: number } };
      constructor(object: { readonly position: { x: number } }) {
        super();
        this.object = object;
        made.push(this);
      }
      // As the true controls: an update with damping uses a part of the turn, and an update with no damping uses all of it.
      update = (): boolean => {
        const turn = this.enableDamping === true ? this.drag * 0.14 : this.drag;
        this.drag = this.enableDamping === true ? this.drag - turn : 0;
        this.object.position.x += turn;
        return turn !== 0;
      };
      dispose(): void {}
    },
  };
});

afterEach(() => {
  made.length = 0;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** This function makes a stage on a stand-in page for a person who asks for less motion, or for a person who does not. */
function openStage(first: boolean): { readonly stage: Stage<string>; readonly ask: (less: boolean) => void; readonly settles: readonly boolean[]; readonly frame: (now: number) => void } {
  let less = first;
  const frames: ((now: number) => void)[] = [];
  const now = vi.spyOn(performance, "now").mockReturnValue(0);
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: less && query === "(prefers-reduced-motion: reduce)" }));
  vi.stubGlobal("requestAnimationFrame", (next: (now: number) => void) => frames.push(next));
  vi.stubGlobal("cancelAnimationFrame", () => frames.splice(0));
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  const canvas = Object.assign(new EventTarget(), { style: {}, tabIndex: 0, setAttribute: () => undefined, getContext: () => ({}), remove: () => undefined });
  const container = { ownerDocument: { createElement: () => canvas }, append: () => undefined, clientWidth: 400, clientHeight: 300 } as unknown as HTMLElement;
  const settles: boolean[] = [];
  const content: StageContent<string> = {
    objects: [],
    extent: { center: { x: 0, y: 0, z: 0 }, corners: [{ x: 1, y: 1, z: 1 }] },
    has: () => false,
    pick: () => undefined,
    paint: () => undefined,
    // The content continues to move, so the loop asks for each next picture.
    step: ({ settle }) => settles.push(settle) > 0,
    dispose: () => undefined,
  };
  const views = { home: fitView({ polar: 0.9, azimuth: 0.6 }), top: fitView({ polar: 0.2, azimuth: 0.6 }) };
  const stage = createStage(container, { content, theme: { sky: "#ffffff", ground: "#808080" }, label: "A test stage", views, home: "home" });
  if (stage === undefined) throw new Error("the stand-in page has no stage");
  return {
    stage,
    ask: (next) => {
      less = next;
    },
    settles,
    frame: (time) => {
      now.mockReturnValue(time);
      frames.shift()?.(time);
    },
  };
}

describe("a stage for a person who asks for less motion", () => {
  it("goes to a view with no move, and with no turn after a drag", () => {
    const { stage } = openStage(true);
    expect(made.map((controls) => controls.enableDamping)).toEqual([false]);
    expect(stage.place().polar).toBeCloseTo(0.9);
    stage.setView("top");
    // There is no picture yet, and the camera is at the view.
    expect(stage.place().polar).toBeCloseTo(0.2);
    stage.dispose();
  });

  it("gives each step of the content as its end, so no part of the content moves", () => {
    const { stage, settles, frame } = openStage(true);
    for (const time of [16, 32, 48]) frame(time);
    expect(settles).toEqual([true, true, true]);
    stage.dispose();
  });

  it("follows a change of the choice while the page is open: the turn after a drag stops where it is", () => {
    const { stage, ask, frame } = openStage(false);
    frame(16);
    const controls = made[0]!;
    controls.drag = 1;
    frame(32);
    const turned = stage.place();
    expect(controls.drag).toBeCloseTo(0.86);
    ask(true);
    frame(48);
    expect(controls.enableDamping).toBe(false);
    expect(stage.place().azimuth).toBeCloseTo(turned.azimuth);
    expect(stage.place().distance).toBeCloseTo(turned.distance);
    ask(false);
    frame(64);
    expect(controls.enableDamping).toBe(true);
    stage.dispose();
  });

  it("follows a change at the start of a drag, when the stage makes no picture", () => {
    const { stage, ask } = openStage(false);
    const controls = made[0]!;
    ask(true);
    expect(controls.enableDamping).toBe(true);
    controls.dispatchEvent(new Event("start"));
    expect(controls.enableDamping).toBe(false);
    stage.dispose();
  });

  it("ends a move between two views at the next picture after the person asks for less motion", () => {
    const { stage, ask, frame } = openStage(false);
    frame(16);
    stage.setView("top");
    frame(16 + MOVE_TIME / 4);
    expect(stage.place().polar).toBeGreaterThan(0.25);
    ask(true);
    frame(32 + MOVE_TIME / 4);
    expect(stage.place().polar).toBeCloseTo(0.2);
    stage.dispose();
  });

  it("moves for a person who does not ask for less motion", () => {
    const { stage, settles, frame } = openStage(false);
    expect(made.map((controls) => controls.enableDamping)).toEqual([true]);
    frame(16);
    stage.setView("top");
    expect(stage.place().polar).toBeCloseTo(0.9);
    frame(16 + MOVE_TIME / 2);
    expect(stage.place().polar).toBeGreaterThan(0.25);
    expect(stage.place().polar).toBeLessThan(0.85);
    frame(16 + MOVE_TIME);
    expect(stage.place().polar).toBeCloseTo(0.2);
    // Only the first picture of a content is its end.
    expect(settles).toEqual([true, false, false]);
    stage.dispose();
  });
});

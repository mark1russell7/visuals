import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fitView } from "../extent.ts";
import { STAGE_BUDGET, type StageBudget } from "./frame-budget.ts";
import { createStage, type StageContent } from "./stage.ts";
import { STAGE_METRICS, type StageTelemetry } from "./telemetry.ts";

/** The count of pixels of each picture, in the sequence of the pictures. */
const pictures = vi.hoisted((): number[] => []);

// Node has no WebGL and no page, so the renderer and the controls are stand-ins. The stage, its loop and its budget are the true code.
vi.mock("three", async (load) => ({
  ...(await load<typeof import("three")>()),
  WebGLRenderer: class {
    #ratio = 1;
    setClearColor(): void {}
    setPixelRatio(ratio: number): void {
      this.#ratio = ratio;
    }
    setSize(): void {}
    render(): void {
      pictures.push(this.#ratio);
    }
    dispose(): void {}
    forceContextLoss(): void {}
  },
}));
vi.mock("three/addons/controls/OrbitControls.js", async () => {
  const { Vector3 } = await vi.importActual<typeof import("three")>("three");
  return {
    OrbitControls: class {
      readonly target = new Vector3();
      update = (): boolean => false;
      addEventListener(): void {}
      dispose(): void {}
    },
  };
});

/** The changes that the budget recorded. The timers of this test are stand-ins, so its meter is a stand-in too. */
const changes: unknown[] = [];
const telemetry: StageTelemetry = {
  kind: "capacity",
  meter: {
    createCounter: (name) => ({ add: (_count, attributes) => void (name === STAGE_METRICS.quality && changes.push(attributes)) }),
    createHistogram: () => ({ record: () => undefined }),
  },
};
const changeOf = (change: string): object => ({ "visuals.stage.kind": "capacity", "visuals.stage.quality.change": change });

beforeEach(() => void vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
afterEach(() => {
  pictures.length = 0;
  changes.length = 0;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** This function makes a stage with a content that moves while `state.moves` is true. Each picture takes `state.time` milliseconds. */
function openStage(budget?: StageBudget) {
  const frames: ((now: number) => void)[] = [];
  const sizes: (() => void)[] = [];
  const state = { moves: true, time: 50 };
  let now = 1000;
  vi.stubGlobal("devicePixelRatio", 2);
  vi.stubGlobal("requestAnimationFrame", (next: (now: number) => void) => frames.push(next));
  vi.stubGlobal("cancelAnimationFrame", () => frames.splice(0));
  vi.stubGlobal("ResizeObserver", class {
    constructor(report: () => void) {
      sizes.push(report);
    }
    observe(): void {}
    disconnect(): void {}
  });
  const canvas = Object.assign(new EventTarget(), { style: {}, tabIndex: 0, setAttribute: () => undefined, getContext: () => ({}), remove: () => undefined });
  const container = { ownerDocument: { createElement: () => canvas }, append: () => undefined, clientWidth: 400, clientHeight: 300 } as unknown as HTMLElement;
  const contentOf = (): StageContent<string> => ({ objects: [], extent: { center: { x: 0, y: 0, z: 0 }, corners: [{ x: 1, y: 1, z: 1 }] }, has: () => false, pick: () => undefined, paint: () => undefined, step: () => state.moves, dispose: () => undefined });
  const stage = createStage(container, { content: contentOf(), theme: { sky: "#ffffff", ground: "#808080" }, label: "A test stage", views: { home: fitView({ polar: 0.9, azimuth: 0.6 }) }, home: "home", telemetry, budget });
  if (stage === undefined) throw new Error("the stand-in page has no stage");
  /** This function makes pictures until the stage asks for no more, or until the count. */
  const play = (count: number): void => {
    for (let at = 0; at < count && frames.length > 0; at += 1) frames.shift()!((now += state.time));
  };
  return { stage, state, play, contentOf, resize: () => sizes.forEach((report) => report()), waiting: () => frames.length };
}

describe("a stage with a budget", () => {
  it("gives a slow motion fewer pixels, and the picture after it all the pixels", () => {
    const { stage, state, play } = openStage({});
    play(40);
    expect([pictures[0], pictures[1], pictures.at(-1)]).toEqual([2, 2, 1]);
    state.moves = false;
    play(1);
    const count = pictures.length;
    vi.advanceTimersByTime(STAGE_BUDGET.rest - 1);
    play(5);
    expect(pictures).toHaveLength(count);
    vi.advanceTimersByTime(1);
    play(5);
    expect(pictures.slice(count)).toEqual([2]);
    expect(changes).toEqual([changeOf("lower"), changeOf("lower")]);
    stage.dispose();
  });

  it("goes back to all the pixels when fewer pixels do not help, and records it", () => {
    const { stage, play } = openStage({});
    // Each picture takes 50 ms, with each count of pixels.
    play(200);
    expect(pictures.slice(-150)).toEqual(Array.from({ length: 150 }, () => 2));
    expect(changes).toEqual(["lower", "lower", "held"].map(changeOf));
    stage.dispose();
  });

  it("keeps the pixels of a single picture between two motions, so a highlight does not flicker", () => {
    const { stage, state, play } = openStage({});
    play(40);
    state.moves = false;
    play(1);
    vi.advanceTimersByTime(STAGE_BUDGET.rest);
    play(1);
    const count = pictures.length;
    for (let at = 0; at < 5; at += 1) {
      stage.refresh();
      play(1);
      vi.advanceTimersByTime(1000);
    }
    expect(pictures.slice(count)).toEqual([2, 2, 2, 2, 2]);
    // The next motion starts with the count that the budget found.
    state.moves = true;
    stage.refresh();
    play(3);
    expect(pictures.slice(-3)).toEqual([2, 1, 1]);
    stage.dispose();
  });

  it("does not make the sharp picture during a motion that starts before it", () => {
    const { stage, state, play } = openStage({});
    play(40);
    state.moves = false;
    play(1);
    vi.advanceTimersByTime(100);
    state.moves = true;
    stage.refresh();
    play(2);
    vi.advanceTimersByTime(1000);
    play(2);
    expect(pictures.slice(-4)).toEqual([1, 1, 1, 1]);
    stage.dispose();
  });

  it("starts again with all the pixels for a new size and for a new content", () => {
    const { stage, play, resize, contentOf } = openStage({});
    for (const change of [resize, () => stage.setContent(contentOf())]) {
      play(40);
      expect(pictures.at(-1)).toBe(1);
      change();
      play(1);
      expect(pictures.at(-1)).toBe(2);
    }
    stage.dispose();
  });

  it("makes no picture after dispose", () => {
    const { stage, state, play, waiting } = openStage({});
    play(40);
    state.moves = false;
    play(1);
    expect(vi.getTimerCount()).toBe(1);
    stage.dispose();
    expect([vi.getTimerCount(), waiting()]).toEqual([0, 0]);
  });

  it("keeps all the pixels with no budget", () => {
    const { stage, play } = openStage();
    play(200);
    expect(new Set(pictures)).toEqual(new Set([2]));
    expect(changes).toEqual([]);
    stage.dispose();
  });
});

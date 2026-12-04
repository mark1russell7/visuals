import { afterEach, describe, expect, it, vi } from "vitest";
import { FIRST_STEP, LONGEST_STEP, ON_SCREEN_MARGIN, frameLoop, watchOnScreen } from "./loop.ts";

/** The pictures that the loop asked the browser for. The tests have no browser, so they make each picture. */
interface Frames {
  /** This function gives the count of the pictures that the loop waits for. */
  waiting(): number;
  /** This function makes the pictures that the loop waits for, at a time in milliseconds. */
  run(now: number): void;
  /** This function gives the callback of the picture that the loop waits for. */
  callback(): FrameRequestCallback | undefined;
}

/** This function replaces the frame functions of the browser. */
function fakeFrames(): Frames {
  const queued = new Map<number, FrameRequestCallback>();
  let next = 1;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
    queued.set(next, callback);
    next += 1;
    return next - 1;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number): void => void queued.delete(id));
  return {
    waiting: () => queued.size,
    run(now: number): void {
      const callbacks = [...queued.values()];
      queued.clear();
      for (const callback of callbacks) callback(now);
    },
    callback: () => [...queued.values()][0],
  };
}

/** The part of an entry of an observer that the watch uses. */
interface Report {
  readonly isIntersecting: boolean;
}

/** An observer that the test gives its reports to. The tests have no browser. */
class FakeObserver {
  static made: FakeObserver[] = [];
  readonly report: (entries: readonly Report[]) => void;
  readonly margin: string | undefined;
  readonly watched: unknown[] = [];
  disconnected = false;

  constructor(report: (entries: readonly Report[]) => void, options?: { readonly rootMargin?: string }) {
    this.report = report;
    this.margin = options?.rootMargin;
    FakeObserver.made.push(this);
  }

  observe(element: unknown): void {
    this.watched.push(element);
  }

  disconnect(): void {
    this.disconnected = true;
  }
}

/** This function replaces the observer of the browser, and gives the observer that the watch makes. */
function fakeObserver(): () => FakeObserver {
  FakeObserver.made = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  return () => {
    const [observer] = FakeObserver.made;
    if (observer === undefined) throw new Error("The watch made no observer.");
    return observer;
  };
}

const element = { tagName: "DIV" } as unknown as Element;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("frameLoop", () => {
  it("makes one picture for many changes", () => {
    const frames = fakeFrames();
    const draw = vi.fn(() => false);
    const loop = frameLoop(draw);
    expect(frames.waiting()).toBe(0);
    loop.invalidate();
    loop.invalidate();
    loop.invalidate();
    expect(frames.waiting()).toBe(1);
    frames.run(1000);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenLastCalledWith(1000, FIRST_STEP);
    // The picture is current: the loop asks for no more pictures.
    expect(frames.waiting()).toBe(0);
  });

  it("continues while a part changes, with the time since the picture before", () => {
    const frames = fakeFrames();
    const results = [true, true, false];
    const steps: number[] = [];
    const loop = frameLoop((_now, seconds) => {
      steps.push(seconds);
      return results.shift() ?? false;
    });
    loop.invalidate();
    frames.run(1000);
    expect(frames.waiting()).toBe(1);
    frames.run(1016);
    expect(frames.waiting()).toBe(1);
    frames.run(1041);
    expect(frames.waiting()).toBe(0);
    expect(steps[0]).toBe(FIRST_STEP);
    expect(steps[1]).toBeCloseTo(0.016, 12);
    expect(steps[2]).toBeCloseTo(0.025, 12);
  });

  it("does not count the time between two changes", () => {
    const frames = fakeFrames();
    const steps: number[] = [];
    const loop = frameLoop((_now, seconds) => {
      steps.push(seconds);
      return false;
    });
    loop.invalidate();
    frames.run(1000);
    loop.invalidate();
    frames.run(60_000);
    expect(steps).toEqual([FIRST_STEP, FIRST_STEP]);
  });

  it("limits the time of one step after a slow picture", () => {
    const frames = fakeFrames();
    const steps: number[] = [];
    const loop = frameLoop((_now, seconds) => {
      steps.push(seconds);
      return true;
    });
    loop.invalidate();
    frames.run(1000);
    frames.run(4000);
    expect(steps).toEqual([FIRST_STEP, LONGEST_STEP]);
  });

  it("stops while the stage is off the screen, also for a part that continues to change", () => {
    const frames = fakeFrames();
    const draw = vi.fn(() => true);
    const loop = frameLoop(draw);
    loop.invalidate();
    frames.run(1000);
    frames.run(1016);
    expect(frames.waiting()).toBe(1);
    loop.setOnScreen(false);
    expect(frames.waiting()).toBe(0);
    frames.run(1032);
    frames.run(1048);
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it("asks for no picture off the screen", () => {
    const frames = fakeFrames();
    const draw = vi.fn(() => false);
    const loop = frameLoop(draw);
    loop.setOnScreen(false);
    loop.invalidate();
    loop.invalidate();
    expect(frames.waiting()).toBe(0);
    expect(draw).not.toHaveBeenCalled();
  });

  it("starts again when the stage comes back, and does not count the pause as time", () => {
    const frames = fakeFrames();
    const steps: number[] = [];
    const loop = frameLoop((_now, seconds) => {
      steps.push(seconds);
      return true;
    });
    loop.invalidate();
    frames.run(1000);
    frames.run(1016);
    loop.setOnScreen(false);
    loop.setOnScreen(true);
    expect(frames.waiting()).toBe(1);
    frames.run(90_000);
    frames.run(90_016);
    expect(steps[2]).toBe(FIRST_STEP);
    expect(steps[3]).toBeCloseTo(0.016, 12);
    expect(frames.waiting()).toBe(1);
  });

  it("makes the picture of a change that came during the pause", () => {
    const frames = fakeFrames();
    const draw = vi.fn(() => false);
    const loop = frameLoop(draw);
    loop.invalidate();
    frames.run(1000);
    loop.setOnScreen(false);
    loop.invalidate();
    expect(frames.waiting()).toBe(0);
    loop.setOnScreen(true);
    expect(frames.waiting()).toBe(1);
    frames.run(5000);
    expect(draw).toHaveBeenCalledTimes(2);
    expect(frames.waiting()).toBe(0);
  });

  it("asks for no picture for a report that changes nothing", () => {
    const frames = fakeFrames();
    const loop = frameLoop(() => false);
    loop.setOnScreen(true);
    expect(frames.waiting()).toBe(0);
    loop.setOnScreen(false);
    loop.setOnScreen(false);
    expect(frames.waiting()).toBe(0);
  });

  it("makes no picture after its end", () => {
    const frames = fakeFrames();
    const draw = vi.fn(() => true);
    const loop = frameLoop(draw);
    loop.invalidate();
    const late = frames.callback();
    loop.dispose();
    expect(frames.waiting()).toBe(0);
    loop.invalidate();
    loop.setOnScreen(false);
    loop.setOnScreen(true);
    expect(frames.waiting()).toBe(0);
    // A browser that did not stop the picture in time gets no picture.
    late?.(1000);
    expect(draw).not.toHaveBeenCalled();
    expect(frames.waiting()).toBe(0);
  });
});

describe("watchOnScreen", () => {
  it("watches the element", () => {
    const observer = fakeObserver();
    watchOnScreen(element, () => undefined);
    expect(FakeObserver.made).toHaveLength(1);
    expect(observer().watched).toEqual([element]);
  });

  it("counts an element near the window as on the screen, so its picture is ready when it comes into view", () => {
    const observer = fakeObserver();
    watchOnScreen(element, () => undefined);
    expect(observer().margin).toBe(ON_SCREEN_MARGIN);
    expect(ON_SCREEN_MARGIN).toMatch(/^[1-9][0-9]*px$/);
  });

  it("starts nothing for a first report of an element on the screen", () => {
    const observer = fakeObserver();
    const changes: boolean[] = [];
    watchOnScreen(element, (onScreen) => void changes.push(onScreen));
    observer().report([{ isIntersecting: true }]);
    expect(changes).toEqual([]);
  });

  it("tells when the element goes off the screen, and when it comes back", () => {
    const observer = fakeObserver();
    const changes: boolean[] = [];
    watchOnScreen(element, (onScreen) => void changes.push(onScreen));
    observer().report([{ isIntersecting: false }]);
    expect(changes).toEqual([false]);
    observer().report([{ isIntersecting: false }]);
    expect(changes).toEqual([false]);
    observer().report([{ isIntersecting: true }]);
    expect(changes).toEqual([false, true]);
  });

  it("uses the newest report of a list, and ignores an empty list", () => {
    const observer = fakeObserver();
    const changes: boolean[] = [];
    watchOnScreen(element, (onScreen) => void changes.push(onScreen));
    observer().report([]);
    observer().report([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(changes).toEqual([]);
    observer().report([{ isIntersecting: true }, { isIntersecting: false }]);
    expect(changes).toEqual([false]);
  });

  it("stops the watch", () => {
    const observer = fakeObserver();
    const stop = watchOnScreen(element, () => undefined);
    expect(observer().disconnected).toBe(false);
    stop();
    expect(observer().disconnected).toBe(true);
  });

  it("gives no report in a browser with no observer", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const changes: boolean[] = [];
    const stop = watchOnScreen(element, (onScreen) => void changes.push(onScreen));
    expect(changes).toEqual([]);
    expect(() => stop()).not.toThrow();
  });
});

describe("the loop of a stage with the watch of its container", () => {
  it("stops the pictures of a part that continues to move while the container is off the screen", () => {
    const frames = fakeFrames();
    const observer = fakeObserver();
    const draw = vi.fn(() => true);
    const loop = frameLoop(draw);
    const stop = watchOnScreen(element, loop.setOnScreen);
    loop.invalidate();
    // The browser gives the first report after the first picture.
    frames.run(1000);
    observer().report([{ isIntersecting: true }]);
    frames.run(1016);
    expect(draw).toHaveBeenCalledTimes(2);
    observer().report([{ isIntersecting: false }]);
    expect(frames.waiting()).toBe(0);
    frames.run(1032);
    expect(draw).toHaveBeenCalledTimes(2);
    observer().report([{ isIntersecting: true }]);
    expect(frames.waiting()).toBe(1);
    frames.run(8000);
    expect(draw).toHaveBeenCalledTimes(3);
    expect(draw).toHaveBeenLastCalledWith(8000, FIRST_STEP);
    stop();
    loop.dispose();
    expect(observer().disconnected).toBe(true);
    expect(frames.waiting()).toBe(0);
  });

  it("makes the first picture of a container that starts off the screen, and then stops", () => {
    const frames = fakeFrames();
    const observer = fakeObserver();
    const draw = vi.fn(() => true);
    const loop = frameLoop(draw);
    watchOnScreen(element, loop.setOnScreen);
    loop.invalidate();
    frames.run(1000);
    observer().report([{ isIntersecting: false }]);
    frames.run(1016);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(frames.waiting()).toBe(0);
  });
});

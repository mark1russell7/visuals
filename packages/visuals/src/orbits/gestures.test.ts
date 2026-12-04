import { describe, expect, it, vi } from "vitest";
import { CLICK_TIME, watchRolls } from "./gestures.ts";
import { DRAG_STEP, WHEEL_QUIET } from "./roll.ts";

/** A listener of a fake element, with the signal that removes it. */
interface Listening {
  readonly type: string;
  readonly listener: (event: unknown) => void;
  readonly capture: boolean;
  readonly signal: AbortSignal | undefined;
}

/** The part of an element that the watch uses: its listeners. The tests have no browser. */
class FakeListeners {
  readonly listening: Listening[] = [];

  addEventListener(type: string, listener: (event: unknown) => void, options?: { readonly capture?: boolean; readonly signal?: AbortSignal }): void {
    this.listening.push({ type, listener, capture: options?.capture ?? false, signal: options?.signal });
  }

  /** This function gives an event to each listener of its type that the signal did not remove. */
  send(type: string, event: object): void {
    for (const entry of this.listening) if (entry.type === type && entry.signal?.aborted !== true) entry.listener(event);
  }
}

/** The part of an element that the watch uses. */
class FakeSurface extends FakeListeners {
  readonly style = { touchAction: "manipulation" };
  readonly ownerDocument = new FakeListeners();
  clientHeight = 200;
}

/** This function makes the event of a pointer. */
function pointer(x: number, y: number, more: { readonly id?: number; readonly primary?: boolean; readonly button?: number } = {}): object {
  return { pointerId: more.id ?? 1, isPrimary: more.primary ?? true, button: more.button ?? 0, clientX: x, clientY: y };
}

/** This function makes the event of a click, with the counts of its calls. */
function click(): { readonly preventDefault: ReturnType<typeof vi.fn>; readonly stopImmediatePropagation: ReturnType<typeof vi.fn> } {
  return { preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
}

/** This function makes the event of a wheel. */
function wheel(deltaY: number, more: { readonly deltaX?: number; readonly mode?: number; readonly control?: boolean } = {}): { readonly preventDefault: ReturnType<typeof vi.fn> } {
  return { deltaY, deltaX: more.deltaX ?? 0, deltaMode: more.mode ?? 0, ctrlKey: more.control ?? false, preventDefault: vi.fn() } as { readonly preventDefault: ReturnType<typeof vi.fn> };
}

/** This function starts a watch on a fake surface, with a clock that the test moves. */
function watch(): { readonly surface: FakeSurface; readonly steps: number[]; readonly clock: { now: number }; readonly stop: () => void } {
  const surface = new FakeSurface();
  const steps: number[] = [];
  const clock = { now: 1000 };
  const stop = watchRolls(
    surface as unknown as HTMLElement,
    (step) => void steps.push(step),
    () => clock.now,
  );
  return { surface, steps, clock, stop };
}

describe("watchRolls: a drag", () => {
  it("rolls forward for a drag up, at the time of the move and not at the end of the drag", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 100 - DRAG_STEP + 1));
    expect(steps).toEqual([]);
    surface.ownerDocument.send("pointermove", pointer(50, 100 - DRAG_STEP));
    expect(steps).toEqual([1]);
    surface.ownerDocument.send("pointerup", pointer(50, 100 - DRAG_STEP));
    expect(steps).toEqual([1]);
  });

  it("rolls back for a drag down", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(52, 100 + DRAG_STEP));
    expect(steps).toEqual([-1]);
  });

  it("makes 1 step at most", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 300));
    for (let y = 290; y >= 0; y -= 10) surface.ownerDocument.send("pointermove", pointer(50, y));
    expect(steps).toEqual([1]);
  });

  it("follows the pointer out of the surface: the page gets the moves", () => {
    const { surface } = watch();
    const moves = surface.ownerDocument.listening.filter((entry) => entry.type === "pointermove");
    expect(moves).toHaveLength(1);
    expect(moves[0]?.capture).toBe(true);
    expect(surface.listening.some((entry) => entry.type === "pointermove")).toBe(false);
  });

  it("is no roll for a horizontal drag, for a second pointer and for a different button", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(150, 60));
    surface.ownerDocument.send("pointerup", pointer(150, 60));
    surface.send("pointerdown", pointer(50, 100, { id: 2, primary: false }));
    surface.ownerDocument.send("pointermove", pointer(50, 0, { id: 2, primary: false }));
    surface.ownerDocument.send("pointerup", pointer(50, 0, { id: 2, primary: false }));
    surface.send("pointerdown", pointer(50, 100, { button: 2 }));
    surface.ownerDocument.send("pointermove", pointer(50, 0));
    expect(steps).toEqual([]);
  });

  it("ignores the moves of a pointer that did not start the drag", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 100, { id: 1 }));
    surface.ownerDocument.send("pointermove", pointer(50, 0, { id: 7 }));
    expect(steps).toEqual([]);
  });

  it("stops a drag that the browser cancels", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointercancel", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 0));
    expect(steps).toEqual([]);
  });

  it("is no roll with no press on the surface", () => {
    const { surface, steps } = watch();
    surface.ownerDocument.send("pointermove", pointer(50, 0));
    expect(steps).toEqual([]);
  });
});

describe("watchRolls: the click of a gesture", () => {
  it("stops the click that ends a drag that rolled, and only that click", () => {
    const { surface, clock } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 60));
    surface.ownerDocument.send("pointerup", pointer(50, 60));
    clock.now += 5;
    const first = click();
    surface.send("click", first);
    expect(first.preventDefault).toHaveBeenCalledTimes(1);
    expect(first.stopImmediatePropagation).toHaveBeenCalledTimes(1);
    const second = click();
    surface.send("click", second);
    expect(second.preventDefault).not.toHaveBeenCalled();
    expect(second.stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it("gets the click before each other listener of the surface", () => {
    const { surface } = watch();
    const clicks = surface.listening.filter((entry) => entry.type === "click");
    expect(clicks).toHaveLength(1);
    expect(clicks[0]?.capture).toBe(true);
  });

  it("does not change the click of a drag shorter than the threshold", () => {
    const { surface, steps } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 100 - DRAG_STEP + 1));
    surface.ownerDocument.send("pointerup", pointer(50, 100 - DRAG_STEP + 1));
    const event = click();
    surface.send("click", event);
    expect(steps).toEqual([]);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(event.stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it("does not change a click with no drag", () => {
    const { surface } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointerup", pointer(50, 100));
    const event = click();
    surface.send("click", event);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it("does not stop a click that comes a long time after the drag", () => {
    const { surface, clock } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 60));
    surface.ownerDocument.send("pointerup", pointer(50, 60));
    clock.now += CLICK_TIME;
    const event = click();
    surface.send("click", event);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it("does not stop the click of a new press after a drag that rolled", () => {
    const { surface, clock } = watch();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 60));
    // The pointer went up out of the surface, so the drag had no click.
    surface.ownerDocument.send("pointerup", pointer(50, 60));
    clock.now += 100;
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointerup", pointer(50, 100));
    const event = click();
    surface.send("click", event);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

describe("watchRolls: the wheel", () => {
  it("rolls forward for a turn down and back for a turn up, and keeps the page in its place", () => {
    const { surface, steps, clock } = watch();
    const down = wheel(100);
    surface.send("wheel", down);
    expect(steps).toEqual([1]);
    expect(down.preventDefault).toHaveBeenCalledTimes(1);
    clock.now += WHEEL_QUIET;
    surface.send("wheel", wheel(-100));
    expect(steps).toEqual([1, -1]);
  });

  it("makes 1 step for one fast turn", () => {
    const { surface, steps, clock } = watch();
    for (let at = 0; at < 10; at += 1) {
      surface.send("wheel", wheel(100));
      clock.now += 16;
    }
    expect(steps).toEqual([1]);
  });

  it("counts a move in lines and a move in pages", () => {
    const { surface, steps, clock } = watch();
    surface.send("wheel", wheel(3, { mode: 1 }));
    expect(steps).toEqual([1]);
    clock.now += WHEEL_QUIET;
    surface.send("wheel", wheel(-1, { mode: 2 }));
    expect(steps).toEqual([1, -1]);
  });

  it("leaves a pinch and a horizontal move to the browser", () => {
    const { surface, steps } = watch();
    const pinch = wheel(100, { control: true });
    const side = wheel(10, { deltaX: 100 });
    surface.send("wheel", pinch);
    surface.send("wheel", side);
    expect(steps).toEqual([]);
    expect(pinch.preventDefault).not.toHaveBeenCalled();
    expect(side.preventDefault).not.toHaveBeenCalled();
  });
});

describe("watchRolls: the surface", () => {
  it("keeps a vertical drag of a finger for the tube, and gives the old touch action back", () => {
    const { surface, stop } = watch();
    expect(surface.style.touchAction).toBe("pan-x pinch-zoom");
    stop();
    expect(surface.style.touchAction).toBe("manipulation");
  });

  it("removes each listener", () => {
    const { surface, steps, stop } = watch();
    stop();
    surface.send("pointerdown", pointer(50, 100));
    surface.ownerDocument.send("pointermove", pointer(50, 0));
    surface.send("wheel", wheel(100));
    expect(steps).toEqual([]);
    expect([...surface.listening, ...surface.ownerDocument.listening].every((entry) => entry.signal?.aborted === true)).toBe(true);
  });
});

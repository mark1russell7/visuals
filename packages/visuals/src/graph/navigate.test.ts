import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UNIT_VIEW, type PictureView } from "./camera.ts";
import { fakeMeter, fire } from "./gestures.sample.ts";
import { navigateCanvas, type CanvasNavigationOptions } from "./navigate.ts";

/** A window for a test: its events and its scroll. */
class Page extends EventTarget {
  scrollX = 0;
  scrollY = 0;
  scrollTo(x: number, y: number): void {
    this.scrollX = x;
    this.scrollY = y;
  }
}

const LIMITS = { min: 0.2, max: 4 };
let page: Page;
let view: PictureView;
let writes: number;
let stop: () => void;

/** This function starts the gestures on the page of the test. */
function start(options: Partial<CanvasNavigationOptions> = {}): void {
  stop();
  stop = navigateCanvas({
    view: () => view,
    setView: (next) => {
      view = next;
      writes++;
    },
    limits: LIMITS,
    ...options,
  });
}

beforeEach(() => {
  page = new Page();
  view = UNIT_VIEW;
  writes = 0;
  stop = () => undefined;
  vi.stubGlobal("window", page);
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

const wheel = (fields: object): Event => fire(page, "wheel", { deltaX: 0, deltaY: 0, deltaMode: 0, clientX: 0, clientY: 0, ctrlKey: false, shiftKey: false, ...fields });
const mouse = (type: string, x: number, y: number, button = 0): Event => fire(page, type, { pointerId: 1, pointerType: "mouse", clientX: x, clientY: y, button });
const finger = (type: string, pointerId: number, x: number, y: number): Event => fire(page, type, { pointerId, pointerType: "touch", clientX: x, clientY: y, button: 0 });

describe("the wheel", () => {
  beforeEach(() => start());

  it("moves the picture by exactly the turn, with one write", () => {
    expect(wheel({ deltaX: 7, deltaY: 120 }).defaultPrevented).toBe(true);
    expect(view).toEqual({ x: -7, y: -120, k: 1 });
    expect(writes).toBe(1);
  });

  it("moves the picture from side to side with the key Shift", () => {
    wheel({ deltaY: 120, shiftKey: true });
    expect(view).toEqual({ x: -120, y: 0, k: 1 });
  });

  it("zooms at the pointer with the key Control", () => {
    wheel({ deltaY: -400, ctrlKey: true, clientX: 400, clientY: 300 });
    expect(view.k).toBeCloseTo(Math.exp(0.6), 12);
    expect((400 - view.x) / view.k).toBeCloseTo(400, 9);
    expect((300 - view.y) / view.k).toBeCloseTo(300, 9);
  });

  it("reads a turn in lines as the pixels of the lines", () => {
    wheel({ deltaY: 3, deltaMode: 1 });
    expect(view.y).toBe(-48);
  });

  it("writes nothing for a zoom at a limit", () => {
    view = { x: 0, y: 0, k: LIMITS.max };
    wheel({ deltaY: -400, ctrlKey: true, clientX: 400, clientY: 300 });
    expect(writes).toBe(0);
  });

  it("leaves an event that a different part of the page took", () => {
    const event = new Event("wheel", { cancelable: true });
    event.preventDefault();
    page.dispatchEvent(event);
    expect(writes).toBe(0);
  });
});

describe("two fingers", () => {
  beforeEach(() => start());

  it("move the picture by the move of their middle", () => {
    finger("pointerdown", 11, 400, 300);
    finger("pointerdown", 12, 600, 300);
    for (let i = 1; i <= 8; i++) {
      finger("pointermove", 11, 400 + i * 10, 300 + i * 5);
      finger("pointermove", 12, 600 + i * 10, 300 + i * 5);
    }
    finger("pointerup", 11, 480, 340);
    finger("pointerup", 12, 680, 340);
    expect(view.x).toBeCloseTo(80, 6);
    expect(view.y).toBeCloseTo(40, 6);
    expect(view.k).toBeCloseTo(1, 9);
  });

  it("zoom by the ratio of their distances at their middle", () => {
    finger("pointerdown", 21, 450, 300);
    finger("pointerdown", 22, 550, 300);
    for (let i = 1; i <= 10; i++) {
      finger("pointermove", 21, 450 - i * 10, 300);
      finger("pointermove", 22, 550 + i * 10, 300);
    }
    expect(view.k).toBeCloseTo(3, 9);
    expect((500 - view.x) / view.k).toBeCloseTo(500, 6);
  });

  it("do not include a third finger, and one finger does not move the picture", () => {
    finger("pointerdown", 1, 100, 100);
    finger("pointermove", 1, 200, 100);
    expect(writes).toBe(0);
    finger("pointerdown", 2, 300, 100);
    finger("pointerdown", 3, 500, 500);
    finger("pointermove", 3, 900, 900);
    expect(writes).toBe(0);
    finger("pointerup", 2, 300, 100);
    finger("pointermove", 1, 400, 100);
    expect(writes).toBe(0);
  });

  it("start again from their new positions after a finger goes down again", () => {
    finger("pointerdown", 1, 100, 100);
    finger("pointerdown", 2, 300, 100);
    finger("pointercancel", 2, 300, 100);
    finger("pointerdown", 2, 500, 100);
    finger("pointermove", 2, 500, 100);
    expect(view).toEqual(UNIT_VIEW);
  });

  it("leave the picture during a drag of an element", () => {
    start({ dragging: () => true });
    finger("pointerdown", 1, 100, 100);
    finger("pointerdown", 2, 300, 100);
    finger("pointermove", 2, 600, 100);
    expect(writes).toBe(0);
  });
});

describe("the mouse", () => {
  it("moves the picture with the second button only, and shows no menu", () => {
    start();
    expect(mouse("pointerdown", 500, 400, 2).defaultPrevented).toBe(true);
    mouse("pointermove", 550, 430);
    mouse("pointerup", 550, 430, 2);
    mouse("pointermove", 900, 900);
    expect(view).toEqual({ x: 50, y: 30, k: 1 });
    expect(fire(page, "contextmenu").defaultPrevented).toBe(true);
    mouse("pointerdown", 0, 0, 0);
    mouse("pointermove", 90, 90);
    expect(view).toEqual({ x: 50, y: 30, k: 1 });
  });

  it("gives a click of the first button, and no click after a drag", () => {
    const onClick = vi.fn();
    start({ onClick, clickDistance: 6 });
    mouse("pointerdown", 10, 10);
    const up = mouse("pointerup", 14, 14);
    expect(onClick.mock.calls).toEqual([[up]]);
    mouse("pointerdown", 10, 10);
    mouse("pointerup", 17, 10);
    mouse("pointerup", 10, 10);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("the page", () => {
  it("goes back to the first view with Control and 0", () => {
    start();
    view = { x: 9, y: 9, k: 3 };
    fire(page, "keydown", { key: "0", ctrlKey: false });
    expect(view.k).toBe(3);
    expect(fire(page, "keydown", { key: "0", ctrlKey: true }).defaultPrevented).toBe(true);
    expect(view).toEqual(UNIT_VIEW);
  });

  it("makes a pan from a scroll of the window", () => {
    start();
    page.scrollTo(30, 40);
    fire(page, "scroll");
    expect([page.scrollX, page.scrollY]).toEqual([0, 0]);
    expect(view).toEqual({ x: -30, y: -40, k: 1 });
    fire(page, "scroll");
    expect(writes).toBe(1);
  });

  it("holds the picture in the largest pan", () => {
    start({ most: 100 });
    wheel({ deltaY: -5000 });
    expect(view.y).toBe(100);
  });

  it("leaves each event on a part that the page skips", () => {
    const onClick = vi.fn();
    start({ skip: () => true, onClick });
    expect(wheel({ deltaY: 120 }).defaultPrevented).toBe(false);
    mouse("pointerdown", 0, 0, 2);
    mouse("pointermove", 50, 50);
    expect(fire(page, "contextmenu").defaultPrevented).toBe(false);
    mouse("pointerdown", 0, 0);
    mouse("pointerup", 0, 0);
    expect([writes, onClick.mock.calls.length]).toEqual([0, 0]);
  });

  it("gives the zoom to a layout first, but not a wheel with the key Shift", () => {
    const takeWheel = vi.fn(() => true);
    const takePinch = vi.fn(() => true);
    start({ takeWheel, takePinch });
    expect(wheel({ deltaY: 120 }).defaultPrevented).toBe(true);
    finger("pointerdown", 1, 100, 100);
    finger("pointerdown", 2, 200, 100);
    finger("pointermove", 2, 300, 100);
    expect(writes).toBe(0);
    expect(takePinch.mock.calls).toEqual([[{ x: 200, y: 100 }, 2]]);
    wheel({ deltaY: 120, shiftKey: true });
    expect([takeWheel.mock.calls.length, view.x]).toEqual([1, -120]);
  });

  it("removes each listener at the stop", () => {
    start();
    stop();
    wheel({ deltaY: 120 });
    fire(page, "keydown", { key: "0", ctrlKey: true });
    mouse("pointerdown", 0, 0, 2);
    mouse("pointermove", 50, 50);
    expect(writes).toBe(0);
  });

  it("counts with the meter of a provider that starts after the gestures", () => {
    const { meter, points } = fakeMeter();
    let started = false;
    start({
      telemetry: {
        get meter() {
          return started ? meter : undefined;
        },
      },
    });
    wheel({ deltaY: 1 });
    expect(points).toEqual([]);
    started = true;
    wheel({ deltaY: 1 });
    expect(points.length).toBe(1);
  });

  it("counts each step that changed the view by its gesture", () => {
    const { meter, points } = fakeMeter();
    start({ telemetry: { meter } });
    wheel({ deltaY: 120 });
    wheel({ deltaY: -120, ctrlKey: true });
    finger("pointerdown", 1, 100, 100);
    finger("pointerdown", 2, 200, 100);
    finger("pointermove", 2, 300, 100);
    finger("pointerup", 2, 300, 100);
    mouse("pointerdown", 0, 0, 2);
    mouse("pointermove", 5, 5);
    page.scrollTo(3, 4);
    fire(page, "scroll");
    fire(page, "keydown", { key: "0", ctrlKey: true });
    fire(page, "keydown", { key: "0", ctrlKey: true });
    expect(points).toEqual(["pan", "zoom", "pinch", "drag", "scroll", "reset"].map((gesture) => ({ name: "visuals.camera.steps", value: 1, attributes: { "visuals.camera.gesture": gesture } })));
  });
});

import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { panView, toPicture, UNIT_VIEW, zoomView, type PictureView } from "./camera.ts";
import { createDrags, dragElement, type DragElementOptions, type PictureDrags } from "./drags.ts";
import { fakeMeter, fire } from "./gestures.sample.ts";

/** An element for a test, in a page of its own. */
class Box extends EventTarget {
  contains(other: unknown): boolean {
    return other === this;
  }
}

let view: PictureView;
let drags: PictureDrags;
let page: EventTarget;

beforeEach(() => {
  view = UNIT_VIEW;
  drags = createDrags(() => view);
  page = new EventTarget();
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", { activeElement: null, body: null });
});
afterEach(() => vi.unstubAllGlobals());

/** This function makes an element draggable, and it counts the calls of the drag. */
function dragOf(options: Partial<DragElementOptions> = {}) {
  const box = new Box();
  const seen = { moves: [] as [number, number][], starts: 0, ends: 0 };
  const stop = dragElement(box as unknown as HTMLElement, {
    drags,
    onStart: () => void seen.starts++,
    onMove: (dx, dy) => void seen.moves.push([dx, dy]),
    onEnd: () => void seen.ends++,
    ...options,
  });
  return { box, seen, stop, last: () => seen.moves.at(-1) };
}

const press = (box: EventTarget, pointerId: number, x = 0, y = 0, more: object = {}): Event => fire(box, "pointerdown", { pointerId, clientX: x, clientY: y, button: 0, ...more });
const moveTo = (pointerId: number, x: number, y: number): Event => fire(page, "pointermove", { pointerId, clientX: x, clientY: y });
const release = (pointerId: number): Event => fire(page, "pointerup", { pointerId });

describe("createDrags", () => {
  it("gives the move in the units of the picture, with the view of this moment", () => {
    const point = fc.record({ x: fc.integer({ min: -2000, max: 2000 }), y: fc.integer({ min: -2000, max: 2000 }) });
    const anyView = fc.record({ x: fc.integer({ min: -900, max: 900 }), y: fc.integer({ min: -900, max: 900 }), k: fc.double({ min: 0.2, max: 4, noNaN: true }) });
    fc.assert(
      fc.property(anyView, anyView, point, point, (before, after, from, to) => {
        let now = before;
        const own = createDrags(() => now);
        const drag = own.start(1, from);
        now = after;
        const start = toPicture(before, from);
        const end = toPicture(after, to);
        expect(drag && own.delta(drag, to)).toEqual({ x: end.x - start.x, y: end.y - start.y });
      }),
    );
  });

  it("gives the move in screen pixels for a drag with the frame of the screen", () => {
    view = { x: 40, y: 50, k: 2 };
    const drag = drags.start(1, { x: 10, y: 10 }, "screen");
    view = { x: 0, y: 0, k: 4 };
    expect(drag && drags.delta(drag, { x: 30, y: 15 })).toEqual({ x: 20, y: 5 });
  });

  it("has one drag: a second pointer starts none, and a press of the same pointer replaces its drag", () => {
    const first = drags.start(1, { x: 0, y: 0 });
    expect([drags.running(), drags.heldFrom(1), drags.heldFrom(2)]).toEqual([true, false, true]);
    expect(drags.start(2, { x: 0, y: 0 })).toBeUndefined();
    const second = drags.start(1, { x: 5, y: 5 });
    if (first) drags.end(first);
    expect(drags.running(), "the end of the old drag does not end the new drag").toBe(true);
    if (second) drags.end(second);
    expect([drags.running(), drags.heldFrom(2)]).toEqual([false, false]);
  });
});

describe("dragElement", () => {
  it("keeps the element below the pointer after a zoom during the drag", () => {
    const { box, last } = dragOf();
    press(box, 1, 100, 100);
    moveTo(1, 400, 100);
    expect(last()).toEqual([300, 0]);
    view = zoomView(view, { x: 400, y: 100 }, 2);
    moveTo(1, 400, 100);
    expect(last(), "the pointer did not move, so the element does not move").toEqual([300, 0]);
    moveTo(1, 420, 100);
    expect(last(), "20 pixels of the screen are 10 units of the picture at the zoom 2").toEqual([310, 0]);
  });

  it("follows the picture after a pan during the drag", () => {
    const { box, last } = dragOf();
    press(box, 1, 100, 100);
    view = panView(view, -50, 30);
    moveTo(1, 100, 100);
    expect(last()).toEqual([50, -30]);
  });

  it("moves in screen pixels when the frame of the element is the screen", () => {
    view = { x: 0, y: 0, k: 2 };
    const { box, last } = dragOf({ frame: () => "screen" });
    press(box, 1, 100, 100);
    moveTo(1, 120, 100);
    expect(last()).toEqual([20, 0]);
  });

  it("has one drag for the page: a second finger starts none, and its release ends none", () => {
    const [first, second] = [dragOf(), dragOf()];
    press(first.box, 1);
    press(second.box, 2);
    expect(second.seen.starts).toBe(0);
    moveTo(2, 50, 50);
    release(2);
    expect([first.seen.moves, first.seen.ends, drags.running()]).toEqual([[], 0, true]);
    release(1);
    expect([first.seen.ends, drags.running()]).toEqual([1, false]);
  });

  it("starts a new drag after a lost release, and the end of the old element does not end it", () => {
    const [first, second] = [dragOf(), dragOf()];
    press(first.box, 1);
    press(second.box, 1, 5, 5);
    expect(second.seen.starts).toBe(1);
    first.stop();
    expect(drags.running()).toBe(true);
    second.stop();
    expect(drags.running()).toBe(false);
  });

  it("ends a drag whose start throws, and the next press starts a new drag", () => {
    let throws = true;
    const { box, seen } = dragOf({
      onStart: () => {
        if (throws) throw new RangeError("no position");
      },
    });
    // The listener of an event target cannot throw to the caller, so this test calls the listener.
    const listen = vi.spyOn(EventTarget.prototype, "addEventListener");
    const own = dragOf({
      onStart: () => {
        if (throws) throw new RangeError("no position");
      },
    });
    const down = listen.mock.calls.find(([type]) => type === "pointerdown")?.[1] as (event: object) => void;
    listen.mockRestore();
    expect(() => down({ pointerId: 1, clientX: 0, clientY: 0, button: 0, preventDefault: () => undefined })).toThrow("no position");
    expect([drags.running(), own.seen.ends]).toEqual([false, 1]);
    moveTo(1, 9, 9);
    expect(own.seen.moves, "no listener stays").toEqual([]);
    throws = false;
    press(box, 1);
    moveTo(1, 9, 9);
    release(1);
    expect([seen.moves.length, seen.ends, drags.running()]).toEqual([1, 1, false]);
  });

  it("gives the end one time when the element goes during its drag, and no end with no drag", () => {
    const held = dragOf();
    press(held.box, 1);
    held.stop();
    release(1);
    held.stop();
    expect([held.seen.starts, held.seen.ends]).toEqual([1, 1]);
    const free = dragOf();
    free.stop();
    press(free.box, 1);
    expect([free.seen.starts, free.seen.ends]).toEqual([0, 0]);
  });

  it("ignores a button that is not the first button", () => {
    const { box, seen } = dragOf();
    expect(press(box, 1, 0, 0, { button: 2 }).defaultPrevented).toBe(false);
    expect([seen.starts, drags.running()]).toEqual([0, false]);
  });

  it("stops the selection of text, and takes the focus from a field out of the element", () => {
    const { box } = dragOf();
    const field = { tagName: "INPUT", isContentEditable: false, blur: vi.fn() };
    vi.stubGlobal("document", { activeElement: field, body: null });
    expect(press(box, 1).defaultPrevented).toBe(true);
    expect(field.blur).toHaveBeenCalledTimes(1);
    release(1);
    const link = { tagName: "A", isContentEditable: false, blur: vi.fn() };
    vi.stubGlobal("document", { activeElement: link, body: null });
    press(box, 1);
    expect(link.blur).not.toHaveBeenCalled();
  });

  it("counts each drag by its end, and an error of the telemetry does not stop a drag", () => {
    const { meter, points } = fakeMeter();
    const { box, stop } = dragOf({ telemetry: { meter } });
    press(box, 1);
    release(1);
    press(box, 1);
    fire(page, "pointercancel", { pointerId: 1 });
    press(box, 1);
    stop();
    expect(points).toEqual(["release", "cancel", "removed"].map((end) => ({ name: "visuals.camera.drags", value: 1, attributes: { "visuals.camera.drag.end": end } })));
    const broken = dragOf({ telemetry: { meter: { ...meter, createCounter: () => { throw new Error("no meter"); } } } });
    press(broken.box, 1);
    release(1);
    expect(broken.seen.ends).toBe(1);
  });
});

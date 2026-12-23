import type { Point } from "@mark1russell7/layout-contract";
import { CLICK_DISTANCE, isClick } from "../highlight.ts";
import { panView, pinchView, sameView, UNIT_VIEW, WHEEL_LINE, wheelFactor, ZOOM_LIMITS, zoomView, type PictureView, type PointerPair, type ZoomLimits } from "./camera.ts";
import { countSteps, type CameraGesture, type CameraTelemetry } from "./gesture-telemetry.ts";

/** The options of `navigateCanvas`. */
export interface CanvasNavigationOptions {
  /** This function gives the view of the camera. The page keeps the view, for example in a signal. */
  readonly view: () => PictureView;
  /** This function gets the next view. It gets one call for each step that changes the view. */
  readonly setView: (view: PictureView) => void;
  /** The limits of the zoom. The default is `ZOOM_LIMITS`. */
  readonly limits?: ZoomLimits | undefined;
  /** The largest pan on each axis, in CSS pixels, as in `panView`. The default has no limit. */
  readonly most?: number | undefined;
  /** This function tells if an event is on a part of the page that keeps its own gestures, for example a menu. */
  readonly skip?: ((event: Event) => boolean) | undefined;
  /** This function takes a wheel for a picture with a zoom of its own. For the result true, the camera stays. */
  readonly takeWheel?: ((event: WheelEvent) => boolean) | undefined;
  /** This function takes a step of a pinch: its middle, and the ratio of the distances. For the result true, the camera stays. */
  readonly takePinch?: ((at: Point, ratio: number) => boolean) | undefined;
  /** This function tells if a drag of an element runs. A finger that goes down then does not move the camera. */
  readonly dragging?: (() => boolean) | undefined;
  /** This function gets the release of a click with the first button or one finger. */
  readonly onClick?: ((event: PointerEvent) => void) | undefined;
  /** The largest distance between the press and the release of a click, in CSS pixels. The default is `CLICK_DISTANCE`. */
  readonly clickDistance?: number | undefined;
  /** The meter of the page, for the count of the steps. */
  readonly telemetry?: CameraTelemetry | undefined;
}

/**
 * This function moves and zooms a canvas that fills a page, with the gestures of the window. It gives the function that stops this.
 *
 * - A wheel moves the picture. With the key Shift, it moves the picture from side to side.
 * - A wheel with the key Control zooms at the pointer. A pinch on a touch pad is such a wheel.
 * - Two fingers move the picture and zoom it. One finger does not move it, because one finger drags an element.
 * - A drag with the second button of the mouse moves the picture.
 * - Control and 0 give `UNIT_VIEW`.
 * - A scroll of the window becomes a move of the picture. A browser scrolls to an element with the focus, also on a page with no scroll bar.
 *
 * The listeners are on the window, and not on the canvas. Thus a person can also move a canvas back that is out of the window.
 * For a picture in a box of a page, use `createPictureStage`.
 */
export function navigateCanvas(options: CanvasNavigationOptions): () => void {
  const { view, setView, skip, takeWheel, takePinch, dragging, onClick } = options;
  const limits = options.limits ?? ZOOM_LIMITS;
  const most = options.most ?? Number.POSITIVE_INFINITY;
  const clickDistance = options.clickDistance ?? CLICK_DISTANCE;
  const count = countSteps(options.telemetry);
  const skips = (event: Event): boolean => skip?.(event) ?? false;
  const show = (gesture: CameraGesture, before: PictureView, next: PictureView): void => {
    if (sameView(before, next)) return;
    setView(next);
    count(gesture);
  };
  const pan = (gesture: CameraGesture, dx: number, dy: number): void => {
    const now = view();
    show(gesture, now, panView(now, dx, dy, most));
  };

  const wheel = (event: WheelEvent): void => {
    if (event.defaultPrevented || skips(event)) return;
    event.preventDefault();
    if (!event.shiftKey && takeWheel?.(event) === true) return;
    const line = event.deltaMode === 1 ? WHEEL_LINE : 1;
    if (event.ctrlKey) {
      const now = view();
      show("zoom", now, zoomView(now, { x: event.clientX, y: event.clientY }, wheelFactor(event.deltaY, event.deltaMode), limits));
    } else if (event.shiftKey) pan("pan", 0 - event.deltaY * line, 0);
    else pan("pan", 0 - event.deltaX * line, 0 - event.deltaY * line);
  };

  /** The fingers that are down: two at most. A third finger is not of the gesture. */
  const fingers = new Map<number, Point>();
  const pair = (): PointerPair | undefined => {
    const [a, b] = [...fingers.values()];
    return a === undefined || b === undefined ? undefined : [a, b];
  };
  const pinch = (before: PointerPair, after: PointerPair): void => {
    if (takePinch !== undefined) {
      const was = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y);
      const is = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
      const middle = { x: (after[0].x + after[1].x) / 2, y: (after[0].y + after[1].y) / 2 };
      if (takePinch(middle, was > 0 && is > 0 ? is / was : 1)) return;
    }
    const now = view();
    show("pinch", now, pinchView(now, before, after, limits, most));
  };

  /** The last position of the mouse in a drag with the second button. */
  let held: Point | undefined;
  /** The position of the press of the first button. */
  let pressed: Point | undefined;
  const down = (event: PointerEvent): void => {
    if (skips(event)) return;
    const at = { x: event.clientX, y: event.clientY };
    if (event.pointerType === "touch") {
      if (dragging?.() === true) return;
      if (fingers.size < 2 || fingers.has(event.pointerId)) fingers.set(event.pointerId, at);
    }
    if (event.button === 0) pressed = at;
    else if (event.button === 2) {
      held = at;
      event.preventDefault();
    }
  };
  const move = (event: PointerEvent): void => {
    const at = { x: event.clientX, y: event.clientY };
    if (event.pointerType === "touch" && fingers.has(event.pointerId)) {
      const before = pair();
      fingers.set(event.pointerId, at);
      const after = pair();
      if (before !== undefined && after !== undefined) pinch(before, after);
      return;
    }
    if (held === undefined) return;
    const from = held;
    held = at;
    pan("drag", at.x - from.x, at.y - from.y);
  };
  const cancel = (event: PointerEvent): void => {
    if (event.pointerType === "touch") fingers.delete(event.pointerId);
    held = undefined;
  };
  const up = (event: PointerEvent): void => {
    cancel(event);
    if (event.button !== 0 || pressed === undefined) return;
    const from = pressed;
    pressed = undefined;
    if (isClick(from, { x: event.clientX, y: event.clientY }, clickDistance) && !skips(event)) onClick?.(event);
  };
  const menu = (event: Event): void => {
    if (!skips(event)) event.preventDefault();
  };
  const key = (event: KeyboardEvent): void => {
    if (!event.ctrlKey || event.key !== "0") return;
    event.preventDefault();
    show("reset", view(), UNIT_VIEW);
  };
  const scroll = (): void => {
    const { scrollX, scrollY } = window;
    if (scrollX === 0 && scrollY === 0) return;
    window.scrollTo(0, 0);
    pan("scroll", 0 - scrollX, 0 - scrollY);
  };

  // The gesture stops the default of a wheel, so its listener is not passive.
  window.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("contextmenu", menu);
  window.addEventListener("keydown", key);
  window.addEventListener("scroll", scroll);
  return () => {
    window.removeEventListener("wheel", wheel);
    window.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("contextmenu", menu);
    window.removeEventListener("keydown", key);
    window.removeEventListener("scroll", scroll);
  };
}

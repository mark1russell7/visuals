import { dragRoll, NO_WHEEL, wheelRoll, type WheelState } from "./roll.ts";

/** The time after the end of a drag in which the click of the same gesture comes, in milliseconds. */
export const CLICK_TIME = 500;

/** The height of one line of the wheel, in CSS pixels. Some browsers give the move of the wheel in lines. */
const WHEEL_LINE = 16;

/** A pointer that is down on the surface: its id, its first position, and what its drag did. */
interface Drag {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  /** This value is true after the drag made its step. A drag makes 1 step at most. */
  readonly rolled: boolean;
}

/**
 * This function watches the vertical drags and the wheel on a surface. It starts `onStep` for each step: 1 for a step forward, -1 for a step back.
 *
 * - A drag up of `DRAG_STEP` or more is 1 step forward, and a drag down is 1 step back. One drag makes 1 step at most.
 * - A drag that made a step stops the click that ends the same gesture. A shorter drag does not change its click.
 * - A turn of the wheel down is 1 step forward, and a turn up is 1 step back. The page does not scroll while the wheel is on the surface.
 * - A vertical drag of a finger on the surface does not scroll the page: the surface gets the touch action `pan-x pinch-zoom`.
 *
 * The function gives a function that removes the listeners and gives the surface its old touch action. `now` gives the time in milliseconds.
 */
export function watchRolls(surface: HTMLElement, onStep: (step: 1 | -1) => void, now: () => number = () => performance.now()): () => void {
  const listeners = new AbortController();
  const { signal } = listeners;
  const page = surface.ownerDocument;
  const touchAction = surface.style.touchAction;
  surface.style.touchAction = "pan-x pinch-zoom";

  let drag: Drag | undefined;
  /** The time before which a click on the surface is the end of a drag that made a step. */
  let stopClick = 0;
  let wheel: WheelState = NO_WHEEL;

  surface.addEventListener(
    "pointerdown",
    (event) => {
      stopClick = 0;
      drag = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY, rolled: false } : undefined;
    },
    { signal },
  );
  // The pointer can leave the surface in a drag, so the page gets the moves and the end.
  page.addEventListener(
    "pointermove",
    (event) => {
      if (drag === undefined || drag.id !== event.pointerId || drag.rolled) return;
      const step = dragRoll(event.clientX - drag.x, event.clientY - drag.y);
      if (step === 0) return;
      drag = { ...drag, rolled: true };
      onStep(step);
    },
    { capture: true, signal },
  );
  page.addEventListener(
    "pointerup",
    (event) => {
      if (drag === undefined || drag.id !== event.pointerId) return;
      if (drag.rolled) stopClick = now() + CLICK_TIME;
      drag = undefined;
    },
    { capture: true, signal },
  );
  page.addEventListener(
    "pointercancel",
    (event) => {
      if (drag?.id === event.pointerId) drag = undefined;
    },
    { capture: true, signal },
  );
  surface.addEventListener(
    "click",
    (event) => {
      const stop = now() < stopClick;
      stopClick = 0;
      if (!stop) return;
      // The gesture was a roll, not a press: no listener of the surface or of its parents gets the click.
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true, signal },
  );
  surface.addEventListener(
    "wheel",
    (event) => {
      // A pinch on a trackpad comes as a wheel with the control key. A horizontal move is not for the tube.
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? WHEEL_LINE : event.deltaMode === 2 ? Math.max(surface.clientHeight, 1) : 1;
      const next = wheelRoll(wheel, event.deltaY * unit, now());
      wheel = next.state;
      if (next.step !== 0) onStep(next.step);
    },
    { passive: false, signal },
  );

  return () => {
    listeners.abort();
    surface.style.touchAction = touchAction;
  };
}

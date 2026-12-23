import type { Point } from "@mark1russell7/layout-contract";
import { toPicture, type PictureView } from "./camera.ts";
import { countDrags, type CameraTelemetry, type DragEnd } from "./gesture-telemetry.ts";

/** The frame of a drag: the picture, or the screen for an element that the camera does not move. */
export type DragFrame = "picture" | "screen";

/** A drag of an element. */
export interface PictureDrag {
  /** The id of the pointer that started the drag. The moves and the release of a different pointer are not of the drag. */
  readonly pointer: number;
  readonly frame: DragFrame;
  /** The start point, in the units of the frame. */
  readonly start: Point;
}

/** The drag of a page. A page has one drag at a time, thus a second finger does not start a second drag. */
export interface PictureDrags {
  /**
   * This function starts the drag of a pointer at a screen point. It gives `undefined` during the drag of a different pointer.
   * A press of the same pointer replaces its drag, because the page did not get the release of that drag.
   */
  start(pointer: number, at: Point, frame?: DragFrame): PictureDrag | undefined;
  /**
   * This function gives the move of a drag from its start to a screen point, in the units of its frame.
   * It uses the view of this moment, so the element stays below the pointer after a move or a zoom of the camera.
   */
  delta(drag: PictureDrag, at: Point): Point;
  /** This function ends a drag. The end of a drag that a new drag replaced does nothing. */
  end(drag: PictureDrag): void;
  /** This function tells if a drag runs. */
  running(): boolean;
  /** This function tells if the drag of a different pointer runs. */
  heldFrom(pointer: number): boolean;
}

/** This function makes the drag of a page. `view` gives the view of the camera at each moment. */
export function createDrags(view: () => PictureView): PictureDrags {
  let current: PictureDrag | undefined;
  const pointIn = (frame: DragFrame, at: Point): Point => (frame === "screen" ? { x: at.x, y: at.y } : toPicture(view(), at));
  const heldFrom = (pointer: number): boolean => current !== undefined && current.pointer !== pointer;
  return {
    start: (pointer, at, frame = "picture") => {
      if (heldFrom(pointer)) return undefined;
      current = { pointer, frame, start: pointIn(frame, at) };
      return current;
    },
    delta: (drag, at) => {
      const now = pointIn(drag.frame, at);
      return { x: now.x - drag.start.x, y: now.y - drag.start.y };
    },
    end: (drag) => {
      if (current === drag) current = undefined;
    },
    running: () => current !== undefined,
    heldFrom,
  };
}

/** The options of `dragElement`. */
export interface DragElementOptions {
  /** The drag of the page. All the elements of a page share one. */
  readonly drags: PictureDrags;
  /** This function gives the frame of the element at the start of a drag. The default is the picture. */
  readonly frame?: (() => DragFrame) | undefined;
  readonly onStart: () => void;
  /** This function gets the move from the start of the drag, in the units of the frame. It is not the move from the last event. */
  readonly onMove: (dx: number, dy: number) => void;
  /** This function gets the end of each drag one time. An `onStart` that throws also gets its end. */
  readonly onEnd: () => void;
  /** The meter of the page, for the count of the drags. */
  readonly telemetry?: CameraTelemetry | undefined;
}

/** This function takes the focus from a text field out of an element. The browser does not do it for a press whose default is stopped. */
function leaveField(element: HTMLElement): void {
  const active = document.activeElement as HTMLElement | null;
  if (active === null || active === document.body || element.contains(active)) return;
  if (active.tagName === "TEXTAREA" || active.tagName === "INPUT" || active.isContentEditable) active.blur();
}

/**
 * This function lets a person drag an element with the first button of a mouse, a pen or one finger. It gives the function that stops this.
 *
 * - The drag follows only the pointer that started it.
 * - The moves come from the window, so the drag continues when the pointer leaves the element.
 * - The drag ends at the release, at a stop by the browser, and when the page stops the gesture of the element.
 */
export function dragElement(element: HTMLElement, options: DragElementOptions): () => void {
  const { drags, onStart, onMove, onEnd } = options;
  const count = countDrags(options.telemetry);
  let drag: PictureDrag | undefined;

  const move = (event: PointerEvent): void => {
    if (drag === undefined || event.pointerId !== drag.pointer) return;
    const by = drags.delta(drag, { x: event.clientX, y: event.clientY });
    onMove(by.x, by.y);
  };
  const finish = (end: DragEnd, error?: unknown): void => {
    if (drag === undefined) return;
    drags.end(drag);
    drag = undefined;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    count(end, error);
    onEnd();
  };
  const up = (event: PointerEvent): void => {
    if (event.pointerId === drag?.pointer) finish("release");
  };
  const cancel = (event: PointerEvent): void => {
    if (event.pointerId === drag?.pointer) finish("cancel");
  };
  const down = (event: PointerEvent): void => {
    if (event.button !== 0 || drag !== undefined) return;
    drag = drags.start(event.pointerId, { x: event.clientX, y: event.clientY }, options.frame?.());
    if (drag === undefined) return;
    // The listeners come before `onStart`. Without them, a start that throws gets no release, and no other drag can start.
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    try {
      onStart();
    } catch (error) {
      finish("fault", error);
      throw error;
    }
    leaveField(element);
    event.preventDefault();
  };

  element.addEventListener("pointerdown", down);
  return () => {
    element.removeEventListener("pointerdown", down);
    finish("removed");
  };
}

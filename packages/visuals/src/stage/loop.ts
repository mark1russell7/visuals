/** The loop of the pictures of a stage. It makes a picture only after a change, and it makes none while the stage is off the screen. */
export interface FrameLoop {
  /** This function asks for one picture. The loop makes it with the next picture of the browser. */
  invalidate(): void;
  /** This function tells the loop if the stage is on the screen. A stage that comes back gets one picture immediately. */
  setOnScreen(onScreen: boolean): void;
  /** This function stops the loop. It makes no picture after this call. */
  dispose(): void;
}

/** The time of the first picture after a pause, in seconds. The loop does not know the time since the picture before. */
export const FIRST_STEP: number = 1 / 60;

/** The longest time of one step, in seconds. A slow picture does not make a large jump. */
export const LONGEST_STEP = 0.1;

/**
 * This function makes the loop of the pictures of a stage.
 *
 * - `draw` makes one picture. It gets the time of the browser in milliseconds, and the time since the picture before in seconds.
 * - `draw` gives true while a part continues to change. The loop then makes the next picture.
 * - While the stage is off the screen, the loop makes no picture, also for a part that continues to change.
 * - A stage that comes back gets a picture. A pause does not count as time: the next step has the time `FIRST_STEP`.
 */
export function frameLoop(draw: (now: number, seconds: number) => boolean): FrameLoop {
  let frame = 0;
  let lastTime = 0;
  let onScreen = true;
  let disposed = false;

  function tick(now: number): void {
    frame = 0;
    if (disposed) return;
    const seconds = lastTime === 0 ? FIRST_STEP : Math.min((now - lastTime) / 1000, LONGEST_STEP);
    const active = draw(now, seconds);
    lastTime = active ? now : 0;
    if (active) invalidate();
  }
  function invalidate(): void {
    if (frame === 0 && !disposed && onScreen) frame = requestAnimationFrame(tick);
  }

  return {
    invalidate,
    setOnScreen(next: boolean): void {
      if (next === onScreen) return;
      onScreen = next;
      if (next) {
        // The stage did not make the pictures of the changes that came during the pause.
        invalidate();
        return;
      }
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    },
    dispose(): void {
      disposed = true;
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}

/** The margin around the window of the browser in which an element counts as on the screen. It is a CSS length. */
export const ON_SCREEN_MARGIN = "100px";

/**
 * This function watches if an element is on the screen. It starts `onChange` when the element goes off the screen, and when it comes back.
 *
 * - An element is on the screen when a part of it is in the window of the browser, or nearer to it than `ON_SCREEN_MARGIN`.
 * - Thus an element that comes into view has its picture before a person sees it.
 * - At the start, the element counts as on the screen. Thus a first report of "on the screen" starts nothing.
 * - A browser with no `IntersectionObserver` gives no report: the element stays on the screen.
 *
 * The function gives a function that stops the watch.
 */
export function watchOnScreen(element: Element, onChange: (onScreen: boolean) => void): () => void {
  if (typeof IntersectionObserver !== "function") return () => undefined;
  let onScreen = true;
  const observer = new IntersectionObserver(
    (entries) => {
      // The last entry is the newest report.
      const last = entries[entries.length - 1];
      if (last === undefined || last.isIntersecting === onScreen) return;
      onScreen = last.isIntersecting;
      onChange(onScreen);
    },
    { rootMargin: ON_SCREEN_MARGIN },
  );
  observer.observe(element);
  return () => observer.disconnect();
}

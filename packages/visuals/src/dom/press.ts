/** The start of a part of a page: an early click on a button, and a part that starts when a person comes near it. */

/** The name of the User Timing entry of an early click: from the click to the time when the page listens. `detail` has the id of the button. */
export const PRESS_MEASURE = "page.press.wait";

/**
 * This function tells that the page listens to a button with the attribute `data-press` in its HTML. An early click then operates one time.
 * Before that, a small script of the page keeps the early click. It makes the button busy, and it writes the time of the click in the attribute.
 * A disabled button ignores its click, so a page that failed uses this function too. It gives true when the button had an early click.
 */
export function pressReady(button: HTMLElement): boolean {
  const at = button.getAttribute("data-press");
  button.removeAttribute("data-press");
  button.removeAttribute("aria-busy");
  if (!at) return false;
  const start = Number(at);
  // An attribute with no time still has a click: the click counts more than its measure.
  if (Number.isFinite(start)) performance.measure(PRESS_MEASURE, { start, detail: { button: button.id } });
  button.click();
  return true;
}

/**
 * This function starts `start` one time, when the element comes near the screen (600 px). A page loads the data or the library of a part with it.
 * Thus the start of the page has only what the first view shows. `signal` ends the wait, for example when the page draws the part again.
 * A browser with no IntersectionObserver starts at once. A hidden element does not come near the screen, so it does not start.
 */
export function whenNear(element: Element, start: () => void, signal?: AbortSignal): void {
  if (signal?.aborted === true) return;
  if (typeof IntersectionObserver === "undefined") {
    start();
    return;
  }
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      start();
    },
    { rootMargin: "600px 0px" },
  );
  signal?.addEventListener("abort", () => seen.disconnect(), { once: true });
  seen.observe(element);
}

import type { ChartSize } from "./frame.ts";
import { titleOf, type AxisTitles } from "./parts.ts";

const SVG = "http://www.w3.org/2000/svg";

/** The box of the sign of a part in a legend and in a readout. */
export const KEY_BOX = "0 0 16 10";

/** The line of a sign. */
export const KEY_LINE = "M1 5H15";

/** The space between the plot and a text of an axis, in CSS pixels. */
export const TICK_GAP = 6;

/** The smallest space between two texts of a horizontal axis, in CSS pixels. */
export const TEXT_GAP = 8;

/** The attributes of a new element of a picture. */
export type ChartAttributes = Readonly<Record<string, string | number>>;

/** The functions that make the elements of a chart in one page. */
export interface ChartElements {
  /** This function makes an HTML element with a class. */
  make<K extends keyof HTMLElementTagNameMap>(tag: K, name: string): HTMLElementTagNameMap[K];
  /** This function makes an element of a picture with a class and attributes. */
  shape<K extends keyof SVGElementTagNameMap>(tag: K, name: string, attributes?: ChartAttributes): SVGElementTagNameMap[K];
  /** This function makes a text of an axis. */
  text(content: string, attributes: ChartAttributes): SVGTextElement;
  /** This function makes the sign of a part: a small picture with the classes of the part. Thus the sign has the look of the part in each theme. */
  sign(...parts: SVGElement[]): SVGSVGElement;
}

/** This function gives the functions that make the elements of a chart in a page. */
export function chartElements(page: Document): ChartElements {
  const shape = <K extends keyof SVGElementTagNameMap>(tag: K, name: string, attributes: ChartAttributes = {}): SVGElementTagNameMap[K] => {
    const element = page.createElementNS(SVG, tag);
    element.setAttribute("class", name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    return element;
  };
  return {
    make: (tag, name) => {
      const element = page.createElement(tag);
      element.className = name;
      return element;
    },
    shape,
    text: (content, attributes) => {
      const element = shape("text", "visuals-chart-tick", attributes);
      element.textContent = content;
      return element;
    },
    sign: (...parts) => {
      const element = shape("svg", "visuals-chart-key", { viewBox: KEY_BOX, "aria-hidden": "true", focusable: "false" });
      element.append(...parts);
      return element;
    },
  };
}

/** This function sets an attribute only when its value changes. */
export function setAttribute(target: Element, name: string, value: string): void {
  if (target.getAttribute(name) !== value) target.setAttribute(name, value);
}

/** This function makes the element of the title of an axis. It has no text yet, so it is hidden. */
export function axisTitle(make: ChartElements["make"]): HTMLParagraphElement {
  const title = make("p", "visuals-chart-title");
  title.hidden = true;
  return title;
}

/** This function shows the title of an axis in its element. An axis with no title has no space in the chart. */
export function showTitle(target: HTMLElement, axis: keyof AxisTitles, titles: AxisTitles | undefined): void {
  const text = titleOf(titles, axis);
  target.hidden = text === undefined;
  target.textContent = text ?? "";
  setAttribute(target, "data-axis", axis);
}

/** This function gives the box of a text of a picture. A browser with no layout gives no box. */
export const textBox = (text: SVGTextElement): DOMRect | undefined => (typeof text.getBBox === "function" ? text.getBBox() : undefined);

/**
 * This function gives the space that the texts of the axis of the values need at the left of a plot, in CSS pixels.
 * A picture that is not in view has no measure. Then the function gives `left`, the space that the plot has.
 */
export function leftFor(texts: readonly SVGTextElement[], left: number): number {
  return leftForWidths(
    texts.map((text) => textBox(text)?.width ?? 0),
    left,
  );
}

/** This function gives the same space as `leftFor`, from the widths of the texts. The width 0 is a text with no measure. */
export function leftForWidths(widths: readonly number[], left: number): number {
  const widest = Math.max(0, ...widths);
  return widest > 0 ? Math.ceil(widest) + TICK_GAP + 2 : left;
}

/** The part of a horizontal line that a text has. */
export interface TextSpan {
  readonly x: number;
  readonly width: number;
}

/**
 * This function gives the distance of the texts that stay on a horizontal axis: 1 for each text, 2 for each second text.
 * With that distance, no text touches the text before it. A text with no measure touches no text.
 */
export function thinEvery(boxes: readonly (TextSpan | undefined)[]): number {
  const clear = (every: number): boolean => {
    let end = -Infinity;
    for (let at = 0; at < boxes.length; at += every) {
      const box = boxes[at];
      // A picture that is not in view has no measure.
      if (box === undefined || box.width === 0) return true;
      if (box.x < end + TEXT_GAP) return false;
      end = box.x + box.width;
    }
    return true;
  };
  let every = 1;
  while (every < boxes.length && !clear(every)) every += 1;
  return every;
}

/**
 * This function removes the texts of a horizontal axis that touch the text before them.
 * It keeps the first text and each text at an equal count after it, so the texts that stay have equal distances.
 */
export function thinTexts(texts: readonly SVGTextElement[]): void {
  const every = thinEvery(texts.map(textBox));
  texts.forEach((item, at) => {
    if (at % every !== 0) item.remove();
  });
}

/**
 * This function draws a chart again when the size of its plot changes, and after the fonts of the page load.
 * The picture has the width of its container. A font that loads later changes the widths of the texts of an axis.
 * `drawn` gives the size of the picture that the chart has. The function that it gives stops the watch.
 */
export function followSize(plot: HTMLElement, drawn: () => ChartSize | undefined, draw: () => void): () => void {
  const page = plot.ownerDocument;
  const view = page.defaultView;
  let on = true;
  const observer =
    typeof view?.ResizeObserver === "function"
      ? new view.ResizeObserver(() => {
          const size = drawn();
          if (on && (plot.clientWidth !== size?.width || plot.clientHeight !== size?.height)) draw();
        })
      : undefined;
  observer?.observe(plot);
  void page.fonts?.ready.then(() => {
    if (on) draw();
  });
  return () => {
    on = false;
    observer?.disconnect();
  };
}

/** This function tells if an element has the focus. An element in a shadow tree has the focus in the root of that tree. */
export function hasFocus(element: Element): boolean {
  return (element.getRootNode() as Document | ShadowRoot).activeElement === element;
}

/** This function gives the focus to an element that a person used, or to the element in its place. The page does not scroll. */
export function giveFocus(element: HTMLElement): void {
  element.focus({ preventScroll: true });
}

/** The attribute of an element that has its focus from a pointer. The style sheet shows no focus ring on its chart. */
const PRESSED = "data-pressed";

/**
 * This function gives the focus to the slider of a chart after a press of a pointer in its plot.
 * A browser shows the focus ring of a slider also after a press, because a slider takes keys. The attribute `data-pressed` tells
 * the style sheet that no key came yet. The first key and the loss of the focus remove the attribute.
 */
export function pressFocus(element: HTMLElement): void {
  giveFocus(element);
  if (!hasFocus(element) || element.hasAttribute(PRESSED)) return;
  element.setAttribute(PRESSED, "");
  const stop = new AbortController();
  const on = { signal: stop.signal };
  const end = (): void => {
    element.removeAttribute(PRESSED);
    stop.abort();
  };
  element.addEventListener("keydown", end, on);
  element.addEventListener(
    "blur",
    () => {
      // A window that a person leaves keeps its element with the focus. The focus comes back with no key.
      if (!hasFocus(element)) end();
    },
    on,
  );
}

/**
 * This function gives the one tab stop of a list to one of its items. The arrow keys of the list give the focus to the other items.
 * With `focus`, the item also gets the focus.
 */
export function tabStop(items: readonly HTMLElement[], item: HTMLElement, focus: boolean): void {
  for (const one of items) setAttribute(one, "tabindex", one === item ? "0" : "-1");
  if (focus) item.focus();
}

/**
 * This function connects the pointer and the keys of a chart to its choice: the index of one item of the chart.
 * A pointer chooses the item that `under` gives. The slider `range` gives the items to a keyboard and to a screen reader.
 * The key `Escape` and the loss of the focus remove the choice. A click or a tap in the plot keeps the focus, so its item stays.
 * The function that it gives removes the listeners.
 */
export function followChoice(
  plot: HTMLElement,
  range: HTMLInputElement,
  under: (event: PointerEvent) => number | undefined,
  chosen: () => number | undefined,
  choose: (index: number | undefined) => void,
): () => void {
  const stop = new AbortController();
  const on = { signal: stop.signal };
  plot.addEventListener("pointermove", (event) => void choose(under(event)), on);
  plot.addEventListener(
    "pointerdown",
    (event) => {
      const index = under(event);
      choose(index);
      // The arrow keys then continue from the item of the pointer.
      if (index !== undefined && !range.disabled) pressFocus(range);
    },
    on,
  );
  plot.addEventListener(
    "mousedown",
    (event) => {
      // The default of this event takes the focus from the slider. The loss of the focus removes the choice.
      if (hasFocus(range)) event.preventDefault();
    },
    on,
  );
  plot.addEventListener(
    "pointerleave",
    (event) => {
      // A touch has no pointer that stays, so its item stays. The item of a slider with the focus stays too.
      if (event.pointerType === "mouse" && !hasFocus(range)) choose(undefined);
    },
    on,
  );
  range.addEventListener("input", () => void choose(Number(range.value)), on);
  range.addEventListener(
    "focus",
    () => {
      if (chosen() === undefined) choose(Number(range.value));
    },
    on,
  );
  range.addEventListener("blur", () => void choose(undefined), on);
  range.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") choose(undefined);
    },
    on,
  );
  return () => {
    stop.abort();
  };
}

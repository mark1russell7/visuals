import { chartElements, setAttribute as set } from "./dom.ts";
import { HELD_WORDS, heldPicture, heldValueText, type HeldBar, type HeldFormat, type HeldPicture, type HeldWords } from "./held-model.ts";
import { omissionLog, type ChartLogger } from "./log.ts";

/** The parts of the look of a held bar that change with the data. */
export interface HeldBarLook {
  /** The name of the bar for a person who does not see it. A look with no name keeps the name of the bar. */
  readonly label?: string | undefined;
  /** The end of the track. Give the same scale to each bar of a table, for example from `heldScale`. A look with no scale keeps the scale of the bar. */
  readonly scale?: number | undefined;
  /** The text of an amount, for example with its unit. A look with no format keeps the format of the bar. */
  readonly format?: HeldFormat | undefined;
}

/** The options of the view of a held bar. */
export interface HeldBarOptions extends HeldBarLook {
  /** The name of the bar for a person who does not see it, for example "The battery time of the router". */
  readonly label: string;
  /** The first values of the bar. */
  readonly bar: HeldBar;
  /** The words of the bar. The default is `HELD_WORDS`. */
  readonly words?: Partial<HeldWords> | undefined;
  /**
   * The logger of the warnings about values with a fault. Give the logger of the page, for example `diagnostics` of otel-ts.
   * With no logger, the warnings go to otel-ts in Node, and nowhere in a browser.
   */
  readonly logger?: ChartLogger | undefined;
}

/** The view of a held bar in a page: a text with each value, and a thin bar below it. */
export interface HeldBarView {
  /** The element of the bar. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the picture that the view shows. */
  picture(): HeldPicture;
  /** This function sets new values, and optionally a new look. A part of the look that it does not get stays. */
  setData(bar: HeldBar, look?: HeldBarLook): void;
  /** This function removes the bar from the page. */
  dispose(): void;
}

/** The place of the thin bar in the picture, which is 14 CSS pixels high: 8 pixels high, with round ends. The tick of the need goes above and below it. */
const BAR = { y: 3, height: 8, rx: 4 } as const;

/** This function gives the text of a fraction of the track as a percent of the width of the picture. */
const percent = (fraction: number): string => `${String(Math.round(fraction * 10_000) / 100)}%`;

/** This function shows or hides a part of the picture. An element of a picture has no property `hidden`. */
const shown = (part: SVGElement, on: boolean): void => set(part, "display", on ? "inline" : "none");

/**
 * This function makes a held bar in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The text tells the held amount, the need, the best case and the gap, so the bar is not the only source of a value.
 * The picture has the held part, the part up to the best case, a dashed gap to the need and a tick at the need. A screen reader skips it and reads the text.
 * The view writes no inline style and no HTML from the data. Values with a fault show the fault, and the view logs a warning with the fault.
 */
export function createHeldBar(container: HTMLElement, options: HeldBarOptions): HeldBarView {
  const { make, shape } = chartElements(container.ownerDocument);
  const words: HeldWords = { ...HELD_WORDS, ...options.words };
  const log = omissionLog("held", options.logger);
  let bar = options.bar;
  let label = options.label;
  let scale = options.scale ?? 0;
  let format = options.format ?? heldValueText;
  let picture = heldPicture(bar, scale, format, words);

  const element = make("div", "visuals-chart visuals-held");
  element.setAttribute("role", "group");
  const text = make("p", "visuals-held-text");
  const svg = shape("svg", "visuals-held-picture", { "aria-hidden": "true", focusable: "false" });
  const track = shape("rect", "visuals-held-track", { ...BAR, x: 0, width: "100%" });
  const most = shape("rect", "visuals-held-up-to", { ...BAR, x: 0 });
  const held = shape("rect", "visuals-held-held", { ...BAR, x: 0 });
  const gap = shape("rect", "visuals-held-gap", BAR);
  const need = shape("line", "visuals-held-need", { y1: 1, y2: 13 });
  svg.append(track, most, held, gap, need);
  element.append(text, svg);

  function draw(): void {
    set(element, "data-state", picture.state);
    set(element, "aria-label", label);
    text.textContent = picture.text;
    set(held, "width", percent(picture.held));
    set(most, "width", percent(picture.upTo));
    shown(most, picture.upTo > picture.held);
    shown(gap, picture.gap !== undefined);
    set(gap, "x", percent(picture.gap?.from ?? 0));
    set(gap, "width", percent((picture.gap?.to ?? 0) - (picture.gap?.from ?? 0)));
    set(need, "x1", percent(picture.need));
    set(need, "x2", percent(picture.need));
    void log(label, picture.faults);
  }

  container.append(element);
  draw();
  let on = true;

  return {
    element,
    picture: () => picture,
    setData(next, look): void {
      bar = next;
      label = look?.label ?? label;
      scale = look?.scale ?? scale;
      format = look?.format ?? format;
      picture = heldPicture(bar, scale, format, words);
      draw();
    },
    dispose(): void {
      if (!on) return;
      on = false;
      element.remove();
    },
  };
}

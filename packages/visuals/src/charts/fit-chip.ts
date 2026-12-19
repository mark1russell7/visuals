import { chartElements, setAttribute as set } from "./dom.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import type { ChartOmission } from "./parts.ts";

/**
 * The tones of the status palette, from good to critical, and `unknown` for a fit that nobody knows.
 * A tone is a state, not a series: a chart does not use the color of a tone for a series.
 */
export const FIT_TONES = ["good", "warning", "serious", "critical", "unknown"] as const;

/** A tone of the status palette. */
export type FitTone = (typeof FIT_TONES)[number];

/** One fit chip: the word of the fit and its tone. The word tells the fit, so the color is not the only source. */
export interface FitChip {
  /** The word of the fit, for example "fits at idle". */
  readonly word: string;
  readonly tone: FitTone;
}

/**
 * The shape of the sign of each tone, as the path of a picture of 12 by 12 units.
 * Each tone has a different shape: a check, a triangle, a diamond, a cross and a ring.
 * Thus a person who does not see the colors sees the tone.
 */
export const FIT_SIGNS: Readonly<Record<FitTone, string>> = {
  good: "M2 6.5L5 9.5L10 3",
  warning: "M6 1.5L11 10.5H1Z",
  serious: "M6 1L11 6L6 11L1 6Z",
  critical: "M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5",
  unknown: "M6 2A4 4 0 1 1 5.99 2Z",
};

const isTone = (value: unknown): value is FitTone => typeof value === "string" && (FIT_TONES as readonly string[]).includes(value);

/**
 * This function gives the chip that the view shows, and the faults of a chip.
 * A tone that the palette does not have gives the tone `unknown`. A chip with no word gets the word of its tone, so it does not show only a color.
 */
export function fitChipOf(chip: FitChip): { readonly chip: FitChip; readonly faults: readonly ChartOmission[] } {
  const faults: ChartOmission[] = [];
  const tone: FitTone = isTone(chip.tone) ? chip.tone : "unknown";
  if (tone !== chip.tone) faults.push({ part: "tone", message: `the tone ${String(chip.tone)} is not in the status palette, so the chip has the tone unknown` });
  const word = typeof chip.word === "string" ? chip.word.trim() : "";
  if (word === "") faults.push({ part: "word", message: `the chip has no word, so it has the word of its tone ${tone}` });
  return { chip: { word: word === "" ? tone : word, tone }, faults };
}

/** The options of the view of a fit chip. */
export interface FitChipOptions {
  readonly chip: FitChip;
  /**
   * The logger of the warnings about a chip with a fault. Give the logger of the page, for example `diagnostics` of otel-ts.
   * With no logger, the warnings go to otel-ts in Node, and nowhere in a browser.
   */
  readonly logger?: ChartLogger | undefined;
}

/** The view of a fit chip in a page. */
export interface FitChipView {
  /** The element of the chip. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the chip that the view shows. */
  chip(): FitChip;
  /** This function sets a new chip. */
  setChip(chip: FitChip): void;
  /** This function removes the chip from the page. */
  dispose(): void;
}

/**
 * This function makes a fit chip in a container of a page.
 * The chip has a sign in the color of its tone, and the word in the color of the text.
 * The style sheet `@mark1russell7/visuals/charts.css` draws it. The view writes no inline style and no HTML from the data.
 * A chip with a fault shows a word all the same, and the view logs a warning with the fault.
 */
export function createFitChip(container: HTMLElement, options: FitChipOptions): FitChipView {
  const { make, shape } = chartElements(container.ownerDocument);
  const log = omissionLog("chip", options.logger);
  let shown = fitChipOf(options.chip);

  const element = make("span", "visuals-chart visuals-chip");
  const sign = shape("svg", "visuals-chip-sign", { viewBox: "0 0 12 12", "aria-hidden": "true", focusable: "false" });
  const path = shape("path", "visuals-chip-shape");
  sign.append(path);
  const word = make("span", "visuals-chip-word");
  element.append(sign, word);

  function draw(): void {
    set(element, "data-tone", shown.chip.tone);
    set(path, "d", FIT_SIGNS[shown.chip.tone]);
    word.textContent = shown.chip.word;
    void log(shown.chip.word, shown.faults);
  }

  container.append(element);
  draw();
  let on = true;

  return {
    element,
    chip: () => shown.chip,
    setChip(chip): void {
      shown = fitChipOf(chip);
      draw();
    },
    dispose(): void {
      if (!on) return;
      on = false;
      element.remove();
    },
  };
}

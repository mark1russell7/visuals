import { adoptStyle, compactStyle } from "../adopt-style.ts";
import { titleStrokes } from "../tube.ts";
import type { LabelsContent } from "./layer.ts";

/** The glow of the titles of a layer of labels: strokes around the letters with no blur (`titleStrokes`). */
export interface TitlesGlow {
  readonly color: string;
  /** The strength of the glow, from 0 to 1. */
  readonly strength: number;
  /** The kinds of the labels that are titles (`kind` of a label). Each other label stays plain, so a small text stays easy to read. */
  readonly kinds: readonly string[];
}

/** The names of the two strokes in the custom properties of the style, the widest stroke first. */
const STROKES = ["wide", "near"] as const;

/** The parts of a stroke in the custom properties of the style. */
const PARTS = ["color", "width", "opacity"] as const;

/**
 * The style of a title with a glow. A width is a share of the height of a line, and the height of a line of a label is 1.25em.
 * A label with a highlight has a surface, so its strokes go. The system colors have no glow.
 */
const GLOW_STYLE: string = compactStyle(`
.visuals-label[data-glow] {
  text-shadow: none;
}
.visuals-label[data-glow]::before,
.visuals-label[data-glow]::after {
  content: attr(data-glow);
  position: absolute;
  z-index: -1;
  inset: 0;
  padding: inherit;
  color: transparent;
  -webkit-text-stroke: calc(var(--labels-glow-wide-width) * 1.25em) var(--labels-glow-wide-color);
  opacity: var(--labels-glow-wide-opacity);
}
.visuals-label[data-glow]::after {
  -webkit-text-stroke: calc(var(--labels-glow-near-width) * 1.25em) var(--labels-glow-near-color);
  opacity: var(--labels-glow-near-opacity);
}
.visuals-label-hovered[data-glow]::before,
.visuals-label-hovered[data-glow]::after,
.visuals-label-selected[data-glow]::before,
.visuals-label-selected[data-glow]::after {
  content: none;
}
@media (forced-colors: active) {
  .visuals-label[data-glow]::before,
  .visuals-label[data-glow]::after {
    content: none;
  }
}`);

/**
 * This function gives the titles of a layer of labels a glow, or removes it. A light page gives no glow. The places of the labels stay.
 *
 * It uses a constructed style sheet and the CSS object model, so a page with a strict content security policy accepts it.
 */
export function glowTitles(layer: Pick<LabelsContent, "element">, glow: TitlesGlow | undefined): void {
  const { element } = layer;
  const strokes = glow === undefined ? [] : titleStrokes(glow.color, 1, glow.strength);
  const on = strokes.length > 0 && adoptStyle(element.getRootNode() as Document | ShadowRoot, GLOW_STYLE);
  STROKES.forEach((name, index) => {
    const stroke = on ? strokes[index] : undefined;
    for (const part of PARTS) {
      const property = `--labels-glow-${name}-${part}`;
      if (stroke === undefined) element.style.removeProperty(property);
      else element.style.setProperty(property, String(stroke[part]));
    }
  });
  for (const label of element.querySelectorAll<HTMLElement>(".visuals-label")) {
    if (on && glow?.kinds.includes(label.dataset["kind"] ?? "") === true) label.dataset["glow"] = label.textContent;
    else delete label.dataset["glow"];
  }
}

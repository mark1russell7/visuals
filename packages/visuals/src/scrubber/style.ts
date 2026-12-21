import SCRUBBER_CSS from "../../styles/scrubber.css?raw";
import { adoptStyle, compactStyle } from "../adopt-style.ts";

/**
 * The style sheet of the scrubber as text, for a page that cannot load `styles/scrubber.css`.
 * A page with a strict policy for style sheets can then use the scrubber with no inline copy of its own.
 *
 * The text comes from the file `styles/scrubber.css` with no comment, so the file is the one source of the rules.
 * A bundler gives the file as text: Vite with the query `?raw`, and the build of this package with the same query.
 */
export const SCRUBBER_STYLE: string = compactStyle(SCRUBBER_CSS);

/**
 * This function gives the style sheet of the scrubber to a document or a shadow root, one time for each.
 * It uses a constructed style sheet, so it adds no element and no inline style.
 * It gives `false` in a browser with no constructed style sheets.
 */
export function adoptScrubberStyle(root: Document | ShadowRoot): boolean {
  return adoptStyle(root, SCRUBBER_STYLE);
}

import SCRUBBER_CSS from "../../styles/scrubber.css?raw";

/** This function gives the text of a style sheet with no comment, with each run of white space as one space. */
function compactStyle(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
}

/**
 * The style sheet of the scrubber as text, for a page that cannot load `styles/scrubber.css`.
 * A page with a strict policy for style sheets can then use the scrubber with no inline copy of its own.
 *
 * The text comes from the file `styles/scrubber.css` with no comment, so the file is the one source of the rules.
 * A bundler gives the file as text: Vite with the query `?raw`, and the build of this package with the same query.
 */
export const SCRUBBER_STYLE: string = compactStyle(SCRUBBER_CSS);

const adopted = new WeakSet<Document | ShadowRoot>();

/**
 * This function gives the style sheet of the scrubber to a document or a shadow root, one time for each.
 * It uses a constructed style sheet, so it adds no element and no inline style.
 * It gives `false` in a browser with no constructed style sheets.
 */
export function adoptScrubberStyle(root: Document | ShadowRoot): boolean {
  if (adopted.has(root)) return true;
  const view = ("defaultView" in root ? root : root.ownerDocument).defaultView;
  if (typeof view?.CSSStyleSheet !== "function" || !Array.isArray(root.adoptedStyleSheets)) return false;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(SCRUBBER_STYLE);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  adopted.add(root);
  return true;
}

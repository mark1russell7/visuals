/** This function gives the text of a style sheet with no comment, with each run of white space as one space. */
export function compactStyle(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim();
}

/** The texts of the style sheets that each document and each shadow root has. */
const adopted = new WeakMap<Document | ShadowRoot, Set<string>>();

/**
 * This function gives a style sheet to a document or a shadow root, one time for each text.
 * It uses a constructed style sheet, so it adds no element and no inline style. A page with a strict policy for style sheets accepts it.
 * It gives `false` in a browser with no constructed style sheets.
 */
export function adoptStyle(root: Document | ShadowRoot, css: string): boolean {
  const texts = adopted.get(root) ?? new Set<string>();
  if (texts.has(css)) return true;
  const view = ("defaultView" in root ? root : root.ownerDocument).defaultView;
  if (typeof view?.CSSStyleSheet !== "function" || !Array.isArray(root.adoptedStyleSheets)) return false;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  adopted.set(root, texts.add(css));
  return true;
}

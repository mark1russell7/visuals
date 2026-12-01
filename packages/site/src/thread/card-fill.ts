/** The parts of a DOM node that `fillCard` uses. A test gives plain objects with these parts. */
export interface FillNode {
  readonly parentNode: unknown;
  remove(): void;
  before(...nodes: FillNode[]): void;
}

/** The parts of the card element that `fillCard` uses. */
export interface FillParent<N extends FillNode> {
  readonly childNodes: Iterable<N>;
  append(...nodes: N[]): void;
}

/**
 * This function puts new rows into the card, and keeps the node of the page (`cardMore`) at the end.
 *
 * - The function removes each old row, but not the node of the page. Thus the node stays in the document, and its focus, typed text and scroll stay.
 * - When the node is not in the card, the function adds it after the rows.
 * - With no node, the card has only the rows.
 */
export function fillCard<N extends FillNode>(card: FillParent<N>, rows: readonly N[], more: N | undefined): void {
  for (const child of [...card.childNodes]) if (child !== more) child.remove();
  if (more === undefined) {
    card.append(...rows);
    return;
  }
  if (more.parentNode === card) {
    more.before(...rows);
    return;
  }
  card.append(...rows, more);
}

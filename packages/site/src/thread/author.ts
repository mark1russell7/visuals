// The author badge of a card: who wrote an entry, a message or a thread. The page tells the kind of the author, and the view does not guess it.
import type { ThreadLegend } from "./document.ts";

/** The author of a box, for the badge of its card. */
export interface ThreadAuthor {
  /** The words of the badge: a name, or `UNKNOWN_AUTHOR`. */
  readonly text: string;
  /** This value is false when the page does not know the author. The badge then has the color of quiet text. */
  readonly known: boolean;
  /** This value is true for an author whose kind has a name in the legend, for example the owner of the page. The badge then has the accent. */
  readonly named: boolean;
}

/** The words of the badge of an author that the page does not know. */
export const UNKNOWN_AUTHOR = "Unknown author";

/** The kinds of authors with a name of their own in `data.author`. */
export const AUTHOR_KINDS = ["person", "session"] as const;

/**
 * This function gives the author of a box, from its `data.authorKind` and its `data.author`.
 *
 * - A box with no kind has no author, so its card has no badge.
 * - A kind that the legend names has the name of the legend. The field `data.author` does not change that name.
 * - A person and a session have the name of `data.author`.
 * - The kind `unknown`, and a person or a session with no name, give an unknown author. The field `data.author` of an unknown author has no effect.
 * - A different kind that the legend does not name has no badge. The view does not know what it tells.
 */
export function authorOf(box: { readonly data?: Readonly<Record<string, unknown>> | undefined }, legend?: ThreadLegend): ThreadAuthor | undefined {
  const kind = box.data?.["authorKind"];
  if (typeof kind !== "string" || kind === "") return undefined;
  // The legend cannot give a name to an unknown author.
  const title = kind === "unknown" ? undefined : legend?.authors?.find((name) => name.id === kind)?.title;
  if (title !== undefined) return { text: title, known: true, named: true };
  const author = box.data?.["author"];
  const name = typeof author === "string" ? author.trim() : "";
  const own = AUTHOR_KINDS.some((known) => known === kind);
  if (own && name !== "") return { text: name, known: true, named: false };
  return own || kind === "unknown" ? { text: UNKNOWN_AUTHOR, known: false, named: false } : undefined;
}

/**
 * The HTML text of a tree of elements. A server gives a page its first picture with it, before a script starts.
 * This module uses no API of a browser.
 */
import type { DomTree } from "@mark1russell7/splay/dom";
import { escapeAttribute, escapeHtml } from "@mark1russell7/text";

/** The tags of HTML with no end tag and no child. */
const VOID_TAGS: ReadonlySet<string> = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/** The tags whose text a browser does not read as escaped text. A tree with one of them has no safe HTML text. */
const RAW_TAGS: ReadonlySet<string> = new Set(["script", "style", "iframe", "noembed", "noframes", "noscript", "plaintext", "template", "textarea", "title", "xmp"]);

/** A name of a tag. */
const TAG = /^[a-z][a-z0-9-]*$/i;

/** A name of an attribute that needs no escape. */
const NAME = /^[^\s"'<>/=\u0000-\u001f\u007f]+$/;

/**
 * This function gives the HTML text of a tree. Each text and each value of an attribute is escaped, so data with a tag stays a text.
 * It throws a `TypeError` for a name that is not a name of a tag or of an attribute. It also throws for a tag with raw text, for example `script`.
 * In a picture, `title` and `style` are not HTML. There `title` is correct, and `style` is refused.
 */
export function treeMarkup(tree: DomTree | string, inPicture = false): string {
  if (typeof tree === "string") return escapeHtml(tree);
  const { tag, attrs, kids } = tree;
  const picture = inPicture || tag === "svg";
  const raw = tag.toLowerCase();
  if (!TAG.test(tag)) throw new TypeError(`This is not the name of a tag: ${tag}`);
  if (RAW_TAGS.has(raw) && !(picture && raw === "title")) throw new TypeError(`The text of this tag has no escape: ${tag}`);
  const names = Object.entries(attrs).map(([name, value]) => {
    if (!NAME.test(name)) throw new TypeError(`This is not the name of an attribute: ${name}`);
    return ` ${name}="${escapeAttribute(value)}"`;
  });
  const start = `<${tag}${names.join("")}>`;
  if (!picture && VOID_TAGS.has(raw)) return start;
  // A `foreignObject` of a picture has HTML in it.
  return `${start}${kids.map((kid) => treeMarkup(kid, picture && tag !== "foreignObject")).join("")}</${tag}>`;
}

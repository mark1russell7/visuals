/** A path or a fragment of the same site: it starts with one `/`, or with `#`, `?` or `./`. A start of `//` is the address of an other site. */
const SAME_SITE = /^(\/(?!\/)|#|\?|\.\/)/;

/** A backslash, a space or a control character. A browser reads `/\` and `/<tab>/` as `//`, the start of the address of an other site. */
const UNSAFE = /[\\\s\u0000-\u001f\u007f]/;

/**
 * This function gives the address of a link, or `undefined` when a page cannot open it safely.
 * It keeps an `http:` or `https:` address, and a path or a fragment of the same site. It refuses each other scheme, for example `javascript:` and `data:`.
 */
export function shapeLinkHref(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (SAME_SITE.test(text)) return UNSAFE.test(text) ? undefined : text;
  if (!/^https?:\/\//i.test(text)) return undefined;
  try {
    return new URL(text).href;
  } catch {
    return undefined;
  }
}

/** This function gives the attributes of the link of an address from `shapeLinkHref`. A link to an other site opens in a new tab, and it gives no access to this page. */
export const linkAttributes = (href: string): Readonly<Record<string, string>> => ({ href, ...(/^https?:/i.test(href) && { target: "_blank", rel: "noopener noreferrer" }) });

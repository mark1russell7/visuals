/**
 * The colors of a page as plain values, from the text of its style sheet.
 *
 * A page reads its colors from the custom properties of its style sheet. A 3D scene and a picture for a file need each color as a value.
 * These functions read the same properties from the text of the same sheet. They need no browser, no 3D library and no file.
 */

/** The two color schemes of a page. */
export type Scheme = "light" | "dark";

/** A color of a page by its CSS value, for example `var(--line)`. */
export type ColorReader = (value: string) => string;

/** The color of a value that the sheet does not have. It is a grey that a person sees on a light page and on a dark page. */
export const NO_COLOR = "#888888";

/** One custom property of a sheet: the selectors of its block, the conditions of the blocks around it, its name and its value. */
interface SheetToken {
  readonly selectors: readonly string[];
  readonly around: readonly string[];
  readonly name: string;
  readonly value: string;
}

/** This function gives a text with one form for the quotes and the spaces, so two forms of one selector are equal. */
const plain = (text: string): string => text.replace(/["']/g, "").replace(/\s+/g, " ").trim();

/** This function divides a text at each comma that is not in brackets. */
function splitCommas(text: string): readonly string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const sign = text[at];
    if (sign === "(" || sign === "[") depth++;
    else if (sign === ")" || sign === "]") depth--;
    else if (sign === "," && depth === 0) {
      parts.push(text.slice(start, at));
      start = at + 1;
    }
  }
  return [...parts, text.slice(start)];
}

/** This function gives the custom properties of a sheet in their sequence. It reads each character one time, so a long sheet takes no more than its length. */
function tokensOf(css: string): readonly SheetToken[] {
  const tokens: SheetToken[] = [];
  const open: string[] = [];
  /** The text of the present rule or declaration, with no comment. */
  let text = "";
  /** The count of the open round brackets. An address can have a semicolon in it. */
  let depth = 0;
  const declare = (): void => {
    const colon = text.indexOf(":");
    const name = text.slice(0, colon).trim();
    const block = open.at(-1);
    if (block !== undefined && colon > 0 && name.startsWith("--")) tokens.push({ selectors: splitCommas(block).map(plain), around: open.slice(0, -1).map(plain), name, value: text.slice(colon + 1).trim() });
    text = "";
    depth = 0;
  };
  for (let at = 0; at < css.length; at++) {
    const sign = css[at]!;
    if (sign === "/" && css[at + 1] === "*") {
      const end = css.indexOf("*/", at + 2);
      if (end < 0) break;
      at = end + 1;
    } else if (sign === '"' || sign === "'") {
      // A string keeps its signs, for example a brace.
      let end = at + 1;
      while (end < css.length && css[end] !== sign) end += css[end] === "\\" ? 2 : 1;
      text += css.slice(at, end + 1);
      at = end;
    } else if (sign === "{" && depth === 0) {
      open.push(text.trim());
      text = "";
    } else if (sign === "}" && depth === 0) {
      declare();
      open.pop();
    } else if (sign === ";" && depth === 0) declare();
    else {
      if (sign === "(") depth++;
      else if (sign === ")") depth--;
      text += sign;
    }
  }
  return tokens;
}

/** This function gives the custom properties of the blocks of a sheet that have a selector, for example `:root`. The last value of a name wins. */
export function sheetTokens(css: string, selector: string): ReadonlyMap<string, string> {
  const wanted = plain(selector);
  return new Map(tokensOf(css).flatMap(({ selectors, name, value }) => (selectors.includes(wanted) ? [[name, value] as const] : [])));
}

/** This function tells if the conditions around a block can be true in a scheme. A block for the printer is not a block of the page. */
const inScheme = (around: readonly string[], scheme: Scheme): boolean =>
  around.every((rule) => {
    const wanted = /prefers-color-scheme ?: ?(light|dark)/i.exec(rule)?.[1]?.toLowerCase();
    return wanted === undefined ? !/^@media print\b/i.test(rule) : wanted === scheme;
  });

/** This function gives the selectors of the root of a page in a scheme. The last one wins. */
const rootsOf = (scheme: Scheme): readonly string[] => [":root", `:root:not([data-theme=${scheme === "dark" ? "light" : "dark"}])`, `:root[data-theme=${scheme}]`];

/** This function gives the custom properties of the root of a page in one scheme. */
function rootTokens(css: string, scheme: Scheme): ReadonlyMap<string, string> {
  const tokens = tokensOf(css).filter(({ around }) => inScheme(around, scheme));
  return new Map(rootsOf(scheme).flatMap((root) => tokens.flatMap(({ selectors, name, value }) => (selectors.includes(root) ? [[name, value] as const] : []))));
}

/** The largest number of names that a color goes through, one in the value of the other. */
const MOST_NAMES = 100;
/** The largest number of characters of a value. A longer value is not a color, for example a picture in an address. */
const MOST_SIGNS = 1000;

/**
 * This function gives a reader of the colors of a sheet in one scheme. It gives `undefined` for a value with a name that the sheet does not have.
 *
 * - The light values are in `:root`. The dark values are in the block of the dark scheme, or in `:root[data-theme="dark"]`.
 * - The reader follows `var()` with its fallback, and `light-dark()`.
 * - `names` has more properties, for example the names that a part of the page gives to the tokens of the sheet. They win over the sheet.
 * - A name that uses itself has no color, as in a browser. The reader reads each name one time only, so a sheet of a stranger cannot hold the page.
 */
export function sheetReader(css: string, scheme: Scheme, names: Readonly<Record<string, string>> = {}): (value: string) => string | undefined {
  const tokens = new Map([...rootTokens(css, scheme), ...Object.entries(names)]);
  const known = new Map<string, string | undefined>();
  /** The names in progress, and each name that uses itself. */
  const way: string[] = [];
  const loops = new Set<string>();
  const named = (name: string): string | undefined => {
    if (known.has(name)) return known.get(name);
    const value = tokens.get(name);
    const from = way.indexOf(name);
    if (from >= 0) for (const each of way.slice(from)) loops.add(each);
    if (value === undefined || from >= 0 || way.length >= MOST_NAMES) return undefined;
    way.push(name);
    const color = read(value);
    way.pop();
    known.set(name, loops.has(name) ? undefined : color);
    return known.get(name);
  };
  const read = (value: string): string | undefined => {
    const text = value.trim();
    if (text === "" || text.length > MOST_SIGNS) return undefined;
    const [, kind, inside] = /^(var|light-dark)\(([\s\S]*)\)$/.exec(text) ?? [];
    if (kind === undefined || inside === undefined) return text;
    const parts = splitCommas(inside);
    if (kind === "light-dark") return parts.length === 2 ? read(parts[scheme === "dark" ? 1 : 0]!) : undefined;
    return named(parts[0]!.trim()) ?? (parts.length < 2 ? undefined : read(parts.slice(1).join(",")));
  };
  return read;
}

/** This function gives the reader of `sheetReader` that gives `NO_COLOR` for a value that the sheet does not have. A picture thus always has a color. */
export function pageColors(css: string, scheme: Scheme, names: Readonly<Record<string, string>> = {}): ColorReader {
  const read = sheetReader(css, scheme, names);
  return (value) => read(value) ?? NO_COLOR;
}

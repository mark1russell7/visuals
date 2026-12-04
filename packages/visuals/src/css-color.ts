// The home of this check is @mark1russell7/text, next to its escaping. It moves there in item C126 of canon,
// after a release of text. Until then, this module is the one copy for the stills of this package.

/** A color must not end its rule or the style element, and must not start a reference of XML or a string of CSS. */
const UNSAFE = /[<>{};&"'\\]/u;

/** This function gives a color for the style element of a still, or throws a `RangeError` for a text that is not safe in CSS. */
export function cssColor(value: string): string {
  if (UNSAFE.test(value)) throw new RangeError(`The color "${value}" has a character that ends a rule of CSS.`);
  return value;
}

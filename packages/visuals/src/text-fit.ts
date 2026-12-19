/** This function estimates the width of a text, in CSS pixels. A wide letter has the height of the text. */
export const estimateWidth: (text: string) => number = (text) => [...text].reduce((sum, letter) => sum + ((letter.codePointAt(0) ?? 0) < 0x1100 ? 7.5 : 13), 0);

/**
 * This function makes a text shorter until it fits in a width. A width with no space for one letter gives an empty text.
 * The README of this package, at "The cut of a long name", tells why the cut is not `truncate` of `@mark1russell7/text`.
 */
export function shorterText(text: string, width: number, measure: (text: string) => number): string {
  if (measure(text) <= width) return text;
  const letters = [...text];
  const cut = (count: number): string => `${letters.slice(0, count).join("").trimEnd()}…`;
  // The search gives the largest count of letters that fits.
  let low = 0, high = letters.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (measure(cut(middle)) <= width) low = middle;
    else high = middle - 1;
  }
  return low > 0 && measure(cut(low)) <= width ? cut(low) : "";
}

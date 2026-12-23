import type { Point, Point3 } from "@mark1russell7/layout-contract";
import { escapeAttribute, escapeHtml } from "@mark1russell7/text";
import { cssColor } from "@mark1russell7/text/css";
import { levelRank } from "../marks/levels.ts";
import { tokenPlace, type TokenMark, type TokenPlace } from "../marks/tokens.ts";
import { signOf, type CapacityColors } from "./picture.ts";
import { CAPACITY_WORDS } from "./words.ts";

/** The words of a token. A page with a different language gives its own words. */
export interface TokenWords extends Pick<typeof CAPACITY_WORDS, "levels"> {
  /** This function gives the text of a token on a link. `link` is the name of the record of the link, and `part` goes from 0 to 1. */
  readonly moves: (link: string, part: number) => string;
  /** This function gives the text of a token that waits at the end of a link. */
  readonly waits: (link: string) => string;
  /** The text of a token before its first hop. */
  readonly later: string;
  /** The text of a token after its last hop. */
  readonly gone: string;
}

/** The English words of a token. */
export const TOKEN_WORDS: TokenWords = {
  levels: CAPACITY_WORDS.levels,
  moves: (link, part) => `${String(Math.round(part * 100))}% of ${link}`,
  waits: (link) => `waits after ${link}`,
  later: "not started",
  gone: "arrived",
};

/** This function gives one line for a readout or a screen reader. The line has the name of a token, its place at a time and its level. */
export function tokenLine(token: TokenMark, time: number, words: Partial<TokenWords> = {}): string {
  const all = { ...TOKEN_WORDS, ...words };
  const place = tokenPlace(token, time);
  const state = place === undefined ? (time < (token.hops[0]?.leave ?? Infinity) ? all.later : all.gone) : place.waits ? all.waits(place.link) : all.moves(place.link, place.part);
  return `${token.label}: ${state}. ${all.levels[token.level]}.`;
}

/** The options of the flat form of the tokens. */
export interface TokensPictureOptions {
  readonly colors: Pick<CapacityColors, "levels">;
  /**
   * This function gives the point of the flat picture for a token. The value `at` is its point in space.
   * A picture with its own way for a link uses `place.link` and `place.part`.
   * The function `pointAlongPolyline` of `@mark1russell7/layout-contract` gives the point on such a way.
   */
  readonly to: (at: Point3, place: TokenPlace) => Point;
  /** The radius of the sign of a token, in the unit of the flat picture. The default is 6. */
  readonly radius?: number | undefined;
  readonly words?: Partial<TokenWords> | undefined;
}

/**
 * This function draws the tokens of a time as one group of an SVG. Put the group after the links and the parts of the picture.
 *
 * - Each token has the sign of its level, with its own shape, and a title with its line of text.
 * - A token before its first hop or after its last hop is not in the picture.
 * - The token with the worst level is on top. The function throws a `RangeError` for a color that is not safe.
 */
export function drawTokens(tokens: readonly TokenMark[], time: number, { colors, to, radius = 6, words }: TokensPictureOptions): string {
  const signs = [...tokens]
    .sort((a, b) => levelRank(a.level) - levelRank(b.level))
    .flatMap((token) => {
      const place = tokenPlace(token, time);
      if (place === undefined) return [];
      const { x, y } = to(place.at, place);
      const title = `<title>${escapeHtml(tokenLine(token, time, words))}</title>`;
      return [`<g data-record="${escapeAttribute(token.record)}" data-token="${place.waits ? "waits" : "moves"}">${title}${signOf(token.level, x, y, radius, cssColor(colors.levels[token.level]))}</g>`];
    });
  return `<g data-tokens="${String(signs.length)}">${signs.join("")}</g>`;
}

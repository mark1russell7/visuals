/**
 * The tokens of the tube look: a line that looks like a lit glass tube.
 *
 * A tube is a stack of strokes with no blur: a wide faint halo, the color, then a pale core. A blur of a canvas or of a filter costs much
 * more time for each picture. The module has numbers and colors only, so a flat picture, a scene and a style sheet use the same values.
 */

/** One stroke of a stack. The stack is from the back to the front. */
export interface TubeStroke {
  readonly color: string;
  /** The width of the stroke, in the unit of the width that the function got. */
  readonly width: number;
  /** The share of its color that the stroke keeps, from 0 to 1. */
  readonly opacity: number;
}

/** A layer of a tube, relative to its line. */
export interface TubeLayer {
  /** The width of the layer divided by the width of the line. */
  readonly scale: number;
  /** The share of its color that the layer keeps, from 0 to 1. */
  readonly opacity: number;
}

/** A color of the tube look, with its form for the text of a title. */
export interface TubeColor {
  readonly line: string;
  /** The color of a title. On a dark page, it is the color of the line with more white. */
  readonly title: string;
}

/** The names of the colors of the tube look. */
export type TubeHue = "cyan" | "pink" | "amber";

/** The strength of the glow that a page uses when a person gives no different strength. A strength goes from 0 to 1. */
export const TUBE_STRENGTH = 0.6;

/** The largest layers of the halo: the layers at the strength 0.8 and above it have these shares of the color. */
const HALO: readonly TubeLayer[] = [
  { scale: 7, opacity: 0.07 },
  { scale: 4.6, opacity: 0.11 },
  { scale: 2.8, opacity: 0.2 },
];

/** The two strokes around the letters of a title: their widths as a share of the height of the line, and their opacities. */
const TITLE_HALO: readonly TubeLayer[] = [
  { scale: 0.55, opacity: 0.1 },
  { scale: 0.3, opacity: 0.2 },
];

/** The width of the core of a tube divided by the width of its line. */
const CORE_SCALE = 0.36;

/** The colors of the tube look on a dark page. */
export const DARK_TUBE_COLORS: Readonly<Record<TubeHue, TubeColor>> = {
  cyan: { line: "#35dcff", title: "#a4efff" },
  pink: { line: "#ff5cab", title: "#ffb6d9" },
  amber: { line: "#ffb634", title: "#ffdea4" },
};

/** The colors of the tube look on a light page. A light page has the colors with no halo, so each color is dark enough for a text. */
export const LIGHT_TUBE_COLORS: Readonly<Record<TubeHue, TubeColor>> = {
  cyan: { line: "#0a667e", title: "#0a667e" },
  pink: { line: "#ad1b61", title: "#ad1b61" },
  amber: { line: "#7d4b00", title: "#7d4b00" },
};

/**
 * The current in a tube: short dashes that move along a line with live work. `dash` and `gap` are in units of a look.
 * One dash goes to the place of the next dash in `seconds`.
 */
export const TUBE_CURRENT = { dash: 2, gap: 26, seconds: 1.1 } as const;

/** This function gives a strength in its range, from 0 to 1. A value that is not a number gives 0. */
export function tubeStrength(strength: number): number {
  return Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
}

/**
 * This function gives the layers of the halo of a tube, the widest layer first. `most` is the largest number of layers.
 * With fewer layers, the narrow layers stay. A strength of 0 gives no layer.
 */
export function tubeHalo(strength: number, most: number = HALO.length): readonly TubeLayer[] {
  const glow = tubeStrength(strength);
  if (glow === 0 || !(most > 0)) return [];
  return HALO.slice(-Math.floor(most) || HALO.length).map(({ scale, opacity }) => ({ scale: 1 + (scale - 1) * glow * 1.25, opacity: opacity * Math.min(1, glow * 1.5) }));
}

/** This function gives the pale core of a tube, or `undefined` for a strength of 0. */
export function tubeCore(strength: number): TubeLayer | undefined {
  const glow = tubeStrength(strength);
  return glow === 0 ? undefined : { scale: CORE_SCALE, opacity: 0.35 + 0.6 * glow };
}

/** The options of `tubeStrokes`. */
export interface TubeStrokeOptions {
  /** The color of the core. The default is white. */
  readonly core?: string | undefined;
  /** The largest number of layers of the halo. The default is 3. Give 1 for a picture with many thin lines. */
  readonly halos?: number | undefined;
}

/**
 * This function gives the strokes of a tube, from the back to the front: the halo, the color and the core.
 * A strength of 0 gives one stroke: the color. Use it for a light page, where a halo makes the page dirty and not bright.
 */
export function tubeStrokes(color: string, width: number, strength: number, options: TubeStrokeOptions = {}): readonly TubeStroke[] {
  const core = tubeCore(strength);
  const at = (layer: TubeLayer, own: string): TubeStroke => ({ color: own, width: width * layer.scale, opacity: layer.opacity });
  return [...tubeHalo(strength, options.halos).map((layer) => at(layer, color)), { color, width, opacity: 1 }, ...(core === undefined ? [] : [at(core, options.core ?? "#ffffff")])];
}

/** This function gives the strokes around the letters of a title, the widest stroke first. `height` is the height of a line of the title. */
export function titleStrokes(color: string, height: number, strength: number): readonly TubeStroke[] {
  const glow = tubeStrength(strength);
  if (glow === 0) return [];
  return TITLE_HALO.map(({ scale, opacity }) => ({ color, width: height * scale * glow, opacity }));
}

/** This function gives the offset of the dashes of the current at a time in seconds, in units of a look. The dashes move from the start of a line to its end. */
export function currentOffset(seconds: number): number {
  const part = (((seconds / TUBE_CURRENT.seconds) % 1) + 1) % 1;
  return part === 0 ? 0 : 0 - part * (TUBE_CURRENT.dash + TUBE_CURRENT.gap);
}

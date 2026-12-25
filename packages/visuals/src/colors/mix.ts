/**
 * The mix of two colors in linear light, as `Color.lerp` of three.js gives it. A mixed color in a still picture thus has the same value as in the 3D scene.
 */

/** This function gives the three channels of a hexadecimal color, each from 0 to 1. */
function channels(color: string): readonly number[] {
  const hex = color.replace(/^#([\da-f])([\da-f])([\da-f])$/i, "#$1$1$2$2$3$3");
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new RangeError(`The color ${color} has no hexadecimal form with 3 or 6 digits.`);
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
}

/** This function gives the light of a channel of sRGB. */
const toLinear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
/** This function gives the channel of sRGB of a part of light. */
const toSrgb = (value: number): number => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** This function gives a hexadecimal color as its three parts of light, each from 0 to 1. It throws a `RangeError` for a color with a different form. */
export const lightOf = (color: string): readonly number[] => channels(color).map(toLinear);

/** This function gives the hexadecimal color of three parts of light. A part above 1 is 1, and a part below 0 is 0. */
export const colorOfLight = (light: readonly number[]): string =>
  `#${light.map((value) => Math.round(Math.min(1, Math.max(0, toSrgb(value))) * 255).toString(16).padStart(2, "0")).join("")}`;

/** This function gives the mix of two colors: `a` at 0 and `b` at 1. A `strength` above 1 makes the mix brighter, as a light on it does. */
export function mixed(a: string, b: string, part: number, strength = 1): string {
  const to = lightOf(b);
  return colorOfLight(lightOf(a).map((value, at) => (value + (to[at]! - value) * part) * strength));
}

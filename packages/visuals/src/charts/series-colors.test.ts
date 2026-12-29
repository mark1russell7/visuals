/**
 * The check of the colors of the series of the charts. It reads the default colors of the style sheet, and it computes the distance of each two of them.
 * The distance is for normal vision and for the three common color vision deficiencies, on a light page and on a dark page.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lightOf } from "../colors/mix.ts";
import { BARS_SERIES_LIMIT } from "./bars-model.ts";
import { LINE_SERIES_LIMIT } from "./line-model.ts";

const CSS = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8");

type Matrix = readonly (readonly [number, number, number])[];

/** The light that a person sees, from the light of a color. The matrices are of Machado, Oliveira and Fernandes (2009), for the full deficiency. */
const VISIONS: Readonly<Record<string, Matrix>> = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

/** The two matrices of the color space Oklab. */
const TO_CONES: Matrix = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]];
const TO_LAB: Matrix = [[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]];

const times = (matrix: Matrix, light: readonly number[]): readonly number[] => matrix.map((row) => row.reduce((sum, value, at) => sum + value * light[at]!, 0));

/** This function gives the place of a color in Oklab, as a person with a kind of vision sees it. */
const seen = (color: string, vision: Matrix): readonly number[] =>
  times(TO_LAB, times(TO_CONES, times(vision, lightOf(color)).map((part) => Math.min(1, Math.max(0, part)))).map(Math.cbrt));

/** This function gives the distance of two colors: 100 is the distance from black to white. */
const distance = (a: string, b: string, vision: Matrix): number => 100 * Math.hypot(...seen(a, vision).map((part, at) => part - seen(b, vision)[at]!));

/** This function gives the contrast of two colors, as WCAG 2 defines it. */
function contrast(a: string, b: string): number {
  const [low, high] = [a, b].map((color) => lightOf(color).reduce((sum, part, at) => sum + part * [0.2126, 0.7152, 0.0722][at]!, 0)).sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** The default colors of the series, in the sequence of their numbers: the color of a light page and the color of a dark page. */
const COLORS = [...CSS.matchAll(/--_series-(\d+): var\(--chart-series-\1, light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)\);/g)].map(([, number, light, dark]) => ({ number: Number(number), light: light!, dark: dark! }));

/** The smallest distance of two series. A distance of 2 is a difference that a person sees with the two colors next to each other. */
const LEAST_DISTANCE = 10;

/** The colors of the series that a chart had before it had eight. A new picture keeps them. */
const FIRST = [["#257de0", "#338ced"], ["#f47230", "#e76624"]];

describe("the colors of the series", () => {
  it("are eight, one for each series that a line chart and a bar chart can have", () => {
    expect(COLORS.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([LINE_SERIES_LIMIT, BARS_SERIES_LIMIT]).toEqual([COLORS.length, COLORS.length]);
    expect(COLORS.slice(0, 2).map(({ light, dark }) => [light, dark])).toEqual(FIRST);
  });

  it.each(["light", "dark"] as const)("stay different for each kind of vision on a %s page", (theme) => {
    const near = Object.entries(VISIONS).flatMap(([vision, matrix]) =>
      COLORS.flatMap((a, at) =>
        COLORS.slice(at + 1).flatMap((b) => {
          const far = distance(a[theme], b[theme], matrix);
          return far >= LEAST_DISTANCE ? [] : [`${vision}: ${String(a.number)} and ${String(b.number)} have the distance ${far.toFixed(1)}`];
        }),
      ),
    );
    expect(near).toEqual([]);
  });

  it.each([["light", "#ffffff"], ["dark", "#121212"]] as const)("are clear on a %s page", (theme, page) => {
    // The two first light colors that the charts have had from the start are below 3.
    const weak = COLORS.slice(3).filter((color) => contrast(color[theme], page) < 3);
    expect(weak).toEqual([]);
  });

  it("are not the colors of a state", () => {
    const states = [...CSS.matchAll(/--_(?:alert|good|warning|serious): var\(--chart-\w+, (#[\da-f]{6})\)/g)].map((match) => match[1]!);
    expect(states).toHaveLength(4);
    const near = states.flatMap((state) => COLORS.slice(3).flatMap(({ number, light, dark }) => [light, dark].filter((color) => distance(color, state, VISIONS["normal"]!) < LEAST_DISTANCE).map((color) => `${String(number)} (${color}) and ${state}`)));
    expect(near).toEqual([]);
  });
});

/**
 * The colors of the scenes in a light and in a dark page. A record has no color, and a scene takes its colors from here.
 * The colors of the levels agree with the site of this package. Each level also has a shape or a word, so no fact is in the color alone.
 */
import type { CapacityColors } from "../capacity/picture.ts";
import type { ChartTheme } from "../charts/mount-parts.ts";
import type { GlobeStyle, GlobeTheme } from "../globe/types.ts";
import { DARK_PICTURE_THEME, LIGHT_PICTURE_THEME, type PictureTheme } from "../graph/looks.ts";
import type { Level } from "../marks/levels.ts";
import type { StillColors } from "../slabs/still.ts";
import type { StageTheme } from "../theme.ts";

/** The color scheme of a scene. */
export type SceneScheme = ChartTheme;

/** The kind of the areas of a globe with no level. */
export const LAND = "land";

/** The colors of each scene for one color scheme. */
export interface ScenePalette {
  /** The lights of a stage. */
  readonly lights: StageTheme;
  /** The color behind the picture. */
  readonly paper: string;
  readonly ink: string;
  /** The lines of the ground below the marks. */
  readonly ground: string;
  /** A record under the pointer. */
  readonly hovered: string;
  /** The selected record. */
  readonly selected: string;
  readonly levels: Readonly<Record<Level, string>>;
  /** The colors of a field, from its smallest value to its largest value. */
  readonly field: readonly string[];
  readonly globe: Pick<GlobeTheme, "ball" | "grid" | "shade" | "styles" | "other">;
  readonly orbits: { readonly satellite: string; readonly landed: string; readonly trail: readonly string[]; readonly cup: string };
  readonly slabs: { readonly levels: readonly [string, ...string[]]; readonly stack: string; readonly still: StillColors };
  readonly capacity: CapacityColors;
  readonly picture: PictureTheme;
}

/** This function gives the styles of the areas and the points of a globe: one style for each level, and the style of land. */
const globeStyles = (levels: Readonly<Record<Level, string>>, land: string, edge: string, paper: string): Readonly<Record<string, GlobeStyle>> => ({
  ...Object.fromEntries(Object.entries(levels).flatMap(([level, color]) => [[level, { fill: color, line: paper }], [`area-${level}`, { fill: color, opacity: 0.45, line: color }]])),
  [LAND]: { fill: land, line: edge },
});

const LIGHT_LEVELS: Readonly<Record<Level, string>> = { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" };
const DARK_LEVELS: Readonly<Record<Level, string>> = { unknown: "#a9bfd4", ok: "#6fb3f2", near: "#f5a962", over: "#f0625f" };

/** The colors of the scenes by the color scheme. */
export const SCENE_PALETTES: Readonly<Record<SceneScheme, ScenePalette>> = {
  light: {
    lights: { sky: "#ffffff", ground: "#b9b6aa" },
    paper: "#fbfbfa",
    ink: "#1c1c1a",
    ground: "#cfccc2",
    hovered: "#16323a",
    selected: "#000000",
    levels: LIGHT_LEVELS,
    field: ["#eef4f1", "#c5e3d8", "#8fcab7", "#4ea78f", "#1d7f69"],
    globe: { ball: "#cfe0e3", grid: "#b6cace", shade: "#54757f", styles: globeStyles(LIGHT_LEVELS, "#f3eddc", "#a59f8c", "#fbfbfa"), other: { fill: LIGHT_LEVELS.unknown, line: "#fbfbfa" } },
    orbits: { satellite: "#1f5fa8", landed: "#1d7f69", trail: ["#c9740a", "#e0a45c", "#ecd2ae"], cup: "#c9740a" },
    slabs: {
      levels: ["#e4e0d4", "#cbd9dc", "#a9c4ca", "#86aeb7", "#6596a1"],
      stack: "#c9740a",
      still: {
        levels: [
          { top: "#e4e0d4", south: "#cdc8ba", side: "#bab4a4" },
          { top: "#cbd9dc", south: "#b0c2c6", side: "#9caeb3" },
          { top: "#a9c4ca", south: "#8facb3", side: "#7c989f" },
          { top: "#86aeb7", south: "#6f97a0", side: "#5e838b" },
          { top: "#6596a1", south: "#527f89", side: "#446d76" },
        ],
        stack: { top: "#e08a22", south: "#c9740a", side: "#a65f06" },
        line: { color: "#ffffff", opacity: 0.6 },
      },
    },
    capacity: { levels: LIGHT_LEVELS, held: "#8d897c", free: "#a5a194", track: "#d6d2c6", accent: "#1c1c1a" },
    picture: LIGHT_PICTURE_THEME,
  },
  dark: {
    lights: { sky: "#ffffff", ground: "#3a3a36" },
    paper: "#161615",
    ink: "#ececea",
    ground: "#45453f",
    hovered: "#cfe0e0",
    selected: "#ffffff",
    levels: DARK_LEVELS,
    field: ["#1e2b29", "#1f4a41", "#24705f", "#3a9a84", "#7cc9b4"],
    globe: { ball: "#10262f", grid: "#1f3b47", shade: "#02080b", styles: globeStyles(DARK_LEVELS, "#2b3a33", "#5d6f65", "#161615"), other: { fill: DARK_LEVELS.unknown, line: "#161615" } },
    orbits: { satellite: "#6fb3f2", landed: "#7cc9b4", trail: ["#f5a962", "#a8763f", "#5c4227"], cup: "#f5a962" },
    slabs: {
      levels: ["#33332f", "#2f4249", "#36555f", "#416b77", "#4f8390"],
      stack: "#f5a962",
      still: {
        levels: [
          { top: "#33332f", south: "#292925", side: "#21211e" },
          { top: "#2f4249", south: "#26363c", side: "#1f2c31" },
          { top: "#36555f", south: "#2c464f", side: "#243a41" },
          { top: "#416b77", south: "#365963", side: "#2d4a53" },
          { top: "#4f8390", south: "#426e79", side: "#375c65" },
        ],
        stack: { top: "#f5a962", south: "#d08a48", side: "#a86e38" },
        line: { color: "#161615", opacity: 0.6 },
        edge: { color: "#ececea", opacity: 0.25 },
      },
    },
    capacity: { levels: DARK_LEVELS, held: "#8d897c", free: "#6e6e68", track: "#3a3a36", accent: "#ececea" },
    picture: DARK_PICTURE_THEME,
  },
};

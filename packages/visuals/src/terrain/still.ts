import { cssColor } from "@mark1russell7/text/css";
import { SLAB_ANGLES } from "../slabs/board.ts";
import { flatCamera, type FlatFaces, type FlatPoint } from "../slabs/faces.ts";
import { TERRAIN_SIZE, type Terrain, type TerrainBlock } from "./terrain.ts";

/** The colors of a terrain, on a stage and in a still. */
export interface TerrainColors {
  /** The colors of the steps of the height, from the lowest step to the highest step. */
  readonly steps: readonly [string, ...string[]];
  /** The color of a value near the limit of its row, and of a value over it. */
  readonly near: string;
  readonly over: string;
  /** The color of the plate below each ridge. */
  readonly plate: string;
  /** The color of the rail at the height of a limit. */
  readonly limit: string;
}

/** The view of a terrain: from the side, or from above. From above, a terrain is a heat map with no height. */
export type TerrainView = "tilt" | "flat";

/** The still of a terrain. */
export interface TerrainStill {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
}

/** The space around the drawing, in the units of the picture. */
const PAD = 12;

/** The shade of the two upright faces of a solid, as the opacity of black above the color of the solid. */
const SHADES = { south: 0.16, side: 0.32 } as const;

/** This function gives the class of the color of a block: its level, or its step for a value that is not near a limit. */
const classOf = ({ level, step }: TerrainBlock): string => (level === "near" || level === "over" ? level : `s${String(step)}`);

/** This function gives the color of a block from the colors of a terrain. The stage and the still use this one rule. */
export const blockColor = ({ level, step }: TerrainBlock, colors: TerrainColors): string =>
  level === "over" ? colors.over : level === "near" ? colors.near : (colors.steps[Math.min(step, colors.steps.length - 1)] ?? colors.steps[0]);

/**
 * This function draws the still of a terrain as SVG, with no motion. It is for a page with no WebGL 2 and for a program with no browser.
 * The picture has the ridges from the back to the front. A rail crosses the front of a ridge at the height of its limit.
 * So a value over its limit goes above the rail, and the color is not the only sign.
 * The function throws a `RangeError` for a color that is not safe.
 */
export function drawTerrain(terrain: Terrain, colors: TerrainColors, view: TerrainView = "tilt"): TerrainStill {
  const { project, faces } = flatCamera(view === "flat" ? SLAB_ANGLES.flat : SLAB_ANGLES.wide);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  const at = (n: number): string => String(Math.round(n * 10) / 10);
  const path = (points: readonly FlatPoint[]): string => {
    for (const [u, v] of points) {
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    return "M" + points.map(([u, v]) => `${at(u)} ${at(v)}`).join("L");
  };
  // The camera sees the south faces and the faces at one side. From above, it sees only the tops.
  const solid = (name: string, { top, south, side }: FlatFaces): string =>
    `<g class="${name}"><path d="${path(top)}Z"/>${view === "flat" ? "" : `<path d="${path(south)}Z"/><path class="f" d="${path(south)}Z"/><path d="${path(side)}Z"/><path class="e" d="${path(side)}Z"/>`}</g>`;
  // The camera of the two views is on the east side. So the blocks go from the west to the east, and a nearer block covers the face of the block before it.
  const blocksOf = terrain.ridges.map((): TerrainBlock[] => []);
  for (const block of terrain.blocks) blocksOf[block.ridge]!.push(block);
  const parts = terrain.ridges.map(({ z, d, rail }, ridge) => {
    const limit = rail === undefined ? "" : `<path class="r" d="${path([project(0, rail, z + d), project(terrain.width, rail, z + d)])}"/>`;
    return [solid("p", faces(0, z, terrain.width, d, -TERRAIN_SIZE.plate, 0)), ...blocksOf[ridge]!.map((block) => solid(classOf(block), faces(block.x, z, block.w, d, 0, block.h))), limit].join("");
  });
  const rule = (name: string, color: string): string => `.${name}{fill:${cssColor(color)}}`;
  const style = [
    ...colors.steps.map((color, step) => rule(`s${String(step)}`, color)),
    rule("near", colors.near),
    rule("over", colors.over),
    rule("p", colors.plate),
    `.f{fill:#000;opacity:${String(SHADES.south)}}.e{fill:#000;opacity:${String(SHADES.side)}}`,
    `.r{fill:none;stroke:${cssColor(colors.limit)};stroke-width:${String(TERRAIN_SIZE.rail)};stroke-dasharray:10 5}`,
  ].join("");
  const [x0, y0, w0, h0] = Number.isFinite(minU) ? [minU, minV, maxU - minU, maxV - minV] : [0, 0, 0, 0];
  const viewBox = [x0 - PAD, y0 - PAD, w0 + 2 * PAD, h0 + 2 * PAD].map((n) => Math.round(n) + 0) as [number, number, number, number];
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(" ")}" width="${String(viewBox[2])}" height="${String(viewBox[3])}"><style>${style}</style>${parts.join("")}</svg>`, viewBox };
}

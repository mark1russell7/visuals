import { escapeHtml } from "@mark1russell7/text";
import { cssColor } from "@mark1russell7/text/css";
import { SLAB_ANGLES } from "../slabs/board.ts";
import { flatCamera, type FlatPoint } from "../slabs/faces.ts";
import { routeShapes, type WorkGraph } from "./blocks.ts";

/** The colors of a work graph, on a stage and in a still. */
export interface WorkGraphColors {
  readonly block: string;
  /** The color of the links on the floor. */
  readonly route: string;
  /** The color of the names in a still. It must have a good contrast with `block`. */
  readonly text: string;
}

/** The view of a work graph: from the side, or from above. From above, it is a flat graph. */
export type WorkGraphView = "tilt" | "flat";

/** The still of a work graph. */
export interface WorkGraphStill {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
}

/** The space around the drawing, in the units of the picture. */
const PAD = 12;

/** The size of the font of a name, in the units of the picture. The boxes of the layout have the size of a text with this font. */
const FONT = 13;

/**
 * This function draws the still of a work graph as SVG, for a page with no WebGL 2 and for a program with no browser. It has no motion.
 * Each block has its name and the count of the tasks that wait for it, so a person reads the height also from above.
 * The function throws a `RangeError` for a color that is not safe.
 */
export function drawWorkGraph(graph: WorkGraph, colors: WorkGraphColors, view: WorkGraphView = "tilt"): WorkGraphStill {
  const flat = view === "flat";
  const { project, near, faces } = flatCamera(flat ? SLAB_ANGLES.flat : SLAB_ANGLES.wide);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  const at = (n: number): string => String(Math.round(n * 10) / 10);
  const path = (points: readonly FlatPoint[]): string => {
    for (const [u, v] of points) {
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    return `M${points.map(([u, v]) => `${at(u)} ${at(v)}`).join("L")}Z`;
  };
  // The links are on the floor, so each block covers the links behind it.
  const routes = graph.routes.map(({ points }) => routeShapes(points).map((shape) => path(shape.map(({ x, z }) => project(x, 0, z)))).join("")).join("");
  const blocks = [...graph.blocks]
    .sort((a, b) => near(a.x + a.w / 2, 0, a.z + a.d / 2) - near(b.x + b.w / 2, 0, b.z + b.d / 2))
    .map(({ x, z, w, d, h, label, waiting }) => {
      const { top, south, side } = faces(x, z, w, d, 0, h);
      const [u, v] = project(x + w / 2, h, z + d / 2);
      const shade = flat ? "" : `<path d="${path(south)}"/><path class="f" d="${path(south)}"/><path d="${path(side)}"/><path class="e" d="${path(side)}"/>`;
      const name = `${label}${waiting.length === 0 ? "" : ` · ${String(waiting.length)}`}`;
      // A long name gets the width of its block.
      const fit = name.length * FONT * 0.6 > w ? ` textLength="${at(w * 0.9)}" lengthAdjust="spacingAndGlyphs"` : "";
      return `<g class="b"><path class="t" d="${path(top)}"/>${shade}<text x="${at(u)}" y="${at(v + FONT / 3)}"${fit}>${escapeHtml(name)}</text></g>`;
    });
  const style = [
    `.r{fill:${cssColor(colors.route)}}`,
    `.b{fill:${cssColor(colors.block)}}.t{stroke:${cssColor(colors.text)};stroke-opacity:.35}`,
    ".f{fill:#000;opacity:.16}.e{fill:#000;opacity:.32}",
    `text{fill:${cssColor(colors.text)};font:${String(FONT)}px system-ui,sans-serif;text-anchor:middle}`,
  ].join("");
  const [x0, y0, w0, h0] = Number.isFinite(minU) ? [minU, minV, maxU - minU, maxV - minV] : [0, 0, 0, 0];
  const viewBox = [x0 - PAD, y0 - PAD, w0 + 2 * PAD, h0 + 2 * PAD].map((n) => Math.round(n) + 0) as [number, number, number, number];
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(" ")}" width="${String(viewBox[2])}" height="${String(viewBox[3])}"><style>${style}</style><path class="r" d="${routes}"/>${blocks.join("")}</svg>`, viewBox };
}

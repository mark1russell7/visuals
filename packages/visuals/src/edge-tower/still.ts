import type { Point3 } from "@mark1russell7/layout-contract";
import { escapeHtml } from "@mark1russell7/text";
import { cssColor } from "@mark1russell7/text/css";
import { mixed } from "../colors/mix.ts";
import { flatCamera, type FlatPoint } from "../slabs/faces.ts";
import type { ViewAngles } from "../view.ts";
import type { PlacedRun, TowerScene } from "./runs.ts";
import { edgeLine, glassPoint, numberPoint, partsOf, runLine, TOWER_SIZE } from "./shape.ts";

/** The colors of the towers, on a stage and in a still. Each color has a hexadecimal form. */
export interface TowerColors {
  /** The window of an edge with no color of its own. */
  readonly glass: string;
  /** The frame, the roof and the foundation of a tower. */
  readonly frame: string;
  /** The block of a place. */
  readonly place: string;
  /** The line of a closed run on the floor. */
  readonly run: string;
  /** The names and the numbers of a still. */
  readonly text: string;
}

/** The still of the towers. */
export interface TowerStill {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
}

/** The first view of the towers, on a stage and in a still. The camera is low, so a person sees the floors of a tower. */
export const TOWER_ANGLES: ViewAngles = { polar: 1.2, azimuth: 0.35 };

/** The space around the drawing, and the size of the font, in the units of the picture. */
const PAD = 8;
const FONT = 9;

/** The count of the sides of a round part. */
const SIDES = 24;

/**
 * This function draws the still of the towers as SVG, for a page with no WebGL 2 and for a program with no browser. It has no motion.
 * `open` has the ids of the open runs. A closed tower shows the windows of its front, and an open tower shows each window.
 * The function throws a `RangeError` for a color that is not safe.
 */
export function drawTowers(scene: TowerScene, colors: TowerColors, open: ReadonlySet<string> = new Set()): TowerStill {
  const { project, near, faces } = flatCamera(TOWER_ANGLES);
  let [minU, maxU, minV, maxV] = [Infinity, -Infinity, Infinity, -Infinity];
  const at = (n: number): string => String(Math.round(n * 10) / 10);
  const seen = ([u, v]: FlatPoint, wide = 0): FlatPoint => {
    minU = Math.min(minU, u - wide);
    maxU = Math.max(maxU, u + wide);
    minV = Math.min(minV, v - FONT);
    maxV = Math.max(maxV, v);
    return [u, v];
  };
  const flat = ({ x, y, z }: Point3): FlatPoint => seen(project(x, y, z));
  const path = (points: readonly FlatPoint[]): string => `M${points.map((point) => seen(point)).map(([u, v]) => `${at(u)} ${at(v)}`).join("L")}`;
  const text = (point: FlatPoint, words: string, kind: string): string => {
    const [u, v] = seen(point, words.length * FONT * 0.3);
    return `<text class="${kind}" x="${at(u)}" y="${at(v)}">${escapeHtml(words)}</text>`;
  };

  /** This function draws an upright round part: its side and its top. */
  const round = ({ x, z }: Pick<PlacedRun, "x" | "z">, radius: number, low: number, high: number): string => {
    const ring = (y: number): readonly Point3[] => Array.from({ length: SIDES }, (_, side) => ({ x: x + radius * Math.sin((side / SIDES) * 2 * Math.PI + TOWER_ANGLES.azimuth), y, z: z + radius * Math.cos((side / SIDES) * 2 * Math.PI + TOWER_ANGLES.azimuth) }));
    // The front half of the low circle and the back half of the high circle make the side.
    const [bottom, top] = [ring(low), ring(high)];
    const front = [...bottom.slice(-SIDES / 4), ...bottom.slice(0, SIDES / 4 + 1)];
    const back = top.slice(SIDES / 4, (3 * SIDES) / 4 + 1);
    return `<path class="f" d="${path([...front, ...back].map(flat))}Z"/><path class="o" d="${path(top.map(flat))}Z"/>`;
  };
  const glass = (run: PlacedRun, state: number): string =>
    run.edges
      .map(({ window, color }) => {
        const parts = partsOf(window);
        const paint = cssColor(color ?? colors.glass);
        // The far side of a closed tower is behind its frame.
        const front = (part: number): boolean => part >= 0 && part < parts && (state !== 0 || Math.cos(window.from + ((window.to - window.from) * (part + 0.5)) / parts - TOWER_ANGLES.azimuth) > 0.02);
        const edge = (first: number, last: number, up: number): FlatPoint[] => Array.from({ length: last - first + 1 }, (_, at) => flat(glassPoint(run, window, (first + at) / parts, up, state)));
        let shape = "";
        // The parts next to each other have one outline, so a window has no line in its glass.
        for (let first = 0, last = 0; first < parts; first = last + 1) {
          last = first;
          while (front(last)) last += 1;
          if (last > first) shape += `${path([...edge(first, last, 0), ...edge(first, last, 1).reverse()])}Z`;
        }
        return shape === "" ? "" : `<path fill="${paint}" stroke="${mixed(paint, "#ffffff", 0.4)}" d="${shape}"/>`;
      })
      .join("");

  const solids = [
    ...scene.places.map((place) => ({
      depth: near(place.x, 0, place.z),
      draw: (): string => {
        const { top, south, side } = faces(place.x - place.width / 2, place.z - place.depth / 2, place.width, place.depth, 0, place.height);
        const [u, v] = project(place.x, place.height, place.z - place.depth / 2);
        return `<g class="p"><path d="${path(south)}Z"/><path class="s" d="${path(south)}Z"/><path d="${path(side)}Z"/><path class="d" d="${path(side)}Z"/><path d="${path(top)}Z"/></g>${text([u, v - FONT / 2], place.label, "n")}`;
      },
    })),
    ...scene.runs.map((run) => ({
      depth: near(run.x, 0, run.z),
      draw: (): string => {
        const base = round(run, run.tower.radius + 3, 0, TOWER_SIZE.base);
        const [u, v] = flat(numberPoint(run));
        const number = text([u, v], String(run.edges.length), "c");
        if (!open.has(run.id)) return `${base}${round(run, run.tower.radius - 0.7, TOWER_SIZE.base, run.tower.height)}${glass(run, 0)}${round(run, run.tower.radius + 1.2, run.tower.height - TOWER_SIZE.roof / 2, run.tower.height + TOWER_SIZE.roof / 2)}${number}`;
        const lines = run.edges.map(({ window, color }) => `<path class="l" stroke="${cssColor(color ?? colors.glass)}" d="${path(edgeLine(run, scene.places, window, 1).map(flat))}"/>`).join("");
        return `${base}${lines}${glass(run, 1)}${number}`;
      },
    })),
  ].sort((a, b) => a.depth - b.depth);
  const runs = scene.runs.filter(({ id }) => !open.has(id)).map((run) => path(runLine(run).map(flat))).join("");
  const body = solids.map(({ draw }) => draw()).join("");
  const style = [
    `.r{fill:none;stroke:${cssColor(colors.run)};stroke-width:${String(TOWER_SIZE.run)};stroke-linejoin:round}`,
    `.f{fill:${cssColor(colors.frame)}}.o{fill:${mixed(cssColor(colors.frame), "#ffffff", 0.2)}}`,
    `.p{fill:${cssColor(colors.place)}}.s{fill:#000;opacity:.14}.d{fill:#000;opacity:.28}`,
    `.l{fill:none;stroke-width:${String(TOWER_SIZE.line)}}`,
    `text{fill:${cssColor(colors.text)};font:${String(FONT)}px system-ui,sans-serif;text-anchor:middle}.c{font-weight:700}`,
  ].join("");
  const [x0, y0, w0, h0] = Number.isFinite(minU) ? [minU, minV, maxU - minU, maxV - minV] : [0, 0, 0, 0];
  const viewBox = [x0 - PAD, y0 - PAD, w0 + 2 * PAD, h0 + 2 * PAD].map((n) => Math.round(n) + 0) as [number, number, number, number];
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(" ")}" width="${String(viewBox[2])}" height="${String(viewBox[3])}"><style>${style}</style><path class="r" d="${runs}"/>${body}</svg>`, viewBox };
}

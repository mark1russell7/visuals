import { viewAxes, type ViewAngles } from "../view.ts";
import { placedStacks, SLAB_METRICS, type SlabBoard, type SlabBox, type SlabMetrics } from "./board.ts";

/** The colors of the three faces of a solid that a still shows: the top, the south face and the east or west face. */
export interface FaceColors {
  readonly top: string;
  readonly south: string;
  readonly side: string;
}

/** A line color with its opacity from 0 to 1. */
export interface StillStroke {
  readonly color: string;
  readonly opacity: number;
}

/**
 * The colors of a still. A still has the colors of one theme, because a picture of a page cannot see the theme of the page.
 * The page chooses the still of its theme.
 */
export interface StillColors {
  /** The faces of the slabs of each tone. The default tone of a box is its depth, and the last tone is for each deeper box. */
  readonly levels: readonly [FaceColors, ...FaceColors[]];
  readonly stack: FaceColors;
  /** The line between two cubes of a stack. */
  readonly line: StillStroke;
  /** A thin edge on the top of each slab, for a dark theme. With no edge, a top has no line. */
  readonly edge?: StillStroke;
}

/** The options of a still. */
export interface StillOptions<B extends SlabBox> {
  readonly metrics?: SlabMetrics;
  /** This function gives the tone of a box: an index of `levels`. The default is the depth of the box. */
  readonly toneOf?: (box: B) => number;
  /** With `true` (the default), each stack rises from its plinth one time when the picture loads. */
  readonly motion?: boolean;
  /** The space around the drawing, in the units of the picture. The default is 12. */
  readonly pad?: number;
}

/** The SVG of a still and its facts. */
export interface Still {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
  /** The count of the stacks. */
  readonly stacks: number;
  /** The count of the paths of the slabs and the stacks. */
  readonly paths: number;
}

type Point = readonly [number, number];

/** The three faces of a solid that the camera sees. */
interface Faces {
  readonly top: Point[];
  readonly south: Point[];
  readonly side: Point[];
}

/** A face set to paint, with its tone and its nearness to the camera. */
interface Piece {
  readonly tone: number;
  readonly f: Faces;
  readonly order: number;
}

/**
 * The motion of a still: each stack rises from its plinth one time when the picture loads, in three groups. A picture
 * of a page plays the animation with no script. With reduced motion, the stacks do not move.
 */
const MOTION = [
  ".k{transform-box:fill-box;transform-origin:50% 100%;animation:u .7s cubic-bezier(.2,.9,.3,1.15) both}",
  ".k:nth-child(3n){animation-delay:.14s}.k:nth-child(3n+1){animation-delay:.28s}",
  "@keyframes u{from{transform:scaleY(0);opacity:0}}",
  "@media (prefers-reduced-motion:reduce){.k{animation:none}}",
].join("");

/** A color must not end its rule or the style element. */
const UNSAFE = /[<>{};]/u;

/** This function gives a color for the style of a still, or throws a `RangeError` for a text that is not safe in CSS. */
function color(value: string): string {
  if (UNSAFE.test(value)) throw new RangeError(`The color "${value}" has a character that ends a rule of CSS.`);
  return value;
}

/** This function gives the CSS of a still for `colors`: the class `d<tone>` of each slab and the class `k` of each stack. */
export function stillStyle(colors: StillColors, motion = true): string {
  const faces = (selector: string, c: FaceColors): string =>
    `${selector}.t{fill:${color(c.top)}}${selector}.f{fill:${color(c.south)}}${selector}.s{fill:${color(c.side)}}`;
  const parts = colors.levels.map((c, tone) => faces(`.d${tone}`, c));
  if (colors.edge !== undefined) {
    const tops = colors.levels.map((_, tone) => `.d${tone}.t`).join(",");
    parts.push(`${tops}{stroke:${color(colors.edge.color)};stroke-opacity:${colors.edge.opacity};stroke-width:1;vector-effect:non-scaling-stroke}`);
  }
  parts.push(faces(".k ", colors.stack));
  parts.push(`.k .l{fill:none;stroke:${color(colors.line.color)};stroke-opacity:${colors.line.opacity};stroke-width:2}`);
  if (motion) parts.push(MOTION);
  return parts.join("");
}

/**
 * This function draws the still of `board`: an SVG picture with an orthographic camera at `angles`, in `colors`.
 * The function needs no browser. Each slab is one level above its parent, and each stack starts at one height on a plinth.
 */
export function drawStill<B extends SlabBox>(board: SlabBoard<B>, angles: ViewAngles, colors: StillColors, options: StillOptions<B> = {}): Still {
  const metrics = options.metrics ?? SLAB_METRICS;
  const last = colors.levels.length - 1;
  const toneOf = (box: B): number => Math.max(0, Math.min(last, Math.round(options.toneOf?.(box) ?? box.depth)));
  const { right, up, back } = viewAxes(angles);
  // The point on the picture of a point of the scene: x to the east, y up, z to the south. The y of the picture goes down.
  const project = (x: number, y: number, z: number): Point => [x * right.x + y * right.y + z * right.z, -(x * up.x + y * up.y + z * up.z)];
  // The nearness of a point to the camera, for the order of the paint.
  const near = (x: number, y: number, z: number): number => x * back.x + y * back.y + z * back.z;
  const east = back.x >= 0;
  const fmt = (n: number): string => Math.round(n).toString();
  const poly = (pts: readonly Point[]): string => "M" + pts.map(([u, v]) => `${fmt(u)} ${fmt(v)}`).join("L") + "Z";
  // The camera sees the top, the south face, and the east face (a camera on the east side) or the west face.
  const faces = (x: number, z: number, w: number, d: number, y0: number, y1: number): Faces => {
    const sx = east ? x + w : x;
    return {
      top: [project(x, y1, z), project(x + w, y1, z), project(x + w, y1, z + d), project(x, y1, z + d)],
      south: [project(x, y1, z + d), project(x + w, y1, z + d), project(x + w, y0, z + d), project(x, y0, z + d)],
      side: [project(sx, y1, z), project(sx, y1, z + d), project(sx, y0, z + d), project(sx, y0, z)],
    };
  };

  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  const grow = (f: Faces): void => {
    for (const [u, v] of [...f.top, ...f.south, ...f.side]) {
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
  };
  const byLevel = new Map<number, Piece[]>();
  const add = (depth: number, piece: Piece): void => {
    const list = byLevel.get(depth) ?? [];
    list.push(piece);
    byLevel.set(depth, list);
  };

  const level = metrics.level;
  for (const box of board.boxes) {
    const y0 = box.depth * level, y1 = y0 + level;
    const f = faces(box.x, box.y, box.w, box.h, y0, y1);
    grow(f);
    add(box.depth, { tone: toneOf(box), f, order: near(box.x + box.w / 2, y1, box.y + box.h / 2) });
  }

  // The plinth of each stack: one piece at each level above its box, in the tone of its box, with the slabs of that level.
  const stacks = placedStacks(board, metrics);
  for (const s of stacks) {
    const { x, z, w, d } = s.footprint;
    for (let depth = s.box.depth + 1; (depth + 1) * level <= s.base; depth += 1) {
      add(depth, { tone: toneOf(s.box), f: faces(x, z, w, d, depth * level, (depth + 1) * level), order: near(x + w / 2, (depth + 1) * level, z + d / 2) });
    }
  }

  // One path for each face of each tone of each level. The slabs of one level do not overlap on the ground, so one path keeps the order.
  const parts: string[] = [];
  for (const depth of [...byLevel.keys()].sort((a, b) => a - b)) {
    const list = (byLevel.get(depth) ?? []).sort((a, b) => a.order - b.order);
    const tones = [...new Set(list.map((piece) => piece.tone))].sort((a, b) => a - b);
    for (const [face, key] of [["s", "side"], ["f", "south"], ["t", "top"]] as const) {
      for (const tone of tones) parts.push(`<path class="d${tone} ${face}" d="${list.filter((piece) => piece.tone === tone).map((piece) => poly(piece.f[key])).join("")}"/>`);
    }
  }

  // The stacks, from the back to the front. Each stack is one solid with a line between its cubes.
  const order = [...stacks].sort((a, b) => near(a.footprint.x + a.footprint.w / 2, a.base, a.footprint.z + a.footprint.d / 2) - near(b.footprint.x + b.footprint.w / 2, b.base, b.footprint.z + b.footprint.d / 2));
  for (const s of order) {
    const { x, z, w, d } = s.footprint;
    const f = faces(x, z, w, d, s.base, s.top);
    grow(f);
    const lines: string[] = [];
    for (let i = 1; i < s.items.length; i += 1) {
      const y = s.base + i * metrics.step;
      const a = project(x, y, z + d), b = project(x + w, y, z + d);
      const c = east ? project(x + w, y, z) : project(x, y, z);
      const run = east ? [a, b, c] : [c, a, b];
      lines.push("M" + run.map(([u, v]) => `${fmt(u)} ${fmt(v)}`).join("L"));
    }
    parts.push(`<g class="k"><path class="s" d="${poly(f.side)}"/><path class="f" d="${poly(f.south)}"/><path class="t" d="${poly(f.top)}"/>${lines.length > 0 ? `<path class="l" d="${lines.join("")}"/>` : ""}</g>`);
  }

  const pad = options.pad ?? 12;
  const empty = !Number.isFinite(minU);
  const [x0, y0, w0, h0] = empty ? [0, 0, 0, 0] : [minU, minV, maxU - minU, maxV - minV];
  const viewBox = [x0 - pad, y0 - pad, w0 + 2 * pad, h0 + 2 * pad].map((n) => Math.round(n)) as [number, number, number, number];
  const style = stillStyle(colors, options.motion ?? true);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(" ")}" width="${viewBox[2]}" height="${viewBox[3]}"><style>${style}</style>${parts.join("")}</svg>`;
  return { svg, viewBox, stacks: stacks.length, paths: parts.length };
}

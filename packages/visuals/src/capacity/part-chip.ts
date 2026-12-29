import { escapeAttribute, escapeHtml } from "@mark1russell7/text";
import { cssColor } from "@mark1russell7/text/css";
import type { PartMark, PartState } from "../marks/part.ts";
import { estimateWidth, shorterText } from "../text-fit.ts";
import { PART_WORDS, type PartWords } from "./part.ts";
import { coordinate, signOf, type CapacityColors } from "./picture.ts";

/** The name of a glyph. */
export type PartGlyph = "program" | "core" | "memory" | "bus" | "ring" | "queue" | "hook" | "table" | "socket" | "device" | "chip" | "port" | "cable" | "switch";

/** The glyph of each kind of part, as the path of a line in a square of 20 by 20. */
export const PART_GLYPHS: Readonly<Record<PartGlyph, string>> = {
  program: "M2 4h16v12H2z M5 8l3 2-3 2 M10 13h5",
  core: "M5 5h10v10H5z M8 2v3 M12 2v3 M8 15v3 M12 15v3 M2 8h3 M2 12h3 M15 8h3 M15 12h3",
  memory: "M2 6h16v8H2z M6 6v8 M10 6v8 M14 6v8",
  bus: "M2 7h16 M2 13h16 M6 4v12 M14 4v12",
  ring: "M10 2a8 8 0 1 0 0.01 0z M10 6a4 4 0 1 0 0.01 0z M10 2v4 M10 14v4 M2 10h4 M14 10h4",
  queue: "M2 5h16v10H2z M7 5v10 M11 5v10 M15 5v10",
  hook: "M10 2v9a4 4 0 1 1-6 0 M7 2h6",
  table: "M2 4h16v12H2z M2 8h16 M2 12h16 M8 4v12",
  socket: "M10 2a8 8 0 1 0 0.01 0z M7 8v3 M13 8v3",
  device: "M2 5h16v8H2z M5 13v3 M9 13v3 M13 13v3",
  chip: "M4 4h12v12H4z M7 7h6v6H7z",
  port: "M3 4h14v12H3z M7 16v-5h6v5",
  cable: "M1 10c4-8 6 8 9 0s5-8 9 0",
  switch: "M2 6h16v8H2z M5 9h7l-2-2 M15 11H8l2 2",
};

/** The part of a {@link PartMark} that its small form shows. */
export type PartChipMark = Pick<PartMark, "record" | "level" | "label" | "state">;

/** The colors of the small form of a part: a color for each level, and the color of the line, the glyph and the name. */
export type PartChipColors = Pick<CapacityColors, "levels" | "accent">;

/** The place and the size of the small form of a part, in the unit of the drawing that holds it. */
export interface PartChipOptions {
  /** The left side of the box. The default is 0. */
  readonly x?: number | undefined;
  /** The top of the box. The default is 0. */
  readonly y?: number | undefined;
  /** The width of the box. The default is 96, and the smallest width is 48. */
  readonly width?: number | undefined;
  /** The height of the box. The default is 48, and the smallest height is 44. */
  readonly height?: number | undefined;
  /** The words that replace the English words. */
  readonly words?: Partial<Pick<PartWords, "levels" | "states">> | undefined;
}

/** The small form of a part as SVG. */
export interface PartChip {
  /** A group `<g>` for the drawing of a page. It has no `<svg>` around it. */
  readonly svg: string;
  /** One line with the label, the state and the level, for a screen reader. */
  readonly line: string;
}

/** The space at the sides, and the place of the glyph. The sign has its center from the right side and the top, and its radius. */
const SIDE = 8;
const GLYPH_TOP = 6;
const SIGN = { side: 10, top: 11, radius: 4 };
/** The smallest box that has space for the glyph, the sign and the name. */
const LEAST = { width: 48, height: 44 };
/** The dashes of the line of the box for each state. A part that is on has a full line. */
const DASHES: Readonly<Record<PartState, string>> = { on: "", waits: ' stroke-dasharray="8 4"', off: ' stroke-dasharray="1.5 4"' };

/**
 * This function draws the small form of a part: a box with a glyph, the sign of its level and its name. Use it for the nodes of a diagram.
 * A page puts the group in its own SVG, and joins its lines to the box.
 *
 * - The sign has the shape of its level, so the level is not only a color. The title tells it in words.
 * - The line around a part that waits has long dashes, and the line around a part that is off has dots. The title tells the state too.
 * - A name that does not fit in the box gets shorter. The title has the full name.
 * - The function throws a `RangeError` for a color that is not safe.
 */
export function drawPartChip(part: PartChipMark, glyph: PartGlyph, colors: PartChipColors, options: PartChipOptions = {}): PartChip {
  const { x = 0, y = 0 } = options;
  const width = Math.max(options.width ?? 96, LEAST.width);
  const height = Math.max(options.height ?? 48, LEAST.height);
  const words = { ...PART_WORDS, ...options.words };
  const accent = cssColor(colors.accent);
  const line = `${part.label}: ${words.states[part.state]}. ${words.levels[part.level]}.`;
  const name = shorterText(part.label, width - 2 * SIDE, estimateWidth);
  const svg = [
    `<g data-record="${escapeAttribute(part.record)}" data-level="${part.level}" data-state="${part.state}"><title>${escapeHtml(line)}</title>`,
    `<rect x="${coordinate(x)}" y="${coordinate(y)}" width="${coordinate(width)}" height="${coordinate(height)}" rx="4" fill="none" stroke="${accent}"${DASHES[part.state]} pointer-events="all"/>`,
    `<path data-glyph="${glyph}" d="${PART_GLYPHS[glyph]}" transform="translate(${coordinate(x + SIDE)} ${coordinate(y + GLYPH_TOP)})" fill="none" stroke="${accent}" stroke-width="1.5"/>`,
    signOf(part.level, x + width - SIGN.side, y + SIGN.top, SIGN.radius, cssColor(colors.levels[part.level])),
    `<text x="${coordinate(x + SIDE)}" y="${coordinate(y + height - SIDE)}" fill="${accent}" font-family="system-ui, sans-serif" font-size="13">${escapeHtml(name)}</text></g>`,
  ].join("");
  return { svg, line };
}

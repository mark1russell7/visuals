import { escapeAttribute, escapeHtml } from "@mark1russell7/text";
import { cssColor } from "@mark1russell7/text/css";
import { levelShape, shapeRing, type Level } from "../marks/levels.ts";
import { estimateWidth, shorterText } from "../text-fit.ts";
import type { BeamMark, BeltMark, BlockMark, CapacityMark, CapacityState, DialMark, SlotsMark } from "./mark.ts";
import { BLOCK_GAP, DIAL_START, DIAL_SWEEP, beamPulses, beltPlaces, beltTrack, blockParts, dialAngle, slotRows } from "./model.ts";
import { capacityText, type CapacityText, type CapacityTextOptions } from "./words.ts";

/**
 * The colors of the marks of capacity. The theme of the stage has them, so the flat picture and the stage use one record.
 * A picture has the colors of one theme. A page with a light and a dark theme draws the picture again when its theme changes.
 */
export interface CapacityColors {
  /** The color of each level. It is the color of a used part, of the fill of a dial, of an item and of a pulse. */
  readonly levels: Readonly<Record<Level, string>>;
  /** The color of a held part. */
  readonly held: string;
  /** The color of a free part: the line around it in a flat picture, and its clear solid on a stage. */
  readonly free: string;
  /** The color of the base of a dial, of a grid, of a belt and of a beam. */
  readonly track: string;
  /** The color of the text, the needle, the limit mark, an arrow and the line around a mark with a highlight. */
  readonly accent: string;
}

/** The options of the flat picture of a mark. */
export interface CapacityPictureOptions extends CapacityTextOptions {
  /** The width of the picture, in CSS pixels. The default is 280, for a list on a phone. The smallest width is 120. */
  readonly width?: number | undefined;
  /**
   * The width of the widest beam of the list, in the unit of the space. Give it to each beam of a list, and their lines compare.
   * The default is the width of the beam, so its line is the widest line.
   */
  readonly widest?: number | undefined;
}

/** The flat picture of a mark as SVG, with its size and its text. */
export interface CapacityPicture {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
  readonly text: CapacityText;
}

/** The width of a picture with no option, and the smallest width, in CSS pixels. */
const WIDTH = 280;
const WIDTH_LEAST = 120;
/** The height of one line of text, and the top of the figure below the first line. */
const LINE = 16;
const TOP = 24;
/** The space between the figure and the text. */
const SPACE = 6;
/** The thickness of the bar of a block, the largest side of a cell, and the radius of a dial. */
const BAR = 20;
const CELL = 22;
const DIAL = 34;
/** The height of a belt and of a beam, and the side of an item. Then the largest line of a beam, and the space of an arrow. */
const LANE = 24;
const ITEM = 12;
const BEAM = 10;
const ARROW = 12;

/** The figure of a mark: its parts, its height and the place of the text. */
interface Figure {
  readonly parts: readonly string[];
  readonly height: number;
  /** The left side of the text next to the figure. With no value, the text is below the figure. */
  readonly beside?: number;
}

/** The checked colors of one picture. */
export type Paint = Readonly<Record<"level" | "held" | "free" | "track" | "accent", string>>;

/** This function gives the text of a coordinate with two decimals at most. */
export const coordinate = (value: number): string => String(Number(value.toFixed(2)));
const n = coordinate;

/** This function gives the lines of a hatch in a box, as the path of an SVG. The lines go up to the right. */
export function hatchPath(x: number, y: number, w: number, h: number, step: number = 5): string {
  const lines: string[] = [];
  // A line has the points with the same sum of their offsets from the corner at the top left.
  for (let sum = step / 2; sum < w + h; sum += step) {
    const left = Math.max(0, sum - h);
    const right = Math.min(w, sum);
    lines.push(`M${n(x + left)} ${n(y + sum - left)}L${n(x + right)} ${n(y + sum - right)}`);
  }
  return lines.join("");
}

/** This function draws a part in its state. A used part is solid, a held part has a hatch, and a free part has only its line. */
export function stateBox(state: CapacityState, x: number, y: number, w: number, h: number, paint: Paint): string {
  if (state === "used") return `<rect data-state="used" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${paint.level}"/>`;
  // The line is in the box, so it does not go into the gap. A very thin part has a line of its width.
  const line = Math.min(1, w, h);
  const color = paint[state];
  const border = `<rect data-state="${state}" x="${n(x + line / 2)}" y="${n(y + line / 2)}" width="${n(w - line)}" height="${n(h - line)}" fill="none" stroke="${color}" stroke-width="${n(line)}"/>`;
  // The hatch stays in the line around the part, so it does not go into the gap.
  return state === "free" ? border : `${border}<path d="${hatchPath(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2))}" fill="none" stroke="${color}" stroke-width="1.5"/>`;
}

/** This function draws the head of an arrow with its tip at a point. */
const arrow = (x: number, y: number, color: string): string => `<path d="M${n(x - 5)} ${n(y - 5)}L${n(x)} ${n(y)}L${n(x - 5)} ${n(y + 5)}" fill="none" stroke="${color}" stroke-width="2"/>`;

function blockFigure(mark: BlockMark, width: number, paint: Paint): Figure {
  // The stack goes from the left to the right, so the height of the block is the width of the picture.
  const parts = blockParts({ ...mark, height: width }, BLOCK_GAP);
  return { parts: parts.map(({ state, from, to }) => stateBox(state, from, TOP, to - from, BAR, paint)), height: BAR };
}

function slotsFigure(mark: SlotsMark, width: number, paint: Paint): Figure {
  const cell = Math.min(CELL, width / mark.columns);
  const rows = slotRows(mark);
  const gap = Math.min(BLOCK_GAP, cell / 4);
  return {
    // The row 0 is at the bottom, as a person sees it in front of the plane.
    parts: mark.slots.map((state, index) => {
      const row = Math.floor(index / mark.columns);
      return stateBox(state, (index % mark.columns) * cell, TOP + (rows - 1 - row) * cell, cell - gap, cell - gap, paint);
    }),
    height: rows * cell,
  };
}

function dialFigure(mark: DialMark, paint: Paint): Figure {
  const cx = DIAL + 6;
  const cy = TOP + DIAL + 4;
  const at = (value: number, radius: number): string => {
    const angle = dialAngle(value);
    return `${n(cx + Math.cos(angle) * radius)} ${n(cy - Math.sin(angle) * radius)}`;
  };
  const arc = (role: string, value: number, color: string, wide: number): string => {
    const large = value * DIAL_SWEEP > Math.PI ? 1 : 0;
    return `<path data-part="${role}" d="M${at(0, DIAL)}A${String(DIAL)} ${String(DIAL)} 0 ${String(large)} 1 ${at(value, DIAL)}" fill="none" stroke="${color}" stroke-width="${String(wide)}"/>`;
  };
  const value = Math.min(Math.max(mark.value, 0), 1);
  const parts = [arc("track", 1, paint.track, 4)];
  if (value > 0) parts.push(arc("fill", value, paint.level, 8));
  parts.push(`<path data-part="needle" d="M${n(cx)} ${n(cy)}L${at(value, DIAL * 0.68)}" stroke="${paint.accent}" stroke-width="2"/>`);
  if (mark.limit !== undefined) parts.push(`<path data-part="limit" d="M${at(mark.limit, DIAL - 8)}L${at(mark.limit, DIAL + 6)}" stroke="${paint.accent}" stroke-width="2.5"/>`);
  // The lowest point of the dial is at the two ends of its arc.
  return { parts, height: DIAL + 8 + DIAL * Math.sin(DIAL_START - Math.PI), beside: 2 * (DIAL + 6) + 8 };
}

function beltFigure(mark: BeltMark, width: number, time: number, paint: Paint): Figure {
  const track = beltTrack(mark);
  const middle = TOP + LANE / 2;
  const room = width - ARROW - ITEM;
  const items = beltPlaces(mark, time, track).map(({ distance }) => {
    const x = track.length > 0 ? (distance / track.length) * room : 0;
    return `<rect data-part="item" x="${n(x)}" y="${n(middle - ITEM / 2)}" width="${String(ITEM)}" height="${String(ITEM)}" rx="2" fill="${paint.level}"/>`;
  });
  const rails = [middle - LANE / 2 + 1, middle + LANE / 2 - 1].map((y) => `M0 ${n(y)}H${n(width - ARROW)}`).join("");
  return { parts: [`<path data-part="track" d="${rails}" stroke="${paint.track}" stroke-width="2"/>`, ...items, arrow(width - 1, middle, paint.accent)], height: LANE };
}

function beamFigure(mark: BeamMark, width: number, time: number, widest: number, paint: Paint): Figure {
  const middle = TOP + LANE / 2;
  const wide = Math.min(Math.max((mark.width / widest) * BEAM, 1), BEAM);
  const radius = wide / 2 + 3;
  const room = width - ARROW;
  const pulses = beamPulses(mark, time).map((place) => `<circle data-part="pulse" cx="${n(radius + place * (room - 2 * radius))}" cy="${n(middle)}" r="${n(radius)}" fill="${paint.level}"/>`);
  return { parts: [`<path data-part="beam" d="M0 ${n(middle)}H${n(room)}" stroke="${paint.track}" stroke-width="${n(wide)}"/>`, ...pulses, arrow(width - 1, middle, paint.accent)], height: LANE };
}

/** This function draws the sign of a level. Its shape comes from `levelShape`, as the sign of a marker on a stage. */
export function signOf(level: Level, x: number, y: number, radius: number, color: string): string {
  const shape = levelShape(level);
  if (shape === "disc") return `<circle data-sign="disc" cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" fill="${color}"/>`;
  if (shape === "ring") return `<circle data-sign="ring" cx="${n(x)}" cy="${n(y)}" r="${n(radius * 0.76)}" fill="none" stroke="${color}" stroke-width="${n(radius * 0.48)}"/>`;
  const points = shapeRing(shape, radius).map(([px, py]) => `${n(x + px)},${n(y - py)}`).join(" ");
  return `<polygon data-sign="${shape}" points="${points}" fill="${color}"/>`;
}

/** This function breaks a text after its commas, so that each line fits in a width. A part that is too long gets shorter. */
function linesOf(text: string, width: number): readonly string[] {
  const lines: string[] = [];
  let line = "";
  for (const part of text.split(/(?<=,) /u)) {
    const longer = line === "" ? part : `${line} ${part}`;
    if (line === "" || estimateWidth(longer) <= width) line = longer;
    else {
      lines.push(line);
      line = part;
    }
  }
  return [...lines, line].map((each) => shorterText(each, width, estimateWidth));
}

/**
 * This function draws the flat picture of a mark of capacity as SVG, for a list or for a page with no WebGL. It needs no browser.
 * - The first line has the sign of the level, the label and the word of the level. The figure and the values are below it.
 * - A used part is solid, a held part has a hatch, and a free part has only its line. Thus no state is in the color alone.
 * - The picture has the role `img`, and its title has the full text for a screen reader.
 * - The picture has no style element, so a page with a strict content policy shows it. It escapes each text of the mark.
 * - The function throws a `RangeError` for a color that is not safe.
 */
export function drawCapacity(mark: CapacityMark, colors: CapacityColors, options: CapacityPictureOptions = {}): CapacityPicture {
  const width = Math.max(options.width ?? WIDTH, WIDTH_LEAST);
  const time = options.time ?? 0;
  const paint: Paint = {
    level: cssColor(colors.levels[mark.level]),
    held: cssColor(colors.held),
    free: cssColor(colors.free),
    track: cssColor(colors.track),
    accent: cssColor(colors.accent),
  };
  const figureOf = (): Figure => {
    switch (mark.type) {
      case "block":
        return blockFigure(mark, width, paint);
      case "slots":
        return slotsFigure(mark, width, paint);
      case "dial":
        return dialFigure(mark, paint);
      case "belt":
        return beltFigure(mark, width, time, paint);
      case "beam":
        return beamFigure(mark, width, time, Math.max(options.widest ?? mark.width, mark.width), paint);
    }
  };
  const figure = figureOf();
  const text = capacityText(mark, options);

  // The word of the level has its space first. The label gets the rest.
  const level = shorterText(text.level, width / 2, estimateWidth);
  const label = shorterText(mark.label, width - 18 - estimateWidth(level) - 8, estimateWidth);
  const left = figure.beside ?? 0;
  const lines = linesOf(text.state, width - left);
  const first = figure.beside === undefined ? TOP + figure.height + SPACE + 12 : TOP + figure.height / 2 + 4 - ((lines.length - 1) * LINE) / 2;
  const height = Math.ceil(Math.max(TOP + figure.height, first + (lines.length - 1) * LINE) + SPACE);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" data-record="${escapeAttribute(mark.record)}" viewBox="0 0 ${n(width)} ${String(height)}" width="${n(width)}" height="${String(height)}" font-family="system-ui, sans-serif" font-size="13" fill="${paint.accent}">`,
    `<title>${escapeHtml(text.line)}</title>`,
    signOf(mark.level, 7, 10, 5, paint.level),
    `<text x="18" y="14" font-weight="600">${escapeHtml(label)}</text>`,
    `<text x="${n(width)}" y="14" text-anchor="end">${escapeHtml(level)}</text>`,
    ...figure.parts,
    ...lines.map((line, index) => `<text x="${n(left)}" y="${n(first + index * LINE)}">${escapeHtml(line)}</text>`),
    "</svg>",
  ].join("");
  return { svg, viewBox: [0, 0, width, height], text };
}

import { escapeAttribute, escapeHtml } from "@mark1russell7/text";
import { cssColor } from "@mark1russell7/text/css";
import type { Level } from "../marks/levels.ts";
import { portPlan, type PartMark, type PartState } from "../marks/part.ts";
import { estimateWidth, shorterText } from "../text-fit.ts";
import type { BlockMark, CapacityState } from "./mark.ts";
import { coordinate, signOf, stateBox, type CapacityColors } from "./picture.ts";
import { CAPACITY_WORDS } from "./words.ts";

/** The state of capacity that draws each state of a part. A part that is on is solid, and a part that is off has only its line. A part that waits is thin or has a hatch. */
const LOOKS: Readonly<Record<PartState, CapacityState>> = { on: "used", waits: "held", off: "free" };

/**
 * This function gives the body of a part as a block, for `createCapacity`. The block has the record of the part, so a pick gives the part.
 * Put the marks of `partPorts` above it with `createMarkers`.
 */
export function partBlock({ record, kind, level, label, frame, across, width, depth, height, state }: PartMark): BlockMark {
  const look = LOOKS[state];
  return { type: "block", record, kind, level, label, frame, across, width, depth, height, capacity: 1, used: look === "used" ? 1 : 0, held: look === "held" ? 1 : 0, unit: "" };
}

/** The words of a part. A page with a different language gives its own words. */
export interface PartWords {
  /** The word of each level. */
  readonly levels: Readonly<Record<Level, string>>;
  /** The word of each state. */
  readonly states: Readonly<Record<PartState, string>>;
  /** This function gives the text of the count of the ports. */
  readonly ports: (count: number) => string;
}

/** The English words of a part. */
export const PART_WORDS: PartWords = {
  levels: CAPACITY_WORDS.levels,
  states: { on: "On", waits: "Waits", off: "Off" },
  ports: (count) => (count === 1 ? "1 port" : `${String(count)} ports`),
};

/** The options of the flat form of a part. */
export interface PartPictureOptions {
  /** The width of the picture, in CSS pixels. The default is 280, and the smallest width is 120. */
  readonly width?: number | undefined;
  /** The largest height of the body, in CSS pixels. The default is 160. */
  readonly mostHeight?: number | undefined;
  /** The words that replace the English words. */
  readonly words?: Partial<PartWords> | undefined;
}

/** The flat form of a part as SVG. */
export interface PartPicture {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
  /** The point of each port on the edge of the body, by the name of the port. A page joins its lines to these points. */
  readonly ports: ReadonlyMap<string, { readonly x: number; readonly y: number }>;
  /** One line with the label, the state, the level and each port, for a screen reader. */
  readonly line: string;
}

/** The radius of the sign of a port, the distance of its center from the edge, and the space around the body for it. */
const SIGN = 5;
const AWAY = 8;
const SPACE = 16;
const TOP = 24;
/** The text below the body: its base line and the space for it. */
const BASE = 14;
const FOOT = 20;

/**
 * This function draws the flat form of a part as SVG: its plan from above, with the front at the bottom. It needs no browser.
 *
 * - The plan has the proportions of the part, and each port is at the place that it has in space.
 * - A part that is on is solid, a part that waits has a hatch, and a part that is off has only its line. The words are also in the picture.
 * - Each port has the sign of its level, with its own shape, and a title.
 * - The function throws a `RangeError` for a color that is not safe.
 */
export function drawPart(part: PartMark, colors: CapacityColors, options: PartPictureOptions = {}): PartPicture {
  const words = { ...PART_WORDS, ...options.words };
  const width = Math.max(options.width ?? 280, 120);
  const color = (level: Level): string => cssColor(colors.levels[level]);
  const paint = { level: color(part.level), held: cssColor(colors.held), free: cssColor(colors.free), track: cssColor(colors.track), accent: cssColor(colors.accent) };
  const scale = Math.min((width - 2 * SPACE) / part.width, (options.mostHeight ?? 160) / part.depth);
  const [wide, tall] = [part.width * scale, part.depth * scale];
  const middle = { x: width / 2, y: TOP + SPACE + tall / 2 };
  const ports = new Map(
    part.ports.map((port) => {
      const plan = portPlan(part, port);
      return [port.id, { x: middle.x + plan.x * scale, y: middle.y + plan.y * scale }] as const;
    }),
  );
  const signs = part.ports.map((port) => {
    const at = ports.get(port.id) ?? middle;
    const [dx, dy] = { left: [-1, 0], right: [1, 0], front: [0, 1], back: [0, -1] }[port.side] as [number, number];
    const own = color(port.level);
    return [
      `<g data-port="${escapeAttribute(port.id)}"><title>${escapeHtml(`${port.label}: ${words.levels[port.level]}`)}</title>`,
      `<path d="M${coordinate(at.x)} ${coordinate(at.y)}l${coordinate(dx * AWAY)} ${coordinate(dy * AWAY)}" stroke="${own}" stroke-width="2"/>`,
      `${signOf(port.level, at.x + dx * AWAY, at.y + dy * AWAY, SIGN, own)}</g>`,
    ].join("");
  });
  const level = shorterText(words.levels[part.level], width / 2, estimateWidth);
  const label = shorterText(part.label, width - 18 - estimateWidth(level) - 8, estimateWidth);
  const state = `${words.states[part.state]}, ${words.ports(part.ports.length)}`;
  const line = [`${part.label}: ${words.states[part.state]}. ${words.levels[part.level]}.`, ...part.ports.map((port) => `${port.label}: ${words.levels[port.level]}.`)].join(" ");
  const foot = TOP + 2 * SPACE + tall;
  const height = Math.ceil(foot + FOOT);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" role="img" data-record="${escapeAttribute(part.record)}" viewBox="0 0 ${coordinate(width)} ${String(height)}" width="${coordinate(width)}" height="${String(height)}" font-family="system-ui, sans-serif" font-size="13" fill="${paint.accent}">`,
    `<title>${escapeHtml(line)}</title>`,
    signOf(part.level, 7, 10, 5, paint.level),
    `<text x="18" y="14" font-weight="600">${escapeHtml(label)}</text>`,
    `<text x="${coordinate(width)}" y="14" text-anchor="end">${escapeHtml(level)}</text>`,
    stateBox(LOOKS[part.state], middle.x - wide / 2, middle.y - tall / 2, wide, tall, paint),
    ...signs,
    `<text x="0" y="${coordinate(foot + BASE)}">${escapeHtml(shorterText(state, width, estimateWidth))}</text>`,
    "</svg>",
  ].join("");
  return { svg, viewBox: [0, 0, width, height], ports, line };
}

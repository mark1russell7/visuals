import type { Rect } from "@mark1russell7/layout-contract";
import { flatNest, type NestBox } from "../capacity/nest.ts";
import type { CapacityColors } from "../capacity/picture.ts";
import { FIT_PADDING, rectToScreen, UNIT_VIEW, type PictureView } from "../graph/camera.ts";
import { drawShapes } from "../graph/draw.ts";
import type { PaintShape } from "../graph/paint.ts";
import type { PictureContent, PicturePick } from "../graph/stage.ts";
import type { Highlight } from "../highlight.ts";
import type { Level } from "../marks/levels.ts";
import { shorterText } from "../text-fit.ts";
import { createZoomLevels, ZOOM_THRESHOLDS, zoomFactor, zoomPath, type ZoomLevelsOptions, type ZoomPart, type ZoomThresholds } from "./levels.ts";

/** The text and the level of a box of a zoom. */
export interface ZoomItem {
  readonly label: string;
  /** A short second line of a closed box, for example the count of its parts. */
  readonly text?: string | undefined;
  /** The level gives the color. The default is `ok`. */
  readonly level?: Level | undefined;
}

/** The value of a box for the page. */
export interface ZoomPick {
  readonly record: string;
  readonly label: string;
  /** The records from the first level to the box, for a line of names that goes back out. */
  readonly path: readonly string[];
}

/** The colors of the flat picture of a zoom. */
export interface ZoomColors extends Pick<CapacityColors, "levels" | "accent"> {
  /** The color of the text. */
  readonly ink: string;
  /** The color of the inside of each box, below its level. */
  readonly surface: string;
}

/** The options of a picture of a zoom. */
export interface ZoomOptions extends ZoomLevelsOptions {
  /** This function gives the text and the level of a box. */
  readonly item: (record: string) => ZoomItem;
  /** The content starts this function each time a box starts to open or to close, with the records of the open boxes. */
  readonly onOpen?: ((open: ReadonlySet<string>) => void) | undefined;
}

/** The font of the names, with no size. */
const FONT = "system-ui, sans-serif";
/** The height of a name of a closed box, of a name of an open box and of a second line, in CSS pixels. */
const NAME = 15;
const HEAD = 13;
const LINE = 13;
/** The distance between two lines of text, in CSS pixels. */
const STEP = 19;
const fontOf = (size: number): string => `600 ${String(size)}px ${FONT}`;
const LINE_FONT = `400 ${String(LINE)}px ${FONT}`;
/** The space next to a name, in CSS pixels. */
const SPACE = 8;
/** The strength of the color of the level in a closed box. A text stays clear on it. */
const TINT = 0.22;
/** The scale of the parts of a box at the start of its move. */
const START = 0.86;

/** This function gives the rectangle of a box in a flat picture: the floor of the nest, seen from above. */
export function zoomRect(box: Pick<NestBox, "x" | "z" | "w" | "d">): Rect {
  return { x: box.x, y: box.z, w: box.w, h: box.d };
}

/** This function gives the size of a box on a flat screen, in CSS pixels: the side of the square with the same area. */
export function zoomSize(box: Pick<NestBox, "w" | "d">, view: Pick<PictureView, "k">): number {
  return Math.sqrt(box.w * box.d) * view.k;
}

/** The part of the free length that a box fills when it opens and when it closes, for a box of each shape. */
const FILLS = 0.95;
const FILLS_LEAST = 0.93;

/**
 * This function gives the size that opens a box in a picture, for `openBoxes`: the size on the screen over the factor of the picture.
 * A box that fills the picture on one axis has the size that opens it. So a view of one long and thin box shows its parts.
 */
export function pictureSize(box: Pick<NestBox, "w" | "d">, frame: { readonly view: Pick<PictureView, "k">; readonly width: number; readonly height: number }, thresholds: ZoomThresholds = ZOOM_THRESHOLDS): number {
  const { view, width, height } = frame;
  const free = (length: number): number => Math.max(length - 2 * FIT_PADDING, 1);
  const fills = Math.max((box.w * view.k) / free(width), (box.d * view.k) / free(height));
  const least = fills >= FILLS ? thresholds.open : fills >= FILLS_LEAST ? Math.min(thresholds.close, thresholds.open) : 0;
  return Math.max(least, zoomSize(box, view) / zoomFactor(Math.min(width, height)));
}

/** This function gives the value of a pick of a box. */
export function zoomPick(roots: readonly NestBox[], record: string, item: ZoomOptions["item"]): ZoomPick {
  return { record, label: item(record).label, path: zoomPath(roots, record).map((box) => box.record) };
}

const between = (from: number, to: number, part: number): number => from + (to - from) * part;

/** This function puts the words of a name into lines with a width. A word that is too long gets a cut. */
function linesOf(label: string, width: number, measure: (text: string) => number): readonly string[] {
  const lines: string[] = [];
  for (const word of label.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && measure(`${last} ${word}`) <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.map((line) => shorterText(line, width, measure)).filter((line) => line !== "");
}

/** What the paint of a zoom needs of the camera and of the page. */
export interface ZoomPaint {
  readonly view: PictureView;
  readonly width: number;
  readonly height: number;
  readonly colors: ZoomColors;
  readonly item: ZoomOptions["item"];
  readonly highlight: (record: string) => Highlight;
  /** This function gives the width of a text in a font, in CSS pixels. */
  readonly measure: (font: string, text: string) => number;
}

/**
 * This function gives the shapes of the boxes of a zoom, in CSS pixels. The list is in the order of the paint.
 *
 * - A closed box has the color of its level, its name in the middle and its second line.
 * - An open box has only the line of its level, and its name goes to the top. The boxes in it grow from its middle.
 * - A name that needs more than one line in a closed box does not go to the top. It goes away, and the name at the top comes.
 * - A name with no room is not there. A box out of the picture has no shape.
 */
export function zoomShapes(parts: readonly ZoomPart<NestBox>[], paint: ZoomPaint): readonly PaintShape[] {
  const shapes: PaintShape[] = [];
  /** The rectangle of each box in the move, for the boxes in it. */
  const places = new Map<string, Rect>();
  const opened = new Map<string, number>();
  for (const { box, show, open } of parts) {
    const full = rectToScreen(paint.view, zoomRect(box));
    const around = box.parent === undefined ? undefined : places.get(box.parent);
    const scale = around === undefined ? 1 : between(START, 1, opened.get(box.parent ?? "") ?? 1);
    // The parts of a box grow from the middle of the box, so they start near the name of the closed box.
    const middle = around === undefined ? { x: 0, y: 0 } : { x: around.x + around.w / 2, y: around.y + around.h / 2 };
    const at: Rect = { x: middle.x + (full.x - middle.x) * scale, y: middle.y + (full.y - middle.y) * scale, w: full.w * scale, h: full.h * scale };
    places.set(box.record, at);
    opened.set(box.record, open);
    if (show <= 0 || at.x > paint.width || at.y > paint.height || at.x + at.w < 0 || at.y + at.h < 0) continue;
    const item = paint.item(box.record);
    const color = paint.colors.levels[item.level ?? "ok"];
    const lit = paint.highlight(box.record);
    const outline = { kind: "rect", ...at, radius: Math.min(6, at.w / 8, at.h / 8) } as const;
    shapes.push({ type: "shape", outline, fill: paint.colors.surface, opacity: show });
    if (open < 1) shapes.push({ type: "shape", outline, fill: color, opacity: show * TINT * (1 - open) });
    shapes.push({ type: "shape", outline, stroke: lit === 0 ? color : paint.colors.accent, lineWidth: lit === 0 ? 1.5 : 1.5 + 1.5 * lit, opacity: show });

    // The room for the name of an open box ends at its first box.
    const head = box.children.length === 0 ? 0 : Math.min(...box.children.map((child) => child.z - box.z)) * paint.view.k;
    const wide = at.w - 2 * SPACE;
    const middleOf = { x: at.x + at.w / 2, y: at.y + at.h / 2 };
    const write = (text: string, x: number, y: number, font: string, opacity: number): void => {
      if (text !== "" && opacity > 0) shapes.push({ type: "text", text, x, y, font, align: "center", fill: paint.colors.ink, opacity: show * opacity });
    };
    const lines = linesOf(item.label, wide, (text) => paint.measure(fontOf(NAME), text));
    const one = lines.length === 1;
    const detail = item.text !== undefined && paint.measure(LINE_FONT, item.text) <= wide && at.h >= (lines.length + 1) * STEP + SPACE ? item.text : undefined;
    const count = lines.length + (detail === undefined ? 0 : 1);
    const lineY = (index: number): number => middleOf.y + (index - (count - 1) / 2) * STEP;
    const room = head >= HEAD + 4;
    const font = fontOf(one ? between(NAME, HEAD, open) : HEAD);
    const name = at.h < STEP ? "" : shorterText(item.label, wide, (text) => paint.measure(font, text));
    const left = at.x + SPACE + paint.measure(font, name) / 2;
    // A name of more than one line goes away in the middle, and the name of the open box comes at the top.
    if (!one && at.h >= lines.length * STEP) lines.forEach((line, index) => { write(line, middleOf.x, lineY(index), fontOf(NAME), 1 - open); });
    if (one) write(name, between(middleOf.x, left, open), between(lineY(0), at.y + head / 2, room ? open : 0), font, room ? 1 : 1 - open);
    else if (room) write(name, left, at.y + head / 2, font, open);
    if (detail !== undefined) write(detail, middleOf.x, lineY(lines.length), LINE_FONT, 1 - open);
  }
  return shapes;
}

/**
 * This function makes the content of a flat stage for boxes in boxes that open at a zoom. `createPictureStage` of the entry `./graph` shows it.
 *
 * - A box that is large on the screen opens: its parts replace it, with a move between the two forms. A box that is small closes.
 * - The parts of a closed box are not in the picture, and the pointer does not find them.
 * - The bounds are the boxes of the first level. Give the stage a large `limits.max`, because a small box opens only at a large zoom.
 * - For a person who asks for less motion, a box opens and closes with no move.
 */
export function createZoomPicture(roots: readonly NestBox[], options: ZoomOptions): PictureContent<ZoomPick, ZoomColors> {
  const levels = createZoomLevels(roots, options);
  const records = new Set(flatNest(roots).map((box) => box.record));
  const rects = roots.map(zoomRect);
  const left = Math.min(...rects.map(({ x }) => x));
  const top = Math.min(...rects.map(({ y }) => y));
  const bounds: Rect = rects.length === 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: left, y: top, w: Math.max(...rects.map(({ x, w }) => x + w)) - left, h: Math.max(...rects.map(({ y, h }) => y + h)) - top };
  return {
    bounds,
    has: (record) => records.has(record),
    pick({ point }): PicturePick<ZoomPick> | undefined {
      // Each box comes before the boxes in it, so the last box is the deepest box.
      const found = levels.parts().filter(({ box, show }) => show >= 0.5 && point.x >= box.x && point.x <= box.x + box.w && point.y >= box.z && point.y <= box.z + box.d).at(-1);
      return found === undefined ? undefined : { record: found.box.record, value: zoomPick(roots, found.box.record, options.item) };
    },
    draw(context, frame, colors, highlight): boolean {
      const { turned, active } = levels.step((box) => pictureSize(box, frame, options.thresholds), frame.seconds, frame.settle);
      if (turned) options.onOpen?.(levels.open());
      const measure = (font: string, text: string): number => {
        context.font = font;
        return context.measureText(text).width;
      };
      drawShapes(context, zoomShapes(levels.parts(), { view: frame.view, width: frame.width, height: frame.height, colors, item: options.item, highlight, measure }), UNIT_VIEW);
      return active;
    },
  };
}

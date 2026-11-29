import { overlapOf, segmentThroughShape, type PictureBox, type Rect } from "@mark1russell7/layout-contract";
import { indexPicture, paintPicture, type PaintShape, type PaintText } from "@mark1russell7/visuals/graph";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { denseSample } from "./dense.test-util.ts";
import { labelOf } from "./document.ts";
import { LIGHT_THREAD_THEME, TEXT_ZOOM, threadLooks } from "./looks.ts";
import { threadPicture } from "./picture.ts";
import { sampleThread } from "./sample.ts";
import { flatSample } from "./sample.test-util.ts";

/** The zooms of a far view that the probe examines, from the farthest view to the start of a near view. */
const FAR_ZOOMS = [0.05, 0.1, 0.2, 0.3, 0.45, 0.6, TEXT_ZOOM - 0.01];

/** This function gives the width of a text in a font: a fixed share of the size of the font for each letter. */
function measure(font: string, text: string): number {
  return text.length * fontSize(font) * 0.55;
}

/** This function gives the size of a font in CSS pixels, from a CSS font such as `600 13px sans-serif`. */
function fontSize(font: string): number {
  return Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? Number.NaN);
}

/** This function gives the rectangle of a text, in units of the picture. */
function textRect(shape: PaintText): Rect {
  const scale = shape.scale ?? 1;
  const w = measure(shape.font, shape.text) * scale;
  const h = fontSize(shape.font) * scale;
  const x = shape.align === "center" ? shape.x - w / 2 : shape.align === "right" ? shape.x - w : shape.x;
  return { x, y: shape.y - h / 2, w, h };
}

/** This function tells if two rectangles have an area in common. */
function covers(a: Rect, b: Rect): boolean {
  const overlap = overlapOf(a, b);
  return overlap.x > 0 && overlap.y > 0;
}

describe.each([
  ["a dense made-up document", denseSample()],
  ["a wide dense made-up document", denseSample(10, 8)],
  ["the nested sample", sampleThread()],
  ["the flat sample", flatSample()],
])("the names of the topics of %s", (_, document) => {
  const thread = threadPicture(document, fakeAdvance, { timeZone: "UTC" });
  const index = indexPicture(thread.picture);
  const theme = LIGHT_THREAD_THEME;
  const looks = threadLooks(() => ({ thread, proposals: false }));
  const paint = (zoom: number, lit?: string): PaintShape[] => paintPicture(index, looks, theme, { zoom, highlight: (record) => (record === lit ? 1 : 0), measure });
  /** The boxes with no child that the view draws at a zoom. */
  const leaves = (zoom: number): PictureBox[] =>
    thread.picture.boxes.filter((box) => !index.children.has(box.id) && looks.box(box, { highlight: 0, focus: "all", zoom, container: false }, theme) !== undefined);
  /** The topics that are pills: the topics with no box in them. */
  const pills = thread.picture.boxes.filter((box) => thread.kinds.get(box.id) === "topic" && !index.children.has(box.id));
  const names = new Map(thread.source.boxes.map((box) => [box.id, labelOf(box)]));
  /** This function tells if a paint list has the full name of a topic: each line of its label, as texts that keep a height. */
  const named = (shapes: readonly PaintShape[], topic: PictureBox): boolean => {
    const lines = (index.boxLabels.get(topic.id) ?? []).filter((label) => label.data?.["role"] === "text").flatMap((label) => label.lines.filter((line) => line.trim() !== ""));
    const texts = new Set(shapes.flatMap((shape) => (shape.type === "text" && shape.fill === theme.topicText ? [shape.text] : [])));
    return lines.length > 0 && lines.every((line) => texts.has(line));
  };

  it("has pills with unique names", () => {
    expect(pills.length).toBeGreaterThan(0);
    const all = pills.map((pill) => names.get(pill.id));
    expect(new Set(all).size).toBe(all.length);
  });

  it.each(FAR_ZOOMS)("gives each topic a name, a name with a line, or a name on hover at the zoom %s", (zoom) => {
    const shapes = paint(zoom);
    const nameless = pills.filter((pill) => !named(shapes, pill) && !named(paint(zoom, pill.id), pill)).map((pill) => names.get(pill.id));
    expect(nameless).toEqual([]);
  });

  it.each(FAR_ZOOMS)("has no name over a box with no child of a different record, or over a different name, at the zoom %s", (zoom) => {
    const shapes = paint(zoom);
    const boxes = leaves(zoom);
    /** The rectangles of the names: the rectangle of a name and of a larger box, with the id of its box. */
    const rects: { id: string | undefined; text: string; rect: Rect }[] = [];
    for (const shape of shapes) {
      if (shape.type === "text" && (shape.scale ?? 1) > 1) rects.push({ id: undefined, text: shape.text, rect: textRect(shape) });
      if (shape.type === "shape" && shape.box !== undefined && shape.outline.kind === "rect") rects.push({ id: shape.box, text: shape.box, rect: shape.outline });
    }
    const over: string[] = [];
    for (const { id, text, rect } of rects) {
      // A name covers its own box. A text in a larger box has no id, so it gets the id of the larger box around it.
      const own = id ?? rects.find((other) => other.id !== undefined && covers(rect, other.rect))?.id;
      for (const box of boxes) if (box.id !== own && covers(rect, box)) over.push(`${text} over ${box.id}`);
    }
    const plates = rects.filter((one) => one.id !== undefined);
    for (let i = 0; i < plates.length; i++) for (let j = i + 1; j < plates.length; j++) if (covers(plates[i]!.rect, plates[j]!.rect)) over.push(`${plates[i]!.text} over ${plates[j]!.text}`);
    expect(over).toEqual([]);
  });

  it.each(FAR_ZOOMS)("has no line of a name through a box with no child or a name at the zoom %s", (zoom) => {
    const shapes = paint(zoom);
    const boxes = leaves(zoom);
    const plates = shapes.flatMap((shape) => (shape.type === "shape" && shape.box !== undefined && shape.outline.kind === "rect" ? [{ id: shape.box, ...shape.outline }] : []));
    const through: string[] = [];
    for (const shape of shapes) {
      if (shape.type !== "shape" || shape.stroke !== theme.muted || shape.outline.kind !== "path" || shape.outline.path.length !== 2) continue;
      const [move, line] = shape.outline.path;
      if (move?.kind !== "move" || line?.kind !== "line") continue;
      // The line starts at the edge of its box and stops at the edge of its name, so it goes through neither of them.
      for (const box of [...boxes, ...plates]) if (segmentThroughShape(move.to, line.to, box, 0.01)) through.push(box.id);
    }
    expect(through).toEqual([]);
  });

  it.each(FAR_ZOOMS)("names at least as many topics with no pointer as the looks with no line, at the zoom %s", (zoom) => {
    // The looks with no line give each name with no free place only on hover.
    const noLine: typeof looks = { ...looks, label: (label, state, palette, record) => {
      const look = looks.label(label, state, palette, record);
      return look === undefined ? undefined : { ...look, leader: undefined };
    } };
    const shown = pills.filter((pill) => named(paint(zoom), pill)).length;
    const before = paintPicture(index, noLine, theme, { zoom, highlight: () => 0, measure });
    expect(shown).toBeGreaterThanOrEqual(pills.filter((pill) => named(before, pill)).length);
  });

  it("names more topics with lines in the middle zooms of a dense document", () => {
    if (pills.length < 50) return;
    const lines = (zoom: number): number => paint(zoom).filter((shape) => shape.type === "shape" && shape.stroke === theme.muted && shape.outline.kind === "path" && shape.outline.path.length === 2).length;
    expect(lines(0.2) + lines(0.3)).toBeGreaterThan(0);
  });
});

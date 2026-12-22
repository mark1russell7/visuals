import { describe, expect, it, vi } from "vitest";
import type { PictureView } from "../graph/camera.ts";
import type { PaintShape } from "../graph/paint.ts";
import type { PictureFrame } from "../graph/stage.ts";
import type { Highlight } from "../highlight.ts";
import { ZOOM_THRESHOLDS, zoomParts } from "./levels.ts";
import { createZoomPicture, pictureSize, zoomRect, zoomShapes, type ZoomColors } from "./picture.ts";
import { HOST, itemOf } from "./sample.ts";

const colors: ZoomColors = { levels: { unknown: "#111111", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, accent: "#f2b705", ink: "#000000", surface: "#ffffff" };
const measure = (_font: string, text: string): number => text.length * 7;
const shapesOf = (shareOf: (record: string) => number, view: PictureView = { x: 0, y: 0, k: 200 }, highlight: (record: string) => Highlight = () => 0): readonly PaintShape[] =>
  zoomShapes(zoomParts([HOST], shareOf), { view, width: 900, height: 900, colors, item: itemOf, highlight, measure });
const texts = (shapes: readonly PaintShape[]): readonly string[] => shapes.flatMap((shape) => (shape.type === "text" ? [shape.text] : []));
const strokes = (shapes: readonly PaintShape[]): readonly string[] => shapes.flatMap((shape) => (shape.type === "shape" && shape.stroke !== undefined ? [shape.stroke] : []));

/** A canvas context that keeps the texts of a picture. */
function fakeContext(): { readonly context: CanvasRenderingContext2D; readonly drawn: string[] } {
  const drawn: string[] = [];
  const none = (): void => undefined;
  const context = new Proxy({ measureText: (text: string) => ({ width: text.length * 7 }), fillText: (text: string) => void drawn.push(text) } as object, {
    get: (target, key) => (key in target ? Reflect.get(target, key) : none),
    set: () => true,
  }) as unknown as CanvasRenderingContext2D;
  return { context, drawn };
}
const frameOf = (view: PictureView, seconds = 1, settle = false): PictureFrame => ({ view, width: 900, height: 900, area: { x: 0, y: 0, w: 900, h: 900 }, pixelRatio: 1, seconds, settle });

describe("zoomShapes", () => {
  it("shows the name and the second line of a closed box, and the names of the parts of an open box", () => {
    expect(texts(shapesOf(() => 0))).toEqual(["Name of host"]);
    expect(texts(shapesOf((record) => (record === "host" ? 1 : 0)))).toEqual(["Name of host", "Name of vm-1", "jobs", "Name of vm-2", "jobs"]);
  });

  it("puts the name of a box with no part in its middle, above its second line", () => {
    const leaf = zoomShapes([{ box: { ...HOST, children: [] }, show: 1, open: 0 }], { view: { x: 0, y: 0, k: 100 }, width: 900, height: 900, colors, item: () => ({ label: "Job 1", text: "8 GB" }), highlight: () => 0, measure });
    expect(leaf.flatMap((shape) => (shape.type === "text" ? [[shape.text, shape.x, shape.y]] : []))).toEqual([["Job 1", 200, 190.5], ["8 GB", 200, 209.5]]);
  });

  it("moves the name to the top of an open box, above its first part", () => {
    const top = (share: number): number => shapesOf((record) => (record === "host" ? share : 0)).find((shape) => shape.type === "text")!.y;
    expect(top(0)).toBe(400);
    expect(top(1)).toBeLessThan((HOST.children[0]!.z - HOST.z) * 200);
    expect(top(0.5)).toBeGreaterThan(top(1));
  });

  it("lets the parts grow from the middle of the box to their place", () => {
    const sideOf = (share: number): number => {
      const sides = shapesOf((record) => (record === "host" ? share : 0)).flatMap((shape) => (shape.type === "shape" && shape.outline.kind === "rect" && shape.fill === colors.surface ? [shape.outline.w] : []));
      return sides[1] ?? Number.NaN;
    };
    expect(sideOf(1)).toBeCloseTo(HOST.children[0]!.w * 200, 6);
    expect(sideOf(0.5)).toBeLessThan(sideOf(1));
  });

  it("gives each box the color of its level, and a highlight the color of the page", () => {
    expect(strokes(shapesOf(() => 1))).toEqual(["#1f5fa8", "#1f5fa8", "#c62f2f", "#1f5fa8", "#1f5fa8", "#1f5fa8"]);
    expect(strokes(shapesOf(() => 0, undefined, () => 1))).toEqual(["#f2b705"]);
  });

  it("has no shape for a box out of the picture, and no name with no room", () => {
    expect(shapesOf(() => 1, { x: 5000, y: 0, k: 200 })).toEqual([]);
    expect(texts(shapesOf(() => 0, { x: 0, y: 0, k: 4 }))).toEqual([]);
  });
});

describe("the name of a narrow box", () => {
  const narrow = { ...HOST, w: 0.35 };
  const at = (open: number) => zoomShapes([{ box: narrow, show: 1, open }], { view: { x: 0, y: 0, k: 200 }, width: 900, height: 900, colors, item: () => ({ label: "Web server" }), highlight: () => 0, measure });

  it("has one line for each word when the box is closed, and one line at the top when it is open", () => {
    expect([texts(at(0)), texts(at(1))]).toEqual([["Web", "server"], ["Web se…"]]);
  });
});

describe("pictureSize", () => {
  const frame = (k: number, side = 448) => ({ view: { k }, width: side, height: side });

  it("opens a long and thin box that fills the picture, and not the box in it", () => {
    const thin = { w: 0.1, d: 4 };
    expect(pictureSize(thin, frame(100))).toBe(ZOOM_THRESHOLDS.open);
    expect(pictureSize({ w: 0.1, d: 3.6 }, frame(100))).toBeLessThan(ZOOM_THRESHOLDS.close);
    expect(pictureSize({ w: 0.1, d: 3.76 }, frame(100))).toBe(ZOOM_THRESHOLDS.close);
  });

  it("opens a box at a smaller size in a small picture", () => {
    expect(pictureSize({ w: 1, d: 1 }, frame(50, 240))).toBe(100);
  });
});

describe("createZoomPicture", () => {
  it("opens the levels with the zoom, and closes them again", () => {
    const onOpen = vi.fn();
    const content = createZoomPicture([HOST], { item: itemOf, onOpen });
    const { context, drawn } = fakeContext();
    const show = (k: number): readonly string[] => {
      drawn.length = 0;
      expect(content.draw(context, frameOf({ x: 0, y: 0, k }), colors, () => 0)).toBe(false);
      return [...drawn];
    };
    expect(show(30)).toEqual(["Name of host"]);
    expect(show(60).length).toBeGreaterThan(1);
    expect(show(30)).toEqual(["Name of host"]);
    expect(onOpen.mock.calls.map(([open]) => [...(open as ReadonlySet<string>)])).toEqual([["host"], []]);
  });

  it("asks for the next picture while a box opens, and not for a person who asks for less motion", () => {
    const { context } = fakeContext();
    const draw = (settle: boolean): boolean => createZoomPicture([HOST], { item: itemOf }).draw(context, frameOf({ x: 0, y: 0, k: 200 }, 0.01, settle), colors, () => 0);
    expect([draw(false), draw(true)]).toEqual([true, false]);
  });

  it("picks the deepest box that the picture shows, with its way", () => {
    const content = createZoomPicture([HOST], { item: itemOf });
    const { context } = fakeContext();
    const job = HOST.children[0]!.children[0]!;
    const at = (k: number) => {
      content.draw(context, frameOf({ x: 0, y: 0, k }), colors, () => 0);
      const point = { x: job.x + job.w / 2, y: job.z + job.d / 2 };
      return content.pick({ point, screen: point, view: { x: 0, y: 0, k }, slack: 5 })?.value;
    };
    expect(at(10)).toEqual({ record: "host", label: "Name of host", path: ["host"] });
    expect(at(1000)).toEqual({ record: "job-1", label: "Name of job-1", path: ["host", "vm-1", "job-1"] });
    expect(content.pick({ point: { x: -1, y: 0 }, screen: { x: 0, y: 0 }, view: { x: 0, y: 0, k: 1 }, slack: 5 })).toBeUndefined();
  });

  it("has the bounds of the first level, and each record", () => {
    const content = createZoomPicture([HOST, { ...HOST, record: "second", x: 5, children: [] }], { item: itemOf });
    expect(content.bounds).toEqual({ x: 0, y: 0, w: 9, h: 4 });
    expect([content.has("job-3"), content.has("nobody")]).toEqual([true, false]);
    expect(zoomRect(HOST)).toEqual({ x: 0, y: 0, w: 4, h: 4 });
    expect(createZoomPicture([], { item: itemOf }).bounds.w).toBe(1);
  });
});

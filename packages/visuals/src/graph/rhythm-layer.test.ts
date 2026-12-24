import { pathOf, PICTURE_SCHEMA, type LayoutPicture } from "@mark1russell7/layout-contract";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chartTelemetry } from "../charts/otel.ts";
import { RHYTHM_PULSE } from "../charts/rhythm-model.ts";
import { LIGHT_PICTURE_THEME } from "./looks.ts";
import type { PaintShape } from "./paint.ts";
import { indexPicture } from "./records.ts";
import { createRhythmLayer, laneLevel, RHYTHM_LANE, rhythmShapes, SHARED_BEAT_COLOR, type RhythmLayer, type RhythmLayerOptions, type RhythmPaintState } from "./rhythm-layer.ts";
import { pictureRhythms } from "./rhythm-model.ts";
import { fakeContext } from "./sample.ts";
import { stackPictureContents } from "./stack.ts";
import type { PictureFrame } from "./stage.ts";

/** Two connected boxes, and one box with no beat. */
const GRAPH: LayoutPicture = {
  schema: PICTURE_SCHEMA,
  boxes: [
    { id: "three", x: 0, y: 0, w: 200, h: 100 },
    { id: "four", x: 400, y: 0, w: 200, h: 100 },
    { id: "quiet", x: 800, y: 0, w: 200, h: 100 },
  ],
  routes: [
    { id: "link", source: "three", target: "four", path: pathOf([{ x: 200, y: 50 }, { x: 400, y: 50 }]) },
    { id: "aside", source: "four", target: "quiet", path: pathOf([{ x: 600, y: 50 }, { x: 800, y: 50 }]) },
  ],
  labels: [],
};
const BEATS = { three: 3, four: 4 };
const INDEX = indexPicture(GRAPH);
const RHYTHMS = pictureRhythms({ boxes: GRAPH.boxes.map(({ id }) => id), routes: GRAPH.routes, beats: BEATS });
const COLORS = { beat: "blue", shared: "red" };
const ALL = { x: 0, y: 0, w: 1000, h: 100 };
const LOOP = 4;

const shapesAt = (state: Partial<RhythmPaintState> = {}): ReturnType<typeof rhythmShapes> => rhythmShapes(INDEX, RHYTHMS, LIGHT_PICTURE_THEME, COLORS, { zoom: 1, visible: ALL, loop: LOOP, ...state });
const dots = (shapes: readonly PaintShape[]): readonly PaintShape[] => shapes.filter((shape) => shape.type === "shape" && shape.outline.kind === "ellipse");
/** The outlines with a stroke in one of the two colors: the pulses of the boxes are rectangles, and the light of a route is a path. */
const lit = (shapes: readonly PaintShape[]): readonly string[] =>
  shapes.flatMap((shape) => (shape.type === "shape" && (shape.stroke === "red" || shape.stroke === "blue") ? [`${shape.outline.kind === "path" ? "route" : shape.outline.kind === "rect" && shape.outline.x < 300 ? "three" : "four"} ${shape.stroke}`] : []));
const texts = (shapes: readonly PaintShape[]): readonly string[] => shapes.flatMap((shape) => (shape.type === "text" ? [shape.text] : []));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("rhythmShapes", () => {
  it("lights the route only at the beat that its two ends share", () => {
    expect(lit(shapesAt({ place: 0 }).shapes)).toEqual(["route red", "three red", "four red"]);
    // Each other beat of 3 or of 4 lights only its own box.
    expect([1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4].map((place) => lit(shapesAt({ place }).shapes))).toEqual([["four blue"], ["three blue"], ["four blue"], ["three blue"], ["four blue"]]);
    // The next loop has the same shared beat.
    expect(lit(shapesAt({ place: 5 }).shapes)).toContain("route red");
  });

  it("has no light between two beats, and tells that no part changes", () => {
    const { shapes, active } = shapesAt({ place: 0.1 });
    expect(active).toBe(false);
    expect(lit(shapes)).toEqual([]);
    expect(shapesAt({ place: 0.25 }).active).toBe(true);
  });

  it("makes the pulse weaker until its end", () => {
    const strength = (place: number): number | undefined => shapesAt({ place }).shapes[0]?.opacity;
    const half = RHYTHM_PULSE / 2 / (LOOP * 1000);
    expect(strength(0)).toBe(1);
    expect(strength(half)).toBeCloseTo(0.5);
    expect(shapesAt({ place: 2 * half + 0.001 }).active).toBe(false);
  });

  it("has one dot for each beat, and a second color for a shared beat", () => {
    const seen = dots(shapesAt().shapes).map((shape) => (shape.type === "shape" && shape.outline.kind === "ellipse" ? [Math.round(shape.outline.cx), shape.fill] : []));
    expect(seen).toEqual([[10, "red"], [70, "blue"], [130, "blue"], [410, "red"], [455, "blue"], [500, "blue"], [545, "blue"]]);
  });

  it("has no pulse without a time, for a person who asks for less motion", () => {
    const { shapes, active, times } = shapesAt();
    expect(active).toBe(false);
    expect(times).toEqual([]);
    expect(lit(shapes)).toEqual([]);
    expect(dots(shapes)).toHaveLength(7);
  });

  it("shows the subdivisions and the exact times after a zoom to a box", () => {
    const box = { x: 0, y: 0, w: 200, h: 100 };
    const lines = (zoom: number): number => shapesAt({ zoom, visible: box }).shapes.filter((shape) => shape.type === "shape" && shape.outline.kind === "path").length;
    // One line is the line of the lane. The other lines are the subdivisions.
    expect([1, 2, 4].map((zoom) => lines(zoom) - 1)).toEqual([0, 3, 9]);
    expect(texts(shapesAt({ zoom: 1, visible: box }).shapes)).toEqual([]);
    expect(texts(shapesAt({ zoom: 2, visible: box }).shapes)).toEqual(["0", "1/3", "2/3"]);
    expect(texts(shapesAt({ zoom: 4, visible: box }).shapes)).toEqual(["0", "1/6", "1/3", "1/2", "2/3", "5/6"]);
    expect([10, 239, 240, 480, 1e6].map((width) => laneLevel(width, 3))).toEqual([0, 0, 1, 2, 4]);
    // A lane with many beats has no space for the quarters.
    expect(laneLevel(480, 20)).toBe(1);
  });

  it("shows the halves of 6 beats and their times on the narrow page of a phone", () => {
    // A box of 312 by 156 pixels fills the picture of a page of 390 pixels. Two beats have only 47 pixels between them.
    const phone = { zoom: 1.56, visible: { x: 0, y: 0, w: 200, h: 100 }, loop: LOOP };
    const lane = (beats: number): readonly PaintShape[] => rhythmShapes(INDEX, pictureRhythms({ boxes: ["three"], routes: [], beats: { three: beats } }), LIGHT_PICTURE_THEME, COLORS, phone).shapes;
    expect(lane(6).filter((shape) => shape.type === "shape" && shape.outline.kind === "path")).toHaveLength(1 + 6);
    expect(texts(lane(6))).toEqual(["0", "1/6", "1/3", "1/2", "2/3", "5/6"]);
    // Ten beats have no space for their times, and they keep their halves.
    expect([texts(lane(10)).length, dots(lane(10)).length, lane(10).length]).toEqual([0, 10, 21]);
  });

  it("keeps the lane clear of the round corners of a box at each zoom", () => {
    const [first] = dots(shapesAt({ zoom: 4 }).shapes);
    expect(first?.type === "shape" && first.outline.kind === "ellipse" ? [first.outline.cx, first.outline.cy, first.outline.rx] : []).toEqual([10, 90, RHYTHM_LANE.beat / 4]);
  });

  it("has no lane in a box that is too small, and nothing for a box out of view", () => {
    expect(shapesAt({ zoom: 0.2 }).shapes).toEqual([]);
    const right = shapesAt({ place: 0, visible: { x: 700, y: 0, w: 300, h: 100 } });
    expect(right).toEqual({ shapes: [], active: false, times: [] });
  });
});

/** This function makes a layer and a frame with a clock that the test moves. */
function player(options: Partial<RhythmLayerOptions<typeof LIGHT_PICTURE_THEME>> = {}, moves = true): {
  readonly layer: RhythmLayer<typeof LIGHT_PICTURE_THEME>;
  /** This function draws one picture at a time in milliseconds. It gives the calls of the canvas and the time that the layer asks for. */
  readonly at: (ms: number) => { readonly active: boolean; readonly calls: readonly string[]; readonly wait: number | undefined };
} {
  const now = vi.spyOn(performance, "now");
  const layer = createRhythmLayer<typeof LIGHT_PICTURE_THEME>(GRAPH, { beats: BEATS, loop: LOOP, ...options });
  return {
    layer,
    at: (ms) => {
      now.mockReturnValue(ms);
      let asked: number | undefined;
      const area = { x: 0, y: 0, w: 1000, h: 100 };
      const frame: PictureFrame = { view: { x: 0, y: 0, k: 1 }, width: 1000, height: 100, area, pixelRatio: 1, seconds: 0, settle: !moves, wait: moves ? (time) => void (asked = time) : undefined };
      const { context, calls } = fakeContext();
      const active = stackPictureContents([layer]).draw(context, frame, LIGHT_PICTURE_THEME, () => 0);
      return { active, calls, wait: asked };
    },
  };
}

describe("createRhythmLayer", () => {
  it("draws during a pulse, and waits for the next beat after it", () => {
    const { at } = player();
    // The loop starts at the first picture. At 4 s for a loop, the beats are at 0, 1000, 1333.3 and more.
    expect(at(5000)).toMatchObject({ active: true, wait: undefined });
    expect(at(5000).calls.join("\n")).toContain(SHARED_BEAT_COLOR);
    const between = at(5500);
    expect(between.active).toBe(false);
    expect(between.wait).toBeCloseTo(500);
    expect(at(6000).active).toBe(true);
    expect(at(6200).wait).toBeCloseTo(4000 / 3 - 1200);
  });

  it("asks for no picture with less motion, and still shows the beats", () => {
    const { at } = player({}, false);
    const still = at(5000);
    expect(still).toMatchObject({ active: false, wait: undefined });
    expect(still.calls.length).toBeGreaterThan(10);
    expect(at(6000).calls).toEqual(still.calls);
  });

  it("draws nothing after a person turns it off", () => {
    const { layer, at } = player();
    expect(layer.on()).toBe(true);
    layer.setOn(false);
    expect(layer.on()).toBe(false);
    expect(at(5000)).toMatchObject({ active: false, wait: undefined });
    expect(at(5000).calls.filter((call) => /stroke|fill/.test(call))).toEqual([]);
    layer.setOn(true);
    // The loop starts again at its first beat.
    expect(at(7777).active).toBe(true);
    expect(player({ on: false }).layer.on()).toBe(false);
  });

  it("has the bounds of its picture and no record, so the boxes below it stay the records", () => {
    const { layer } = player();
    expect(layer.bounds).toEqual({ x: 0, y: 0, w: 1000, h: 100 });
    expect(layer.has("three")).toBe(false);
    expect(layer.pick({ point: { x: 5, y: 5 }, screen: { x: 5, y: 5 }, view: { x: 0, y: 0, k: 1 }, slack: 5 })).toBeUndefined();
  });

  it("gives the rhythms as text, and changes them with a new picture", () => {
    const { layer } = player();
    expect(layer.text((id) => id.toUpperCase())).toBe("THREE: 3 beats. FOUR: 4 beats. THREE and FOUR beat together at 0 of the loop.");
    layer.setPicture(GRAPH, { three: 6, four: 4 });
    expect(layer.text()).toBe("three: 6 beats. four: 4 beats. three and four beat together at 0, 1/2 of the loop.");
    layer.setPicture({ ...GRAPH, routes: [] });
    expect(layer.text()).toBe("three: 6 beats. four: 4 beats.");
    expect(layer.rhythms().routes).toEqual([]);
  });

  it("warns about beats that it cannot draw, and draws the other beats", () => {
    const warned: unknown[] = [];
    const logger = { warn: (...args: unknown[]) => void warned.push(args) } as unknown as NonNullable<RhythmLayerOptions<typeof LIGHT_PICTURE_THEME>["logger"]>;
    const { layer } = player({ beats: { three: 3, four: 0.5, gone: 2 }, loop: -1, logger });
    expect(layer.faults().map(({ part }) => part)).toEqual(["loop", 'beats["four"]', 'beats["gone"]']);
    expect(layer.rhythms().boxes.map(({ id }) => id)).toEqual(["three"]);
    expect(JSON.stringify(warned)).toContain("graph-rhythm");
  });

  it("gives a span and a point of the metrics for each new picture of its beats", async () => {
    const capture = captureTelemetry();
    capture.register();
    try {
      const { layer, at } = player({ telemetry: chartTelemetry() });
      layer.setPicture(GRAPH, { three: 0 });
      at(0);
      const spans = (await capture.spans()).map(({ name, attributes }) => ({ name, attributes }));
      // A picture of a pulse is not a render: it has no span, so 60 pictures a second give no telemetry.
      expect(spans).toHaveLength(2);
      expect(JSON.stringify(spans[0])).toContain("graph-rhythm");
      expect(JSON.stringify(spans[0])).toContain("ready");
      expect(JSON.stringify(spans[1])).toContain("fault");
    } finally {
      await capture.shutdown();
    }
  });
});

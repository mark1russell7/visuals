import { overlapOf, pictureBounds, type LayoutPicture, type PictureBox, type Point, type Rect } from "@mark1russell7/layout-contract";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "../charts/log.ts";
import type { ChartOmission } from "../charts/parts.ts";
import { rhythmMarks, RHYTHM_PLAY_TIME, type RhythmMark } from "../charts/rhythm-model.ts";
import { renderTelemetry, type ChartRenderCause, type ChartTelemetry } from "../charts/telemetry.ts";
import { drawShapes } from "./draw.ts";
import type { PictureTheme } from "./looks.ts";
import { outlineOf, type PaintShape } from "./paint.ts";
import { beatPulse, checkPictureRhythms, nextBeat, pictureRhythms, pictureRhythmText, type PictureBeats, type PictureRhythms } from "./rhythm-model.ts";
import { indexPicture, routeLine, type PictureIndex } from "./records.ts";
import type { PictureContent } from "./stage.ts";

/** The name of the layer in the log records and the telemetry of a page. */
const KIND = "graph-rhythm";

/** The sizes of the lane of a box, in CSS pixels. The marks keep their size at each zoom. */
export const RHYTHM_LANE = {
  /** The least width of a box with a lane. */
  width: 48,
  /** The least height of a box with a lane. */
  height: 32,
  /** The least distance of the lane from the bottom of its box, and from each side. */
  inset: 10,
  /** The radius of the dot of a beat. */
  beat: 3,
  /** The least distance of two beats. A lane with less space shows no beat. */
  least: 8,
  /** A lane of two times this width shows the halves of its beats. Each lane of two times more width shows the next subdivisions. */
  closer: 120,
  /** The least distance of two subdivisions. A lane with many beats shows fewer levels. */
  fine: 12,
  /** The least distance of two texts of a time. */
  apart: 40,
  /** The least height of a box whose lane has the texts of its times. */
  texts: 96,
  /** The height of a text of a time. */
  letter: 11,
} as const;

/** The most levels of subdivisions of a lane: the halves, the quarters, the eighths and the sixteenths of a beat. */
const MOST_LEVEL = 4;

/** The colors of the layer. */
export interface RhythmLayerColors {
  /** The color of a beat. */
  readonly beat: string;
  /** The color of a beat that the two ends of a route share, and of the light of the route. */
  readonly shared: string;
}

/** The color of a shared beat in the default colors. It has a contrast of 3 to 1 or more on a white page and on a page that is almost black. */
export const SHARED_BEAT_COLOR = "#d95f02";

/** The options of `createRhythmLayer`. `T` is the type of the theme. */
export interface RhythmLayerOptions<T extends PictureTheme> {
  /** The count of the beats of each box in one loop, by the id of the box. */
  readonly beats: PictureBeats;
  /** The time of one loop, in seconds. The default is `RHYTHM_PLAY_TIME`. */
  readonly loop?: number | undefined;
  /** With `false`, the layer starts with no picture. The default is `true`. */
  readonly on?: boolean | undefined;
  /** This function gives the colors for a theme. The default has the accent of the theme and `SHARED_BEAT_COLOR`. */
  readonly colors?: ((theme: T) => RhythmLayerColors) | undefined;
  /** The name of the picture in the log records. The default is `The beats of a graph`. */
  readonly label?: string | undefined;
  /** The logger of the warnings about beats that the layer cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the page. Each new picture of the layer gets a span and a point of the metrics. `chartTelemetry` of `./charts/otel` gives them. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The layer of the beats of a graph. It has no record of its own, so a person points at the boxes and the routes below it. */
export interface RhythmLayer<T> extends PictureContent<never, T> {
  /** This function tells if the layer shows the beats. */
  on(): boolean;
  /** This function turns the beats on or off. Start `refresh` of the stage after it. */
  setOn(on: boolean): void;
  /** This function gives the layer a new picture, and optionally new beats. Start `refresh` of the stage after it. */
  setPicture(picture: LayoutPicture, beats?: PictureBeats): void;
  /** This function gives the exact times of the boxes and the routes. */
  rhythms(): PictureRhythms;
  /** This function gives the faults of the beats. The layer shows the other beats. */
  faults(): readonly ChartOmission[];
  /** This function gives the rhythms as one text, for a person who does not see the picture. `nameOf` gives the name of a box. */
  text(nameOf?: (id: string) => string): string;
}

/** The state of the layer for its shapes. */
export interface RhythmPaintState {
  /** The number of CSS pixels for one unit of the picture. */
  readonly zoom: number;
  /** The part of the picture in view. */
  readonly visible: Rect;
  /** The time of the player, in loops. With no value, the shapes have no pulse. */
  readonly place?: number | undefined;
  /** The time of one loop, in seconds. */
  readonly loop: number;
}

/** This function tells if a part of a rectangle is in view. A line with no width or no height can be in view. */
function inView(rect: Rect, visible: Rect): boolean {
  const { x, y } = overlapOf(rect, visible);
  return x >= 0 && y >= 0;
}

const laneMarks = new Map<string, readonly RhythmMark[]>();

/** This function gives the marks of a lane. It keeps them, because each picture of a pulse asks for the same marks. */
function marksOf(beats: number, level: number): readonly RhythmMark[] {
  const key = `${String(beats)}:${String(level)}`;
  let marks = laneMarks.get(key);
  if (marks === undefined) laneMarks.set(key, (marks = rhythmMarks({ parts: [{ name: "box", beats }] }, 0, level)));
  return marks;
}

/** This function gives how many times a distance goes into two halves before a half is shorter than `least`. */
const halvings = (distance: number, least: number): number => Math.floor(Math.log2(distance / least));

/**
 * This function gives the level of the subdivisions of a lane, from its width in CSS pixels and the count of its beats.
 * The width decides first, so a zoom to a box shows subdivisions also on the narrow page of a phone.
 */
export const laneLevel = (width: number, beats: number): number => Math.max(0, Math.min(MOST_LEVEL, halvings(width, RHYTHM_LANE.closer), halvings(width / beats, RHYTHM_LANE.fine)));

const line = (from: Point, to: Point, stroke: string, lineWidth: number, opacity: number): PaintShape => ({
  type: "shape",
  outline: { kind: "path", path: [{ kind: "move", to: from }, { kind: "line", to }] },
  stroke,
  lineWidth,
  opacity,
});

/** This function adds the lane of one box: a line, a dot for each beat, and the subdivisions that have space. */
function addLane(shapes: PaintShape[], box: PictureBox, beats: number, shared: ReadonlySet<string>, theme: PictureTheme, colors: RhythmLayerColors, { zoom, place, loop }: RhythmPaintState): void {
  const unit = 1 / zoom;
  if (box.w * zoom < RHYTHM_LANE.width || box.h * zoom < RHYTHM_LANE.height) return;
  // The corners of a box grow with the zoom, so the distance of the lane from them grows too.
  const inset = Math.max(RHYTHM_LANE.inset * unit, Math.min(box.w, box.h) / 10);
  const wide = box.w - 2 * inset;
  const gap = (wide * zoom) / beats;
  if (gap < RHYTHM_LANE.least) return;
  const level = laneLevel(wide * zoom, beats);
  const y = box.y + box.h - inset;
  shapes.push(line({ x: box.x + inset, y }, { x: box.x + inset + wide, y }, theme.mutedText, unit, 0.5));
  // The texts show from the first zoom that has subdivisions, one level behind them. A text needs the space of its longest fraction.
  const told = box.h * zoom >= RHYTHM_LANE.texts ? Math.min(level - 1, halvings(gap, RHYTHM_LANE.apart)) : -1;
  for (const mark of marksOf(beats, level)) {
    const x = box.x + inset + wide * mark.at;
    if (mark.level > 0) {
      const half = Math.max(2, 5 - mark.level) * unit;
      shapes.push(line({ x, y: y - half }, { x, y: y + half }, theme.mutedText, unit, 1));
    } else {
      const pulse = place === undefined ? 0 : beatPulse(place, mark.at, loop);
      const r = (RHYTHM_LANE.beat + 2 * pulse) * unit;
      shapes.push({ type: "shape", outline: { kind: "ellipse", cx: x, cy: y, rx: r, ry: r }, fill: shared.has(mark.exact) ? colors.shared : colors.beat, opacity: 1 });
    }
    if (mark.level <= told) {
      shapes.push({ type: "text", text: mark.exact, x, y: y - 14 * unit, font: `${String(RHYTHM_LANE.letter)}px sans-serif`, align: "center", fill: theme.mutedText, opacity: 1, scale: unit });
    }
  }
}

/**
 * This function gives the shapes of the layer for one time, in the order of the paint. It is pure, so a test examines it with no browser.
 * `active` is true while a beat in view has its pulse. `times` has the times of the beats of the boxes in view.
 */
export function rhythmShapes(index: PictureIndex, rhythms: PictureRhythms, theme: PictureTheme, colors: RhythmLayerColors, state: RhythmPaintState): { readonly shapes: readonly PaintShape[]; readonly active: boolean; readonly times: readonly number[] } {
  const { zoom, visible, place, loop } = state;
  const unit = 1 / zoom;
  const shapes: PaintShape[] = [];
  const times = new Set<number>();
  const shared = new Map<string, Set<string>>();
  let active = false;
  for (const { id, source, target, shared: together } of rhythms.routes) {
    for (const end of [source, target]) {
      const own = shared.get(end) ?? new Set<string>();
      for (const { exact } of together) own.add(exact);
      shared.set(end, own);
    }
    const route = index.routes.get(id);
    const bounds = route === undefined ? undefined : routeLine(route)?.bounds;
    if (route === undefined || place === undefined || bounds === undefined || !inView(bounds, visible)) continue;
    for (const { at } of together) times.add(at);
    const pulse = Math.max(0, ...together.map(({ at }) => beatPulse(place, at, loop)));
    if (pulse === 0) continue;
    active = true;
    shapes.push({ type: "shape", outline: { kind: "path", path: route.path }, stroke: colors.shared, lineWidth: (2 + 2 * pulse) * unit, opacity: pulse });
  }
  for (const { id, beats, times: own } of rhythms.boxes) {
    const box = index.boxes.get(id);
    if (box === undefined || !inView(box, visible)) continue;
    const both = shared.get(id) ?? new Set<string>();
    if (place !== undefined) {
      for (const { at, exact } of own) {
        times.add(at);
        const pulse = beatPulse(place, at, loop);
        if (pulse === 0) continue;
        active = true;
        shapes.push({ type: "shape", outline: outlineOf(box, 4, 3 * unit), stroke: both.has(exact) ? colors.shared : colors.beat, lineWidth: 2 * unit, opacity: pulse });
      }
    }
    addLane(shapes, box, beats, both, theme, colors, state);
  }
  return { shapes, active, times: [...times] };
}

/**
 * This function makes a layer that shows the beats of a graph. `stackPictureContents` puts it on top of the content of the same picture.
 *
 * - Each box with beats has a small lane at its bottom: one dot for each beat of the loop. A dot has the second color when a route shares the beat.
 * - At each beat, the outline of the box has a short pulse. A route has a pulse only at the beats that its two ends share.
 * - A zoom to a box shows the subdivisions of its beats, and then the exact times.
 * - Between two beats, the layer asks for no picture. Beats out of the view ask for none.
 * - A person who asks for less motion sees the lanes with no pulse.
 */
export function createRhythmLayer<T extends PictureTheme>(picture: LayoutPicture, options: RhythmLayerOptions<T>): RhythmLayer<T> {
  const colorsOf = options.colors ?? ((theme: T): RhythmLayerColors => ({ beat: theme.accent, shared: SHARED_BEAT_COLOR }));
  const loop = options.loop !== undefined && Number.isFinite(options.loop) && options.loop > 0 ? options.loop : RHYTHM_PLAY_TIME;
  const log = omissionLog(KIND, options.logger, CHART_FAULT_MESSAGE);
  const render = renderTelemetry(KIND, options.telemetry);
  let on = options.on ?? true;
  let beats = options.beats;
  let index = indexPicture(picture);
  let bounds: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let rhythms: PictureRhythms = { boxes: [], routes: [] };
  let faults: readonly ChartOmission[] = [];
  /** The time at which the loop started, in milliseconds. A layer that is off has none. */
  let start: number | undefined;

  const read = (cause: ChartRenderCause): void => {
    render(cause, () => {
      const graph = { boxes: [...index.boxes.keys()], routes: index.picture.routes, beats, loop: options.loop };
      bounds = pictureBounds(index.picture) ?? { x: 0, y: 0, w: 0, h: 0 };
      faults = checkPictureRhythms(graph);
      rhythms = pictureRhythms(graph);
      return { state: faults.length > 0 ? "fault" : rhythms.boxes.length === 0 ? "empty" : "ready", marks: rhythms.boxes.length + rhythms.routes.length };
    });
    void log(options.label ?? "The beats of a graph", faults);
  };
  read("create");

  return {
    get bounds(): Rect {
      return bounds;
    },
    has: () => false,
    pick: () => undefined,
    draw(context, frame, theme): boolean {
      if (!on) return false;
      const { view, width, height, wait } = frame;
      const now = performance.now();
      // A frame with no `wait` is for a person who asks for less motion.
      if (wait === undefined) start = undefined;
      else start ??= now;
      const place = start === undefined ? undefined : (now - start) / 1000 / loop;
      const visible = { x: -view.x / view.k, y: -view.y / view.k, w: width / view.k, h: height / view.k };
      const { shapes, active, times } = rhythmShapes(index, rhythms, theme, colorsOf(theme), { zoom: view.k, visible, place, loop });
      drawShapes(context, shapes, view);
      if (place === undefined || active) return active;
      const next = nextBeat(place, times, loop);
      if (next !== undefined) wait?.(next);
      return false;
    },
    on: () => on,
    setOn(next): void {
      on = next;
      start = undefined;
    },
    setPicture(next, more): void {
      index = indexPicture(next);
      beats = more ?? beats;
      read("data");
    },
    rhythms: () => rhythms,
    faults: () => faults,
    text: (nameOf) => pictureRhythmText(rhythms, nameOf),
  };
}

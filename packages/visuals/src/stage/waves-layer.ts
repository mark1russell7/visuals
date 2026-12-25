import type { Point, Point3, Rect } from "@mark1russell7/layout-contract";
import { chartElements, setAttribute as set } from "../charts/dom.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "../charts/log.ts";
import { waveShapes } from "../charts/waves-draw.ts";
import { WAVE_LEVELS, checkWaves, signalLevel, wavePicture, waveValueText, wavesOrder, wavesSpan, worstLevel, type WaveFormat, type WaveSignal, type WaveSpan } from "../charts/waves-model.ts";
import type { StageExtent } from "../extent.ts";
import type { Highlight } from "../highlight.ts";
import { placeLabels, type LabelSide } from "../labels/place.ts";
import { circleAround, screenPoint } from "../screen.ts";
import type { StageContent, StageFrame } from "./stage.ts";

/** The default sizes of the waves on a stage, in CSS pixels, and the count of the waves of a mark. The value `pad` is the free space around a group. */
export const WAVES_STAGE = { width: 84, height: 16, most: 2, pad: 44 } as const;

/** The live signals of one mark of a stage. */
export interface StageWaves {
  /** The name of the record of the mark. The waves get the highlight of this record. */
  readonly record: string;
  /** The point of the world that the waves are next to. */
  readonly at: Point3;
  readonly signals: readonly WaveSignal[];
  /** The radius of the mark at the point, in CSS pixels. The default is 0. */
  readonly clear?: number | undefined;
}

/** A group of marks that go together, for example the machines of one cluster. The stage shows a circle around them. */
export interface StageGroup {
  readonly name: string;
  /** The names of the records of the group. */
  readonly records: readonly string[];
}

/** The options of the waves on a stage. */
export interface StageWavesOptions {
  readonly marks: readonly StageWaves[];
  readonly groups?: readonly StageGroup[] | undefined;
  /** The largest count of the waves next to one mark. The signals with the worst level are first. The default is 2. */
  readonly most?: number | undefined;
  /** The size of the picture of one wave, in CSS pixels. The default is 84 by 16. */
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  /** The free space between the marks of a group and its circle, in CSS pixels. The default is 44. */
  readonly pad?: number | undefined;
  /** The texts of the values. The default is `waveValueText`. */
  readonly format?: WaveFormat | undefined;
  /** The sides of a mark that the waves can have, in the sequence of the tries. The default is above, below, right and left. */
  readonly sides?: readonly LabelSide[] | undefined;
  /** This function tells if the camera sees a point of the world from its position. The default shows each point. */
  readonly visible?: ((at: Point3, eye: Point3) => boolean) | undefined;
  /** The logger of the page. It gets a warning for a mark that has signals with a fault. */
  readonly logger?: ChartLogger | undefined;
}

/**
 * The waves of the marks of a stage: a content with no three.js object. Use `stackContents` to show it with the content of the marks.
 * The layer has no pick: the pointer goes through each wave to the picture.
 */
export interface StageWavesContent extends StageContent<never> {
  /** The element of the layer. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives new signals to some marks, by the name of the record. The other marks keep their signals. The marks do not move. */
  setSignals(signals: ReadonlyMap<string, readonly WaveSignal[]>): void;
}

/** One mark with the element of its waves. */
interface Part {
  readonly mark: StageWaves;
  readonly index: number;
  readonly element: HTMLElement;
  signals: readonly WaveSignal[];
  width: number;
  height: number;
  highlight: Highlight;
  /** The anchor in the picture, or `undefined` for a point that the camera does not see. */
  point: Point | undefined;
}

/** One group with the element of its circle. */
interface Bubble {
  readonly parts: readonly Part[];
  readonly element: HTMLElement;
}

/** The default sides: a wave is wide and low, so it is above or below its mark. */
const SIDES: readonly LabelSide[] = ["above", "below", "right", "left"];

/** The class of an element with no place in the picture. */
const OFF = "visuals-stage-off";

/** This function gives the space of the marks: each point, around the middle of the points. */
function extentOf(points: readonly Point3[]): StageExtent {
  const middle = (of: (point: Point3) => number): number => points.reduce((sum, point) => sum + of(point), 0) / Math.max(points.length, 1);
  const center = { x: middle((point) => point.x), y: middle((point) => point.y), z: middle((point) => point.z) };
  return { center, corners: points.length === 0 ? [center] : points };
}

/**
 * This function makes the layer of the waves in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * - Use the container of the stage, and give it `position: relative`. The layer then fills the picture, above the canvas.
 * - Each mark has a small stack of waves: the value and the picture of its worst signals. Each wave of the layer has the same span of time.
 * - A stack does not go on another stack or on a mark. The stack with the worst level gets its place first, so an alarm stays in the picture.
 * - Each group has a circle around its marks, with its name and the color of its worst level.
 * - The layer sets each position through the CSS object model, so a strict content security policy permits it.
 * - A screen reader ignores the layer. Give the signals in the page, for example with `createWaves`.
 */
export function createStageWaves(container: HTMLElement, options: StageWavesOptions): StageWavesContent {
  const { make, shape } = chartElements(container.ownerDocument);
  const { visible, format = waveValueText, most = WAVES_STAGE.most, pad = WAVES_STAGE.pad, sides = SIDES } = options;
  const box = { width: options.width ?? WAVES_STAGE.width, height: options.height ?? WAVES_STAGE.height };
  const logFaults = omissionLog("stage-waves", options.logger, CHART_FAULT_MESSAGE);
  const records = new Set(options.marks.map((mark) => mark.record));
  let width = 0;
  let height = 0;

  const element = make("div", "visuals-chart visuals-stage-waves");
  element.setAttribute("aria-hidden", "true");
  const parts = options.marks.map((mark, index): Part => {
    const stack = make("div", `visuals-stage-stack ${OFF}`);
    return { mark, index, element: stack, signals: mark.signals, width: 0, height: 0, highlight: 0, point: undefined };
  });
  const bubbles = (options.groups ?? []).map(({ name, records: members }): Bubble => {
    const circle = make("div", `visuals-stage-group ${OFF}`);
    const title = make("span", "visuals-stage-title");
    title.textContent = name;
    circle.append(title);
    return { parts: parts.filter((part) => members.includes(part.mark.record)), element: circle };
  });
  // The circles are behind the waves.
  element.append(...bubbles.map((bubble) => bubble.element), ...parts.map((part) => part.element));
  const partOf = new Map<Element, Part>(parts.map((part) => [part.element, part]));
  let levels = new Map<Part, ReturnType<typeof worstLevel>>();

  /** This function draws the waves of each mark, with one span of time. A mark that has signals with a fault has no wave, and the log has the fault. */
  function draw(): void {
    const faults = parts.flatMap((part) => checkWaves({ signals: part.signals }).map((fault) => ({ part: `${part.mark.record}.${fault.part}`, message: `${part.mark.record}: ${fault.message}` })));
    void logFaults("", faults);
    const good = new Map(parts.map((part) => [part, checkWaves({ signals: part.signals }).length === 0 ? part.signals : []]));
    const span: WaveSpan = wavesSpan({ signals: [...good.values()].flat() });
    levels = new Map(parts.map((part) => [part, worstLevel(good.get(part)!.map(signalLevel))]));
    for (const part of parts) {
      const signals = good.get(part)!;
      const rows = wavesOrder(signals).slice(0, most).map((at) => {
        const signal = signals[at]!;
        const last = signal.points.at(-1);
        const row = make("div", "visuals-stage-row");
        const picture = wavePicture(signal, box, span);
        const svg = shape("svg", "visuals-wave", { "data-level": picture.level, width: box.width, height: box.height, viewBox: `0 0 ${String(box.width)} ${String(box.height)}` });
        svg.append(...waveShapes(shape, picture, box));
        const value = make("span", "visuals-stage-value");
        value.textContent = last === undefined ? "–" : format(last.value, signal);
        row.append(svg, value);
        return row;
      });
      part.element.replaceChildren(...rows);
      set(part.element, "data-level", levels.get(part)!);
    }
    for (const bubble of bubbles) set(bubble.element, "data-level", worstLevel(bubble.parts.map((part) => levels.get(part)!)));
  }

  /** This function puts an element at a place of the picture, or removes it from the picture. */
  const put = (target: HTMLElement, place: Pick<Rect, "x" | "y"> | undefined): void => {
    if (place !== undefined) target.style.transform = `translate(${String(Math.round(place.x))}px, ${String(Math.round(place.y))}px)`;
    target.classList.toggle(OFF, place === undefined);
  };

  /** This function gives each stack and each circle its place from the points of the last picture. */
  function layout(): void {
    const rank = (part: Part): number => WAVE_LEVELS.indexOf(levels.get(part)!);
    const live = parts.filter((part) => part.point !== undefined);
    // The worst level is first, then a highlighted record, then the sequence of the marks.
    live.sort((a, b) => rank(b) - rank(a) || b.highlight - a.highlight || a.index - b.index);
    const places = placeLabels(
      live.map((part) => ({ x: part.point!.x, y: part.point!.y, width: part.width, height: part.height, clear: part.mark.clear, sides })),
      { width, height },
    );
    const placed = new Map(live.map((part, at) => [part, places[at]?.box]));
    for (const part of parts) put(part.element, placed.get(part));
    for (const bubble of bubbles) {
      const circle = circleAround(bubble.parts.flatMap((part) => part.point ?? []), pad);
      put(bubble.element, circle && { x: circle.center.x - circle.radius, y: circle.center.y - circle.radius });
      if (circle === undefined) continue;
      const size = `${String(Math.round(2 * circle.radius))}px`;
      bubble.element.style.width = size;
      bubble.element.style.height = size;
    }
  }

  // The browser gives the size of each stack after its first layout, and again after a new value with a longer text.
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const part = partOf.get(entry.target);
      const size = entry.borderBoxSize[0];
      if (part === undefined || size === undefined) continue;
      part.width = size.inlineSize;
      part.height = size.blockSize;
    }
    layout();
  });
  for (const part of parts) observer.observe(part.element);
  draw();
  container.append(element);

  return {
    element,
    objects: [],
    extent: extentOf(options.marks.map((mark) => mark.at)),
    has: (record) => records.has(record),
    pick: () => undefined,
    paint(_theme, highlight): void {
      let changed = false;
      for (const part of parts) {
        const next = highlight(part.mark.record);
        if (next === part.highlight) continue;
        part.highlight = next;
        set(part.element, "data-highlight", String(next));
        changed = true;
      }
      if (changed) layout();
    },
    step({ camera, height: next }: StageFrame): boolean {
      // The stage moves the camera before the step, and three.js sets the matrices of the camera only when it makes the picture.
      camera.updateMatrixWorld();
      const view = camera.matrixWorldInverse.elements;
      const projection = camera.projectionMatrix.elements;
      let moved = next !== height || next * camera.aspect !== width;
      height = next;
      width = next * camera.aspect;
      for (const part of parts) {
        const { at } = part.mark;
        const point = visible === undefined || visible(at, camera.position) ? screenPoint(at, view, projection, width, height) : undefined;
        moved ||= point?.x !== part.point?.x || point?.y !== part.point?.y;
        part.point = point;
      }
      if (moved) layout();
      return false;
    },
    setSignals(signals): void {
      for (const part of parts) part.signals = signals.get(part.mark.record) ?? part.signals;
      draw();
      layout();
    },
    dispose(): void {
      observer.disconnect();
      element.remove();
    },
  };
}

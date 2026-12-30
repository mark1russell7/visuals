/** The wave of one signal as data. The view makes the elements of a page from it, and `treeMarkup` of the entry `/dom` makes HTML text from it. */
import type { DomTree } from "@mark1russell7/splay/dom";
import type { ChartElements } from "./dom.ts";
import { pixel } from "./frame.ts";
import { WAVES_WORDS, wavePicture, waveText, wavesTexts, type WaveBox, type WaveFormat, type WavePicture, type WaveSignal, type WaveSpan, type WavesWords } from "./waves-model.ts";

/** The radius of the dot of the last value of a wave, in CSS pixels. */
export const WAVE_DOT = 2.5;

/** The options of `waveTree`. */
export interface WaveTreeOptions extends WaveBox {
  /** The span of the time. Give the same span to each wave of a page, so the same place is the same time. */
  readonly span?: WaveSpan | undefined;
  readonly format?: WaveFormat | undefined;
  readonly words?: WavesWords | undefined;
  /** With `false`, a screen reader skips the wave. Use it when the page tells the values in a text. */
  readonly named?: boolean | undefined;
}

/** This function gives the parts of a picture of a wave. From the back to the front, they are the bands, the filled wave, its edge and the last dot. */
export function waveParts(picture: WavePicture, { width, pad = 3 }: Pick<WaveBox, "width" | "pad">): readonly DomTree[] {
  const part = (tag: string, name: string, attrs: Readonly<Record<string, string>>): DomTree => ({ tag, attrs: { class: name, ...attrs }, kids: [] });
  const last = picture.dots.at(-1);
  return [
    ...(["near", "over"] as const).flatMap((limit) => {
      const band = picture.bands[limit];
      return band === undefined ? [] : [part("rect", "visuals-wave-band", { "data-limit": limit, x: pixel(pad), y: pixel(band.y), width: pixel(Math.max(width - 2 * pad, 0)), height: pixel(band.height) })];
    }),
    part("path", "visuals-wave-area", { d: picture.area }),
    part("path", "visuals-wave-edge", { d: picture.edge }),
    ...(last === undefined ? [] : [part("circle", "visuals-wave-dot", { cx: pixel(last.x), cy: pixel(last.y), r: String(WAVE_DOT) })]),
  ];
}

/** This function makes the elements of a picture of a wave with the function `shape` of `chartElements`. */
export function waveShapes(shape: ChartElements["shape"], picture: WavePicture, box: Pick<WaveBox, "width" | "pad">): readonly SVGElement[] {
  return waveParts(picture, box).map(({ tag, attrs }) => shape(tag as "path", attrs["class"] ?? "", attrs));
}

/**
 * This function gives the wave of one signal as a tree of elements. It is a small picture for a card, for a row of a table or for a label.
 * `treeNode` of `@mark1russell7/visuals/dom` makes its elements, and `treeMarkup` makes its HTML text for a server.
 * The style sheet `@mark1russell7/visuals/charts.css` draws it. The picture has the class `visuals-chart`, so it has the colors of the charts.
 */
export function waveTree(signal: WaveSignal, options: WaveTreeOptions): DomTree {
  const { width, height, span, format, words = WAVES_WORDS, named = true } = options;
  const picture = wavePicture(signal, options, span);
  const size = { width: pixel(width), height: pixel(height), viewBox: `0 0 ${pixel(width)} ${pixel(height)}` };
  const name: Readonly<Record<string, string>> = named ? { role: "img", "aria-label": waveText(wavesTexts({ signals: [signal] }, format, words)[0]!, words) } : { "aria-hidden": "true", focusable: "false" };
  return { tag: "svg", attrs: { class: "visuals-chart visuals-wave", "data-level": picture.level, ...size, ...name }, kids: waveParts(picture, options) };
}

/**
 * The parts of the picture of a dot plot as data. The view makes the elements of a page from them.
 * `dotsStill` gives them as HTML text, so a server or a build gives a page the chart before a script starts.
 */
import type { DomTree } from "@mark1russell7/splay/dom";
import { treeMarkup } from "../dom/markup.ts";
import { KEY_BOX } from "./dom.ts";
import {
  DOTS_INSET,
  DOTS_SIZES,
  DOTS_WORDS,
  checkDots,
  dotHref,
  dotsFormat,
  dotsItemText,
  dotsItems,
  dotsPicture,
  dotsRows,
  dotsText,
  type Dots,
  type DotsAxisOptions,
  type DotsFormat,
  type DotsItem,
  type DotsPicture,
  type DotsWords,
} from "./dots-model.ts";
import { pixel as fmt } from "./frame.ts";
import { linkAttributes } from "./links.ts";

/** This function gives an element as data. A number becomes a text. */
const part = (tag: string, name: string, attributes: Readonly<Record<string, string | number>> = {}, ...kids: (DomTree | string)[]): DomTree => ({
  tag,
  attrs: { ...(name !== "" && { class: name }), ...Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, String(value)])) },
  kids,
});

/** This function gives the mark of one dot at a place: a full dot or a ring. A run out of its band has a larger disc with a cross. */
export function dotMark(dot: Pick<DotsItem, "open" | "out">, x: number, y: number): DomTree {
  const open = dot.open === true ? { "data-open": "" } : {};
  const at = { cx: fmt(x), cy: fmt(y) };
  if (dot.out !== true) return part("circle", "visuals-dots-dot", { ...at, r: DOTS_SIZES.dot, ...open });
  const cross = `M${fmt(x - 2.5)} ${fmt(y - 2.5)}l5 5M${fmt(x + 2.5)} ${fmt(y - 2.5)}l-5 5`;
  return part("g", "visuals-dots-dot", { "data-out": "", ...open }, part("circle", "", { ...at, r: DOTS_SIZES.out }), part("path", "", { d: cross }));
}

/** One entry of the legend of a dot plot: the sign of a part and its name. */
export interface DotsEntry {
  readonly sign: DomTree;
  readonly name: string;
}

/** This function gives the legend of a dot plot: only the parts that the data has. */
export function dotsLegend(data: Dots, words: DotsWords = DOTS_WORDS): readonly DotsEntry[] {
  const { dots } = data;
  const rows = dotsRows(data);
  const parts: readonly (readonly [boolean, DomTree, string])[] = [
    [dots.some((dot) => dot.open !== true && dot.out !== true), dotMark({}, 8, 5), words.dot],
    [dots.some((dot) => dot.open === true && dot.out !== true), dotMark({ open: true }, 8, 5), words.open],
    [dots.some((dot) => dot.out === true), dotMark({ out: true }, 8, 5), words.out],
    [rows.some((row) => row.median !== undefined), part("path", "visuals-dots-median", { d: "M8 0V10" }), words.median],
    [rows.some((row) => row.band !== undefined), part("rect", "visuals-dots-band", { x: 1, y: 0, width: 14, height: 10 }), words.band],
    [rows.some((row) => row.mark !== undefined), part("path", "visuals-dots-mark", { d: "M8 0V10" }), words.mark],
  ];
  return parts.filter(([has]) => has).map(([, sign, name]) => ({ sign, name }));
}

/** The parts of the picture of a dot plot, from the back to the front. */
export interface DotsParts {
  /** The bands, the grid, and the lines of the medians and the marks. */
  readonly behind: readonly DomTree[];
  /** The name and the note of each row. */
  readonly heads: readonly { readonly name: DomTree; readonly note: DomTree }[];
  /** The mark of each dot, in the order of the data. */
  readonly marks: readonly DomTree[];
  readonly axis: DomTree;
  /** The text of each tick. */
  readonly labels: readonly DomTree[];
}

/** This function gives the parts of the picture of a dot plot. */
export function dotsParts(data: Dots, picture: DotsPicture): DotsParts {
  const { rows, ticks, plot: box } = picture;
  const bottom = box.y + box.h;
  const upright = (name: string, x: number, { y, h }: { readonly y: number; readonly h: number }): DomTree => part("path", name, { d: `M${fmt(x)} ${fmt(y)}V${fmt(y + h)}` });
  return {
    behind: [
      ...rows.flatMap(({ band, box: row }) => (band === undefined ? [] : [part("rect", "visuals-dots-band", { x: fmt(band.from), y: fmt(row.y), width: fmt(Math.max(1, band.to - band.from)), height: fmt(row.h) })])),
      ...ticks.map((tick) => part("path", "visuals-chart-grid", { d: `M${fmt(Math.round(tick.at) + 0.5)} ${fmt(box.y)}V${fmt(bottom)}` })),
      ...rows.flatMap(({ median, mark, box: row }) => [...(median === undefined ? [] : [upright("visuals-dots-median", median, row)]), ...(mark === undefined ? [] : [upright("visuals-dots-mark", mark, row)])]),
    ],
    heads: dotsRows(data).map((row, at) => {
      const { box: place } = rows[at]!;
      const y = fmt(place.y - 6);
      return {
        name: part("text", "visuals-dots-name", { x: fmt(place.x), y }, row.name ?? ""),
        note: part("text", "visuals-chart-tick visuals-dots-note", { x: fmt(place.x + place.w), y, "text-anchor": "end" }, row.note ?? ""),
      };
    }),
    marks: data.dots.map((dot, index) => {
      const { x, y } = picture.dots[index]!;
      return dotMark(dot, x, y);
    }),
    axis: part("path", "visuals-chart-zero", { d: `M${fmt(box.x)} ${fmt(bottom + 0.5)}H${fmt(box.x + box.w)}` }),
    labels: ticks.map((tick) => part("text", "visuals-chart-tick", { x: fmt(tick.at), y: fmt(bottom + DOTS_INSET.bottom - 8), "text-anchor": tick.align }, tick.text)),
  };
}

/** The options of `dotsStill`. */
export interface DotsStillOptions extends DotsAxisOptions {
  /** The name of the chart for a person who does not see it. */
  readonly label: string;
  /** The width of the picture, in CSS pixels. A narrower page shows a smaller picture. The default is 640. */
  readonly width?: number | undefined;
  /** The text of a value, for example with its unit. */
  readonly format?: DotsFormat | undefined;
  /** The words of the chart. A word that is not here has its default. */
  readonly words?: Partial<DotsWords> | undefined;
}

/**
 * This function gives a dot plot as HTML text, with no browser. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 * A server or a build puts the text in a page, so a person sees the chart before a script starts. The chart also shows with no script.
 *
 * Each dot has its text, and a dot with `href` is a link. A pointer shows the text, and the key Tab goes through the links.
 * `createDots` in the same container removes the still and puts the live chart in its place.
 * Data with a fault and data with no dot give the message of the chart and no picture.
 */
export function dotsStill(data: Dots, options: DotsStillOptions): string {
  const { label, width = 640, format = dotsFormat(data, options) } = options;
  const words: DotsWords = { ...DOTS_WORDS, ...options.words };
  const fault = checkDots(data)[0];
  const state = fault !== undefined ? "fault" : data.dots.length === 0 ? "empty" : "ready";
  const whole = (...kids: DomTree[]): string => treeMarkup(part("div", "visuals-chart visuals-dots", { role: "group", "aria-label": label, "data-state": state, "data-still": "" }, ...kids));
  if (state !== "ready") return whole(part("div", "visuals-dots-plot", {}, part("p", "visuals-dots-message", {}, fault === undefined ? words.empty : words.fault(fault.message))));

  const picture = dotsPicture(data, width, { ...options, format });
  const { behind, heads, marks, axis, labels } = dotsParts(data, picture);
  const items = dotsItems(data, format, words);
  const dots = marks.map((mark, index): DomTree => {
    // The first child `title` of an element is its name for a screen reader and its text below a pointer.
    const title = part("title", "", {}, dotsItemText(items[index]!));
    const href = dotHref(data.dots[index]!);
    return href === undefined ? { ...mark, attrs: { ...mark.attrs, role: "img" }, kids: [title, ...mark.kids] } : part("a", "visuals-dots-link", linkAttributes(href), title, mark);
  });
  const legend = dotsLegend(data, words).map(({ sign, name }) => part("li", "visuals-chart-entry", {}, part("svg", "visuals-chart-key", { viewBox: KEY_BOX, "aria-hidden": "true", focusable: "false" }, sign), name));
  const size = { width: fmt(width), height: fmt(picture.height), viewBox: `0 0 ${fmt(width)} ${fmt(picture.height)}` };
  return whole(
    part("ul", "visuals-chart-legend", {}, ...legend),
    part("div", "visuals-dots-plot", {}, part("svg", "visuals-dots-picture", { role: "group", "aria-label": label, ...size }, ...behind, ...heads.flatMap(({ name, note }) => [name, note]), ...dots, axis, ...labels)),
    part("p", "visuals-dots-summary", {}, dotsText(data, format, words)),
  );
}

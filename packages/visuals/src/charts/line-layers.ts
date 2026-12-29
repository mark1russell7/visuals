// The entry `./charts/line-layers`: more marks for a line chart, and the choice of the lines of its readout. A page that needs none of them does not load this file.
import { nearestAt, pixel, placeIn } from "./frame.ts";
import type { LineReadout, LineSet } from "./line-model.ts";
import type { LineLayer, LineLayerNote, LineShown } from "./line-view.ts";
import type { ChartOmission } from "./parts.ts";
import { TIME_LIMIT, timeTexts } from "./time-axis.ts";

export { type LineLayer, type LineLayerInput, type LineLayerNote, type LineShown } from "./line-view.ts";
export { type LineReadout, type LineSet } from "./line-model.ts";
export { type ChartOmission } from "./parts.ts";

/** One named time of a line chart, for example a release or a fault. */
export interface LineTimeMark {
  /** The time, in milliseconds after 1970-01-01, 00:00 UTC. */
  readonly time: number;
  readonly name: string;
}

/** The options of the layer of the time marks. */
export interface TimeMarksOptions {
  /** The name of the marks in the readout, for example "Release". The default is "Event". */
  readonly label?: string | undefined;
  /** This function gives the text of the time of a mark. The default is the text of a time of the chart, in UTC. */
  readonly format?: ((time: number) => string) | undefined;
}

/** The approximate width of one character of a name, in CSS pixels. A layer has no measure of a text, because its marks are not in the page yet. */
const CHARACTER = 6.6;

/** The space between a name and its line, in CSS pixels. */
const GAP = 4;

/** The height of one row of a name, in CSS pixels. */
const ROW = 13;

/** This function tells if a mark has a name and a time of a date. */
const usable = (mark: LineTimeMark): boolean => mark.name.trim() !== "" && Math.abs(mark.time) <= TIME_LIMIT;

/** This function gives the reason for each mark that the chart does not draw. */
const markOmissions = (marks: readonly LineTimeMark[]): readonly ChartOmission[] =>
  marks.flatMap((mark, at): ChartOmission[] => {
    const part = `marks[${String(at)}]`;
    if (mark.name.trim() === "") return [{ part, message: `${part} has an empty name` }];
    return usable(mark) ? [] : [{ part, message: `${part}.time is not a time of a date: ${String(mark.time)}` }];
  });

/**
 * This function gives the layer of the time marks: a thin vertical line at each time, with its name at the top.
 * A name that touches a name before it is not in the picture. The readout and a screen reader have each mark, with its time, at the nearest time of the data.
 * A mark outside the axis of the time has no line. The option `times` of the chart makes the axis longer.
 */
export function timeMarks(marks: readonly LineTimeMark[], options: TimeMarksOptions = {}): LineLayer {
  const drawn = marks.filter(usable).sort((a, b) => a.time - b.time);
  const write = options.format ?? timeTexts(drawn.map((mark) => mark.time));
  return {
    above({ model, shape }) {
      const { plot, x, y } = model;
      const foot = model.difference?.plot ?? plot;
      let taken = -Infinity;
      return drawn.flatMap(({ time, name }): SVGElement[] => {
        if (time < x.min || time > x.max) return [];
        const at = placeIn(plot, x, y, { x: time, y: y.min }).x;
        const line = shape("path", "visuals-line-mark", { d: `M${pixel(at)} ${pixel(plot.y)}V${pixel(foot.y + foot.h)}` });
        const width = name.length * CHARACTER;
        // A name goes to the right of its line. Near the right side of the plot, it goes to the left.
        const left = at + GAP + width > plot.x + plot.w;
        const start = left ? at - GAP - width : at + GAP;
        if (start < taken) return [line];
        taken = start + width + GAP;
        const label = shape("text", "visuals-line-name", { x: pixel(left ? at - GAP : at + GAP), y: pixel(plot.y + ROW - 3), "text-anchor": left ? "end" : "start" });
        label.textContent = name;
        return [line, label];
      });
    },
    notes: (set, index) => drawn.flatMap(({ time, name }): LineLayerNote[] => (set.times[nearestAt(set.times, time) ?? -1] === set.times[index] ? [{ name: options.label ?? "Event", value: `${name} (${write(time)})` }] : [])),
    omissions: () => markOmissions(marks),
  };
}

/**
 * This function gives the layer of the areas. The space between a line and the value 0 has the color of the line, as a thin layer.
 * `names` are the names of the series with an area. The default is each series that is not muted. A series with one point has no area.
 * Set the option `zero` of the chart too. The height of an area is then the value, and not a part of it.
 */
export function areaUnder(names?: readonly string[]): LineLayer {
  return {
    below: ({ model, set, series, shape }) =>
      model.lines.flatMap(({ path, places }, at) => {
        const first = places[0], last = places[places.length - 1];
        if (first === undefined || last === undefined || first === last) return [];
        if (names === undefined ? series(at) === "muted" : !names.includes(set.series[at]?.name ?? "")) return [];
        // An axis without the value 0 gives the side of the plot that is nearest to 0.
        const base = pixel(model.zero ?? (model.y.min >= 0 ? model.plot.y + model.plot.h : model.plot.y));
        return [shape("path", "visuals-line-area", { d: `${path}L${pixel(last.x)} ${base}L${pixel(first.x)} ${base}Z`, "data-series": series(at) })];
      }),
    omissions: (set) => unknownNames("areas", names, set),
  };
}

/** This function gives the reason for each name that the data does not have. */
const unknownNames = (list: string, names: readonly string[] | undefined, set: LineSet): readonly ChartOmission[] =>
  (names ?? []).flatMap((name, at): ChartOmission[] => {
    const part = `${list}[${String(at)}]`;
    return set.series.some((series) => series.name === name) ? [] : [{ part, message: `${part} names a series that the data does not have: ${name}` }];
  });

/**
 * This function gives the layer of the names of the series: the name of each line above its last point. Use it for muted series, because gray lines have no color to tell them.
 * `names` are the names of the series with a name in the picture. The default is each series.
 * Names that are at one height move down, so each name is clear.
 */
export function seriesNames(names?: readonly string[]): LineLayer {
  return {
    above({ model, set, names: texts, shape }) {
      const ends = model.lines.flatMap(({ places }, at) => {
        const last = places[places.length - 1];
        const wanted = names === undefined || names.includes(set.series[at]?.name ?? "");
        return last === undefined || !wanted ? [] : [{ at, x: last.x, y: Math.max(model.plot.y + ROW - 3, last.y - GAP) }];
      });
      ends.sort((a, b) => a.y - b.y);
      const lowest = model.plot.y + model.plot.h - GAP;
      const ys: number[] = [];
      for (const end of ends) ys.push(Math.max(end.y, (ys[ys.length - 1] ?? -Infinity) + ROW));
      // The last names move up again when they are below the plot.
      for (let at = ys.length - 1, limit = lowest; at >= 0 && ys[at]! > limit; at -= 1, limit -= ROW) ys[at] = limit;
      return ends.map((end, at) => {
        const label = shape("text", "visuals-line-name", { x: pixel(end.x), y: pixel(ys[at]!), "text-anchor": "end" });
        label.textContent = texts.series[end.at] ?? "";
        return label;
      });
    },
    omissions: (set) => unknownNames("names", names, set),
  };
}

/** This function gives the indexes of the lines with a value at the time of a readout. */
const withValue = (readout: LineReadout): number[] => readout.values.flatMap((knot, at) => (knot === undefined ? [] : [at]));

const valueAt = (readout: LineReadout, at: number): number => readout.values[at]?.value ?? 0;

/** The readout shows only the line that is nearest to the pointer. For a time from a key or from the page, it shows each line. */
export const nearestLine: LineShown = (readout, pointed) => {
  const all = withValue(readout);
  if (pointed === undefined) return all;
  return all.sort((a, b) => Math.abs(valueAt(readout, a) - pointed) - Math.abs(valueAt(readout, b) - pointed)).slice(0, 1);
};

/** The readout shows each line, from the highest value to the lowest value. */
export const highestFirst: LineShown = (readout) => withValue(readout).sort((a, b) => valueAt(readout, b) - valueAt(readout, a));

/** The readout shows each line, from the lowest value to the highest value. */
export const lowestFirst: LineShown = (readout) => withValue(readout).sort((a, b) => valueAt(readout, a) - valueAt(readout, b));

/** The readout shows no line. The text for a screen reader still has each line. */
export const noLine: LineShown = () => [];

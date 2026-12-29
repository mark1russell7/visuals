/**
 * The parts that more than one chart shares: reference lines, the limits of an axis, and the parts that a chart does not draw.
 *
 * A chart follows one rule for these parts: each value of the data is in the plot.
 * A limit thus makes an axis longer, and it does not cut a value. A limit that cuts a value is a part that the chart does not draw.
 */

/** The tone of a reference line that is a level: the state of a value at the line. The colors are the status palette of the charts. No series has these colors. */
export type ReferenceTone = "good" | "warning" | "serious" | "critical";

/** A reference line of a chart: a fixed value with a name, for example a target or a limit. It is not a series, so it has no color of a series. */
export interface ChartReference {
  /** The name of the line, for example "Target". The legend, the table and the text for a screen reader show it. */
  readonly name: string;
  readonly value: number;
  /** With `true`, the line has the color of an alert, for example for a limit. The default is `false`. */
  readonly alert?: boolean | undefined;
  /** The tone of the line, for example `warning` for the first level and `critical` for the second level. The tone replaces the color of `alert`. */
  readonly tone?: ReferenceTone | undefined;
}

/** This function gives the attributes of the mark of a reference line: its path `d`, and its look for the style sheet. */
export const referenceMark = (d: string, line?: Pick<ChartReference, "alert" | "tone">): Readonly<Record<string, string>> => ({ d, ...(line?.alert && { "data-alert": "" }), ...(line?.tone && { "data-tone": line.tone }) });

/** The titles of the two axes of a chart. A title has the quantity and its unit, for example "Latency (ms)". */
export interface AxisTitles {
  /** The title of the axis of the times of a line chart, or of the names of a bar chart. */
  readonly x?: string | undefined;
  /** The title of the axis of the values. */
  readonly y?: string | undefined;
}

/** This function gives the title of an axis, or `undefined` for an axis with no title or with an empty title. */
export const titleOf = (titles: AxisTitles | undefined, axis: keyof AxisTitles): string | undefined => titles?.[axis]?.trim() || undefined;

/** The limits of an axis. A limit makes the axis longer. It does not cut a value of the data from the plot. */
export interface AxisLimits {
  /** The start of the axis. A start above the lowest value is not used. */
  readonly min?: number | undefined;
  /** The end of the axis. An end below the highest value is not used. */
  readonly max?: number | undefined;
}

/** A part of the options of a chart that the chart does not draw, and the reason. */
export interface ChartOmission {
  /** The part of the options, for example `references[1]` or `values.max`. */
  readonly part: string;
  /** The reason in plain words, with the values. */
  readonly message: string;
}

/** This function gives the reference lines that a chart draws: each line with a name and a finite value. */
export function drawnReferences(references: readonly ChartReference[] | undefined): readonly ChartReference[] {
  return (references ?? []).filter((line) => line.name.trim() !== "" && Number.isFinite(line.value));
}

/**
 * This function gives an omission for each reference line that a chart does not draw.
 * Such a line has an empty name, or its value is not a finite number.
 */
export function referenceOmissions(references: readonly ChartReference[] | undefined): readonly ChartOmission[] {
  return (references ?? []).flatMap((line, at): ChartOmission[] => {
    const part = `references[${String(at)}]`;
    if (line.name.trim() === "") return [{ part, message: `${part} has an empty name` }];
    if (!Number.isFinite(line.value)) return [{ part, message: `${part}.value is not a finite number: ${String(line.value)}` }];
    return [];
  });
}

/** The limits of an axis that a chart uses, and the limits that it does not use. */
export interface UsedLimits {
  /** The start of the axis, or `undefined` for the usual start. */
  readonly min: number | undefined;
  /** The end of the axis, or `undefined` for the usual end. */
  readonly max: number | undefined;
  readonly omissions: readonly ChartOmission[];
}

/**
 * This function gives the limits of an axis that a chart uses for the values from `low` to `high`.
 * A limit that is not a finite number, or that cuts a value, is not used. `part` is the name of the limits in the options, for example `values`.
 * With no value, the low end is `Infinity` and the high end is `-Infinity`. Then the chart uses each finite limit, if the start is before the end.
 *
 * `floor` is the floor of the axis, for example 0 for a count. With no `min`, an axis of values at the floor starts at the floor.
 * Then a `max` at the floor gives an axis with no length, so the chart does not use it.
 */
export function usedLimits(limits: AxisLimits | undefined, low: number, high: number, part: string, floor?: number): UsedLimits {
  const omissions: ChartOmission[] = [];
  const check = (end: "min" | "max"): number | undefined => {
    const value = limits?.[end];
    if (value === undefined) return undefined;
    const name = `${part}.${end}`;
    if (!Number.isFinite(value)) omissions.push({ part: name, message: `${name} is not a finite number: ${String(value)}` });
    else if (end === "min" && value > low) omissions.push({ part: name, message: `${name} is above the lowest value: ${String(value)} is above ${String(low)}` });
    else if (end === "max" && value < high) omissions.push({ part: name, message: `${name} is below the highest value: ${String(value)} is below ${String(high)}` });
    else return value;
    return undefined;
  };
  const min = check("min");
  let max = check("max");
  if (min !== undefined && max !== undefined && !(min < max)) {
    omissions.push({ part: `${part}.max`, message: `${part}.max is not above ${part}.min: ${String(max)} is not above ${String(min)}` });
    max = undefined;
  } else if (min === undefined && max !== undefined && floor !== undefined && low >= floor && !(max > floor)) {
    // Each value is at the floor, so the axis starts at the floor.
    omissions.push({ part: `${part}.max`, message: `${part}.max is not above the start of the axis: ${String(max)} is not above ${String(floor)}` });
    max = undefined;
  }
  return { min, max, omissions };
}

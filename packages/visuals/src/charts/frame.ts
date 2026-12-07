import type { Rect } from "@mark1russell7/layout-contract";
import { axisPart, type ChartAxis } from "./axis.ts";

/** The size of the picture of a chart, in CSS pixels. */
export interface ChartSize {
  readonly width: number;
  readonly height: number;
}

/** The space between the border of the picture of a chart and its plot, in CSS pixels. The texts of the axes are in this space. */
export interface ChartInset {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/** A tick of an axis in the picture of a chart. */
export interface ChartTick {
  readonly value: number;
  /** The place of the tick in the picture, in CSS pixels: an `x` for a horizontal axis, and a `y` for a vertical axis. */
  readonly at: number;
  readonly text: string;
  /** The side of the text that is at the tick. A text near an end of a horizontal axis stays in the picture. */
  readonly align: "start" | "middle" | "end";
}

/** The distance, in CSS pixels, below which a tick is near an end of a horizontal axis. The text of such a tick is to one side of the tick. */
const TICK_EDGE = 20;

/** This function gives the box of the plot of a chart: the part of the picture that has the data. A picture that is too small has a plot with no area. */
export function plotOf(size: ChartSize, inset: ChartInset): Rect {
  return { x: inset.left, y: inset.top, w: Math.max(0, size.width - inset.left - inset.right), h: Math.max(0, size.height - inset.top - inset.bottom) };
}

/** This function gives the text of one number for a path or an attribute of a picture, with one decimal. */
export const pixel = (value: number): string => String(Math.round(value * 10) / 10);

/** This function gives the count of the steps of an axis with a length in CSS pixels. The count is one step for each `space`, from 2 to `most`. */
export function stepCount(length: number, space: number, most: number): number {
  return Math.max(2, Math.min(most, Math.floor(length / space)));
}

/** This function gives the ticks of a horizontal axis of a plot. The function `text` gives the text of a value. */
export function ticksAcross(axis: ChartAxis, plot: Rect, text: (value: number) => string): readonly ChartTick[] {
  return axis.ticks.map((value) => {
    const at = plot.x + axisPart(axis, value) * plot.w;
    return { value, at, text: text(value), align: at - plot.x < TICK_EDGE ? "start" : plot.x + plot.w - at < TICK_EDGE ? "end" : "middle" };
  });
}

/** This function gives the ticks of a vertical axis of a plot. The function `text` gives the text of a value. */
export function ticksUp(axis: ChartAxis, plot: Rect, text: (value: number) => string): readonly ChartTick[] {
  return axis.ticks.map((value) => ({ value, at: plot.y + (1 - axisPart(axis, value)) * plot.h, text: text(value), align: "end" }));
}

import type { Rect } from "@mark1russell7/layout-contract";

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

/** This function gives the box of the plot of a chart: the part of the picture that has the data. A picture that is too small has a plot with no area. */
export function plotOf(size: ChartSize, inset: ChartInset): Rect {
  return { x: inset.left, y: inset.top, w: Math.max(0, size.width - inset.left - inset.right), h: Math.max(0, size.height - inset.top - inset.bottom) };
}

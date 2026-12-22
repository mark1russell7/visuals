import { addPoints3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import type { LinkMark } from "./mark.ts";

/** These are the line styles of an arc. The style tells the type of a link with no color. */
export const ARC_STYLES: readonly ["solid", "dashed", "dotted"] = ["solid", "dashed", "dotted"];

/** A line style of an arc. */
export type ArcStyle = (typeof ARC_STYLES)[number];

/** The shape of a line style. */
export interface ArcShape {
  /** The count of the beams in each step of the arc. */
  readonly beams: number;
  /** The part of the length that the beams fill, from 0 to 1. */
  readonly fill: number;
  /** The height of the arc, as a multiple of the height of a solid arc. So two styles between the same ends do not hide each other. */
  readonly lift: number;
}

/** The shape of each line style. */
export const ARC_SHAPES: Readonly<Record<ArcStyle, ArcShape>> = {
  solid: { beams: 1, fill: 1, lift: 1 },
  dashed: { beams: 1, fill: 0.55, lift: 1.25 },
  dotted: { beams: 2, fill: 0.3, lift: 1.5 },
};

/** The options of the points of an arc. */
export interface ArcOptions {
  /** The count of the steps of an arc. The default is 10. */
  readonly steps?: number | undefined;
  /** The rise of an arc over its flat distance, as a part of that distance. The default is 0.28. */
  readonly rise?: number | undefined;
  /** The largest rise, in the unit of the space. The default has no limit. */
  readonly mostRise?: number | undefined;
}

/** One straight piece of an arc. */
export interface ArcBeam {
  readonly from: Point3;
  readonly to: Point3;
  /** The place of the middle of the piece on its arc, from 0 at the start to 1 at the end. */
  readonly part: number;
}

/**
 * This function gives the points of an arc between two points. The arc is a parabola above the straight line, and the y axis is up.
 * The first point and the last point are exactly the two ends.
 */
export function arcPoints(from: Point3, to: Point3, options: ArcOptions = {}, lift: number = 1): readonly Point3[] {
  const steps = Math.max(1, Math.round(options.steps ?? 10));
  const rise = lift * Math.min(options.mostRise ?? Infinity, (options.rise ?? 0.28) * Math.hypot(to.x - from.x, to.z - from.z));
  return Array.from({ length: steps + 1 }, (_, index): Point3 => {
    if (index === 0) return from;
    if (index === steps) return to;
    const part = index / steps;
    const flat = addPoints3(from, scalePoint3(subtractPoints3(to, from), part));
    return { ...flat, y: flat.y + rise * 4 * part * (1 - part) };
  });
}

/** This function gives the pieces of the arc of a link in a line style, from the start to the end. */
export function arcBeams(link: Pick<LinkMark, "from" | "to">, style: ArcStyle = "solid", options: ArcOptions = {}): readonly ArcBeam[] {
  const { beams, fill, lift } = ARC_SHAPES[style];
  const points = arcPoints(link.from.at, link.to.at, options, lift);
  const steps = points.length - 1;
  return points.slice(1).flatMap((to, step) => {
    const from = points[step] ?? to;
    const at = (part: number): Point3 => addPoints3(from, scalePoint3(subtractPoints3(to, from), part));
    return Array.from({ length: beams }, (_, index): ArcBeam => {
      const middle = (index + 0.5) / beams;
      const half = fill / beams / 2;
      return { from: fill === 1 && index === 0 ? from : at(middle - half), to: fill === 1 && index === beams - 1 ? to : at(middle + half), part: (step + middle) / steps };
    });
  });
}

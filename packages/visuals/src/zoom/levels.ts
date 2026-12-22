import { easeInOut } from "../motion.ts";

/** A box with the boxes in it. A `NestBox` of the entry `./capacity` is one. */
export interface ZoomNode<B> {
  /** The name of the record. Each box has its own name. */
  readonly record: string;
  /** The parts of the box. A box with no part does not open. */
  readonly children: readonly B[];
}

/** The sizes on the screen at which a box opens and closes, in CSS pixels. */
export interface ZoomThresholds {
  /** A box that has this size or more opens: the picture shows its parts. */
  readonly open: number;
  /** An open box that has less than this size closes. A value above `open` has the effect of `open`. */
  readonly close: number;
}

/**
 * The default sizes. The size that closes a box is smaller than the size that opens it.
 * Thus a small move of the camera at one of the two sizes does not open and close the box again and again.
 */
export const ZOOM_THRESHOLDS: ZoomThresholds = { open: 200, close: 170 };

/** The short side of a picture for which the sizes of `ZOOM_THRESHOLDS` are correct, in CSS pixels. */
const PICTURE = 480;

/**
 * This function gives the factor of the sizes for a picture with a short side, in CSS pixels.
 * On a small picture, for example on a phone, a box opens at a smaller size. A picture with a short side of 480 pixels or more has the factor 1.
 */
export function zoomFactor(side: number): number {
  return Math.min(1, Math.max(side, 1) / PICTURE);
}

/** The time in which a box opens or closes, in seconds. */
export const ZOOM_TIME = 0.32;

/** A box that the picture shows. */
export interface ZoomPart<B> {
  readonly box: B;
  /** The part of the box that shows, from 0 to 1. A box at the first level has 1. A box in a parent that opens goes from 0 to 1. */
  readonly show: number;
  /** The part of the move from the closed form to the open form, from 0 to 1. */
  readonly open: number;
}

/**
 * This function gives the records of the open boxes. `sizeOf` gives the size of a box on the screen, in CSS pixels.
 *
 * - A box opens at `open`, and an open box stays open to `close`. `was` has the boxes that are open before the call.
 * - A box in a closed box is closed, and the function does not ask for its size. So a very large tree costs only its open part.
 */
export function openBoxes<B extends ZoomNode<B>>(roots: readonly B[], sizeOf: (box: B) => number, was: ReadonlySet<string> = new Set(), thresholds: ZoomThresholds = ZOOM_THRESHOLDS): ReadonlySet<string> {
  const { open } = thresholds;
  const close = Math.min(thresholds.close, open);
  const found = new Set<string>();
  const visit = (box: B): void => {
    if (box.children.length === 0 || !(sizeOf(box) >= (was.has(box.record) ? close : open))) return;
    found.add(box.record);
    box.children.forEach(visit);
  };
  roots.forEach(visit);
  return found;
}

/** This function gives the boxes that the picture shows, each box before the boxes in it. `shareOf` gives the part of the move of a box, from 0 to 1. */
export function zoomParts<B extends ZoomNode<B>>(roots: readonly B[], shareOf: (record: string) => number): readonly ZoomPart<B>[] {
  const parts: ZoomPart<B>[] = [];
  const visit = (box: B, show: number): void => {
    const open = box.children.length === 0 ? 0 : easeInOut(shareOf(box.record));
    parts.push({ box, show, open });
    // A box that is far in the move of its parent and of itself shows only the product of the two parts.
    if (open > 0) for (const child of box.children) visit(child, show * open);
  };
  for (const root of roots) visit(root, 1);
  return parts;
}

/** This function gives the way to a box, from the first level to the box. An unknown record gives an empty list. */
export function zoomPath<B extends ZoomNode<B>>(roots: readonly B[], record: string): readonly B[] {
  for (const root of roots) {
    if (root.record === record) return [root];
    const rest = zoomPath(root.children, record);
    if (rest.length > 0) return [root, ...rest];
  }
  return [];
}

/** The options of the levels of a zoom. */
export interface ZoomLevelsOptions {
  /** The sizes at which a box opens and closes. The default is `ZOOM_THRESHOLDS`. */
  readonly thresholds?: ZoomThresholds | undefined;
  /** The time in which a box opens or closes, in seconds. The default is `ZOOM_TIME`. */
  readonly time?: number | undefined;
  /** The boxes that are open at the start, for example the open boxes of an earlier picture. */
  readonly open?: Iterable<string> | undefined;
}

/** What one step of the levels changed. */
export interface ZoomStep {
  /** This value is true when a box starts to open or to close. */
  readonly turned: boolean;
  /** This value is true when a part of the picture is different from the last step. */
  readonly changed: boolean;
  /** This value is true while a box continues to open or to close. */
  readonly active: boolean;
}

/** The levels of a zoom with their time. A flat picture and a stage have the same levels. */
export interface ZoomLevels<B> {
  /** This function sets the open boxes from their sizes, and moves each box that opens or closes. With `settle`, each move is at its end immediately. */
  step(sizeOf: (box: B) => number, seconds: number, settle?: boolean): ZoomStep;
  /** This function gives the boxes that the picture shows, each box before the boxes in it. */
  parts(): readonly ZoomPart<B>[];
  /** This function gives the records of the boxes that are open, or that start to open. */
  open(): ReadonlySet<string>;
}

/** This function makes the levels of a zoom. They have no camera and no picture: each step gets the size of a box as a function. */
export function createZoomLevels<B extends ZoomNode<B>>(roots: readonly B[], options: ZoomLevelsOptions = {}): ZoomLevels<B> {
  const { thresholds = ZOOM_THRESHOLDS, time = ZOOM_TIME } = options;
  let goals: ReadonlySet<string> = new Set(options.open);
  /** The part of the move of each box that is not closed. */
  const shares = new Map<string, number>([...goals].map((record) => [record, 1]));
  let parts: readonly ZoomPart<B>[] | undefined;
  return {
    step(sizeOf, seconds, settle = false): ZoomStep {
      const next = openBoxes(roots, sizeOf, goals, thresholds);
      const turned = next.size !== goals.size || [...next].some((record) => !goals.has(record));
      goals = next;
      const length = settle || !(time > 0) ? 1 : Math.max(seconds, 0) / time;
      let changed = false;
      let active = false;
      for (const record of new Set([...goals, ...shares.keys()])) {
        const goal = goals.has(record) ? 1 : 0;
        const from = shares.get(record) ?? 0;
        if (from === goal) continue;
        const to = goal === 1 ? Math.min(1, from + length) : Math.max(0, from - length);
        if (to === 0) shares.delete(record);
        else shares.set(record, to);
        changed ||= to !== from;
        active ||= to !== goal;
      }
      if (changed) parts = undefined;
      return { turned, changed, active };
    },
    parts: () => (parts ??= zoomParts(roots, (record) => shares.get(record) ?? 0)),
    open: () => goals,
  };
}

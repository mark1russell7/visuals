import type { Point3, Rect } from "@mark1russell7/layout-contract";
import type { StageView } from "../extent.ts";
import { cameraPosition, fitDistance, viewAxes, type Place, type ViewAngles } from "../view.ts";

/** The space of a picture that controls of the page cover, in CSS pixels from each edge. */
export interface FloorInsets {
  readonly top?: number | undefined;
  readonly right?: number | undefined;
  readonly bottom?: number | undefined;
  readonly left?: number | undefined;
}

/** The input of `floorView`. */
export interface FloorViewOptions {
  /** The corners of the mark. The picture shows them while the text of the panel stays large enough. */
  readonly mark: readonly Point3[];
  /** The rectangle of the panel on the floor. The picture shows all of it. */
  readonly box: Rect;
  /** The height of the floor. */
  readonly level: number;
  /** The length of one CSS pixel of the panel, in the unit of the stage. */
  readonly unit: number;
  /** The height of the picture, in CSS pixels. */
  readonly height: number;
  /** The direction of the camera. */
  readonly angles: ViewAngles;
  /** The smallest scale of the text of the panel. At 1, the text has the size of its style sheet. */
  readonly scale: number;
  /** The space of the picture that the panel and the mark keep free. */
  readonly insets?: FloorInsets | undefined;
}

/** The number of the places between a view of the mark with its panel and a view of only the panel. */
const SLIDES = 20;

/** The factor between two distances of the search, and the largest number of its steps. */
const STEP = 1.03;
const STEPS = 240;

/** This function gives the corners of a rectangle of the floor, as points of the stage. */
export function floorCorners(box: Rect, level: number): readonly [Point3, Point3, Point3, Point3] {
  const right = box.x + box.w;
  const front = box.y + box.h;
  return [
    { x: box.x, y: level, z: box.y },
    { x: right, y: level, z: box.y },
    { x: right, y: level, z: front },
    { x: box.x, y: level, z: front },
  ];
}

/** This function gives a point at a part of the way between two points. */
function between(from: Point3, to: Point3, part: number): Point3 {
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, z: from.z + (to.z - from.z) * part };
}

/**
 * This function makes a view of a panel on the floor and its mark.
 *
 * - The picture shows the mark and the panel together if the text of the panel then has the smallest scale or more.
 * - If not, the camera is at the distance of the smallest scale. The picture shows all of the panel, and as much of the mark as it can.
 * - A panel that is too large for the picture at that distance has a smaller text.
 * - The insets keep the free space of the picture for the two. A new size of the picture gives a new place of the camera.
 */
export function floorView(options: FloorViewOptions): StageView {
  const { angles, box, level } = options;
  const panel = floorCorners(box, level);
  const both = [...panel, ...options.mark];
  const axes = viewAxes(angles);
  const { top = 0, right = 0, bottom = 0, left = 0 } = options.insets ?? {};
  return ({ fieldOfView, aspect }): Place => {
    const height = Math.max(options.height, 1);
    const width = height * aspect;
    const tan = Math.tan((fieldOfView * Math.PI) / 360);
    // The free part of the picture is never smaller than a quarter of it, so a small picture still has a view.
    const freeWidth = Math.max(width - left - right, width / 4);
    const freeHeight = Math.max(height - top - bottom, height / 4);
    const middleX = (Math.min(left, width - freeWidth) + freeWidth / 2 - width / 2) / (height / 2);
    const middleY = (height / 2 - Math.min(top, height - freeHeight) - freeHeight / 2) / (height / 2);
    const freeAngle = (Math.atan((tan * freeHeight) / height) * 360) / Math.PI;

    /** This function gives the place with a point at the middle of the free part. The camera moves across its direction, so the angles stay. */
    const placeAt = (middle: Point3, distance: number): Place => {
      const across = -middleX * distance * tan;
      const along = -middleY * distance * tan;
      const target = {
        x: middle.x + axes.right.x * across + axes.up.x * along,
        y: middle.y + axes.right.y * across + axes.up.y * along,
        z: middle.z + axes.right.z * across + axes.up.z * along,
      };
      return { target, ...angles, distance };
    };
    /** This function tells if the free part of the picture shows each point. */
    const shows = (points: readonly Point3[], { target, distance }: Place): boolean => {
      const eye = cameraPosition(target, angles, distance);
      return points.every((point) => {
        const dot = (axis: Point3): number => (point.x - eye.x) * axis.x + (point.y - eye.y) * axis.y + (point.z - eye.z) * axis.z;
        const depth = -dot(axes.back) * tan;
        return depth > 0 && Math.abs(dot(axes.right) / depth - middleX) <= freeWidth / height && Math.abs(dot(axes.up) / depth - middleY) <= freeHeight / height;
      });
    };
    /** This function gives the nearest place that shows each point, with a point at the middle of the free part. */
    const fit = (points: readonly Point3[], middle: Point3): Place => {
      let place = placeAt(middle, Math.max(fitDistance(points, middle, angles, freeAngle, freeWidth / freeHeight), 1e-6));
      for (let step = 0; step < STEPS && !shows(points, place); step += 1) place = placeAt(middle, place.distance * STEP);
      return place;
    };

    const limit = (height * options.unit) / (2 * tan * Math.max(options.scale, 1e-6));
    const center = { x: box.x + box.w / 2, y: level, z: box.y + box.h / 2 };
    const low = { x: Math.min(...both.map((point) => point.x)), y: level, z: Math.min(...both.map((point) => point.z)) };
    const high = { x: Math.max(...both.map((point) => point.x)), y: level, z: Math.max(...both.map((point) => point.z)) };
    const middle = between(low, high, 0.5);
    const all = fit(both, middle);
    if (all.distance <= limit) return all;
    for (let slide = 0; slide <= SLIDES; slide += 1) {
      const place = placeAt(between(middle, center, slide / SLIDES), limit);
      if (shows(panel, place)) return place;
    }
    return fit(panel, center);
  };
}

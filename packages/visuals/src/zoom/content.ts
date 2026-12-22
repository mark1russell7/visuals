import type { StageContent, StagePick } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import { createCapacity, type CapacityContent, type CapacityTheme } from "../capacity/content.ts";
import type { BlockMark, CapacityMark } from "../capacity/mark.ts";
import { deepestNested, flatNest, nestMark, nestParents, type NestBox } from "../capacity/nest.ts";
import { capacityExtent } from "../capacity/solids.ts";
import { createZoomLevels, zoomFactor, type ZoomPart } from "./levels.ts";
import { zoomPick, type ZoomOptions, type ZoomPick } from "./picture.ts";

/** This function gives the mark of a box in the move: a closed box is solid, and an open box is clear glass. The solid goes down while the box opens. */
export function zoomMark({ box, open }: Pick<ZoomPart<NestBox>, "box" | "open">, item: ZoomOptions["item"]): BlockMark {
  const { label, level = "ok" } = item(box.record);
  return nestMark(box, { kind: "zoom", level, label, used: 1 - open });
}

/** This function gives the distance from a point to the nearest point of a box. A point in the box has the distance 0. */
function distanceTo(box: NestBox, eye: { readonly x: number; readonly y: number; readonly z: number }): number {
  const out = (value: number, start: number, length: number): number => Math.max(start - value, 0, value - start - length);
  return Math.hypot(out(eye.x, box.x, box.w), out(eye.y, box.y, box.h), out(eye.z, box.z, box.d));
}

/**
 * This function gives the size of a box on a stage, in CSS pixels. It is the side of the cube with the same volume, at the nearest point of the box.
 * `pixel` is the length of one CSS pixel at the distance 1 from the camera. A camera in the box gives a size with no end.
 */
export function stageSize(box: NestBox, eye: { readonly x: number; readonly y: number; readonly z: number }, pixel: number): number {
  return Math.cbrt(box.w * box.h * box.d) / (distanceTo(box, eye) * pixel);
}

/**
 * This function makes the content of a stage for boxes in boxes that open when the camera comes near.
 *
 * - A closed box is one solid. When it opens, the solid goes down and the boxes in it stay. The open box is clear glass.
 * - The levels are the levels of `createZoomPicture`, with the same options. So one list of boxes gives a flat picture and a stage.
 * - The pick gives the deepest box that the picture shows.
 * - For names, put `createLabels` after it in `stackContents`, and start its `show` in `onOpen`.
 */
export function createZoomNest(roots: readonly NestBox[], options: ZoomOptions): StageContent<ZoomPick, CapacityTheme> {
  const levels = createZoomLevels(roots, options);
  const all = flatNest(roots);
  const parents = nestParents(roots);
  const extent = capacityExtent(roots.map((box) => zoomMark({ box, open: 0 }, options.item)));
  const layer = (): CapacityContent => createCapacity([]);
  // The glass of a box must not hide the pick of a box in it, so each level has its own layer, as in `createNest`.
  const layers = [layer(), ...Array.from({ length: Math.max(0, ...all.map(({ depth }) => depth)) }, layer)] as const;
  const write = (): void => {
    const parts = levels.parts();
    layers.forEach((each, depth) => {
      each.setMarks(parts.filter(({ box }) => box.depth === depth).map((part) => zoomMark(part, options.item)));
    });
  };
  write();
  const stack = stackContents<CapacityMark, CapacityTheme>(layers);
  const records = new Set(all.map(({ record }) => record));
  return {
    objects: stack.objects,
    extent,
    has: (record) => records.has(record),
    pick(ray): StagePick<ZoomPick> | undefined {
      const hits = layers.map((each) => {
        const pick = each.pick(ray);
        return pick === undefined ? undefined : { record: pick.record, distance: pick.distance };
      });
      const found = deepestNested(hits, parents);
      return found === undefined ? undefined : { ...found, value: zoomPick(roots, found.record, options.item) };
    },
    paint: stack.paint,
    step(frame): boolean {
      const pixel = (2 * Math.tan((frame.fieldOfView * Math.PI) / 360)) / Math.max(frame.height, 1);
      const eye = frame.camera.position;
      const factor = zoomFactor(frame.height);
      const { turned, changed, active } = levels.step((box) => stageSize(box, eye, pixel) / factor, frame.seconds, frame.settle);
      if (turned) options.onOpen?.(levels.open());
      if (changed) write();
      return (stack.step?.(frame) ?? false) || active;
    },
    dispose: stack.dispose,
  };
}

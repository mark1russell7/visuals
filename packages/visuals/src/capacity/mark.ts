import { addPoints3, cross3, rotatePoint3, scalePoint3, transformPoint3, type Point3, type Transform3 } from "@mark1russell7/layout-contract";
import { transformFrame, type Frame, type LinkEnd, type MarkBase } from "../marks/mark.ts";

/** These are the types of a mark of capacity. */
export const CAPACITY_TYPES: readonly ["block", "slots", "dial", "belt", "beam"] = ["block", "slots", "dial", "belt", "beam"];

/** A type of a mark of capacity. */
export type CapacityType = (typeof CAPACITY_TYPES)[number];

/** These are the states of a part of a capacity, in the sequence of a stack from its base. */
export const CAPACITY_STATES: readonly ["used", "held", "free"] = ["used", "held", "free"];

/** A state of a part of a capacity. A `used` part does work, a `held` part waits for its owner, and a `free` part has no owner. */
export type CapacityState = (typeof CAPACITY_STATES)[number];

/** A box with a fill, for example the memory of a computer. The fill is one stack of three parts: used, held and free. */
export interface BlockMark extends MarkBase {
  readonly type: "block";
  /** The center of the base, and the direction in which the stack grows. */
  readonly frame: Frame;
  /** The unit vector of the width, at a right angle to `frame.out`. */
  readonly across: Point3;
  /** The size along `across`, in the unit of the space. */
  readonly width: number;
  /** The size at a right angle to `across` and to `frame.out`. */
  readonly depth: number;
  /** The size along `frame.out`. The parts of the stack and their gaps fill it. */
  readonly height: number;
  /** The amount of the full block. */
  readonly capacity: number;
  /** The amount that is in use. */
  readonly used: number;
  /** The amount that an owner holds and does not use. */
  readonly held: number;
  /** The text of the unit of the amounts, for example `GB`. */
  readonly unit: string;
}

/** A grid of cells on a plane, for example the places of a machine for jobs. Each cell is free, held or used. */
export interface SlotsMark extends MarkBase {
  readonly type: "slots";
  /** The corner of the first cell, and the direction out of the plane. */
  readonly frame: Frame;
  /** The unit vector of a column step, in the plane. The step of a row is the cross product of `frame.out` and `across`, as in a field. */
  readonly across: Point3;
  /** The length of a side of a cell, in the unit of the space. */
  readonly cell: number;
  /** The number of the columns. The number of the rows comes from the count of the cells. */
  readonly columns: number;
  /** The state of each cell, row by row. */
  readonly slots: readonly CapacityState[];
}

/** A gauge from 0 to 1, for example the load of a processor. */
export interface DialMark extends MarkBase {
  readonly type: "dial";
  /** The center of the dial, and the direction out of its face. */
  readonly frame: Frame;
  /** The unit vector to the right of the face, at a right angle to `frame.out`. */
  readonly across: Point3;
  /** The radius of the face, in the unit of the space. */
  readonly radius: number;
  /** The value, from 0 to 1. */
  readonly value: number;
  /** The value of the limit mark, from 0 to 1. A dial with no limit has no `limit`. */
  readonly limit?: number | undefined;
}

/** An item of a belt, for example a job of a queue. */
export interface BeltItem {
  /** The name of the item. Each item of one belt has its own name. */
  readonly id: string;
  /** The time at which the item enters the belt, in seconds. The producer chooses the time 0. */
  readonly enter: number;
}

/** A path with items that move along it, for example a queue. An item enters at the first point and leaves at the last point. */
export interface BeltMark extends MarkBase {
  readonly type: "belt";
  /** The points of the path, in sequence, each with the direction out of the belt. A path has 2 or more points. */
  readonly path: readonly Frame[];
  /** The width of the belt, in the unit of the space. */
  readonly width: number;
  /** The speed of each item, in units of the space for each second. */
  readonly speed: number;
  /** The items, in the sequence of their times. */
  readonly items: readonly BeltItem[];
}

/** A flow between two records, for example the network traffic of two computers. Pulses go from `from` to `to`. */
export interface BeamMark extends MarkBase {
  readonly type: "beam";
  readonly from: LinkEnd;
  readonly to: LinkEnd;
  /** The width of the beam, in the unit of the space. The producer calculates it from the size of the flow. */
  readonly width: number;
  /** The count of the pulses that start in each second. A beam with no flow has 0. */
  readonly rate: number;
}

/**
 * A record of a capacity or of its work, for a viewer. It is plain data with no topic, as a `Mark` of the entry `/marks`.
 * Each point of a list is in one space. The producer tells the unit and the axes of that space.
 */
export type CapacityMark = BlockMark | SlotsMark | DialMark | BeltMark | BeamMark;

/**
 * This function gives the states of the cells of a grid from counts: the used cells, then the held cells, then the free cells.
 * A grid with no room for each used and each held cell shows the used cells first.
 */
export function slotStates(counts: { readonly total: number; readonly used: number; readonly held?: number | undefined }): readonly CapacityState[] {
  const held = counts.used + (counts.held ?? 0);
  return Array.from({ length: counts.total }, (_, index): CapacityState => (index < counts.used ? "used" : index < held ? "held" : "free"));
}

/** This function gives the unit vector that is up on the face of a mark: the cross product of `frame.out` and `across`. */
export function faceUp(mark: { readonly frame: Frame; readonly across: Point3 }): Point3 {
  return cross3(mark.frame.out, mark.across);
}

/** This function gives a point of the face of a mark: `x` goes along `across`, `y` goes up and `z` goes out of the face. */
export function facePoint(mark: { readonly frame: Frame; readonly across: Point3 }, x: number, y: number, z: number = 0): Point3 {
  const flat = addPoints3(scalePoint3(mark.across, x), scalePoint3(faceUp(mark), y));
  return addPoints3(mark.frame.at, addPoints3(flat, scalePoint3(mark.frame.out, z)));
}

/**
 * This function gives the marks in a different space, as `transformMarks` does for the marks of the entry `/marks`.
 * Each point gets the transform, and each direction gets only its rotation. A transform has no scale, so each length stays.
 */
export function transformCapacity(marks: readonly CapacityMark[], transform: Transform3): readonly CapacityMark[] {
  return marks.map((mark): CapacityMark => {
    if (mark.type === "belt") return { ...mark, path: mark.path.map((frame) => transformFrame(frame, transform)) };
    if (mark.type === "beam") {
      return { ...mark, from: { ...mark.from, at: transformPoint3(transform, mark.from.at) }, to: { ...mark.to, at: transformPoint3(transform, mark.to.at) } };
    }
    return { ...mark, frame: transformFrame(mark.frame, transform), across: rotatePoint3(transform.rotation, mark.across) };
  });
}

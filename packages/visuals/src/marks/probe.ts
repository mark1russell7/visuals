import { dot3, length3, type Point3 } from "@mark1russell7/layout-contract";
import { LEVELS } from "./levels.ts";
import type { Frame, MarkBase } from "./mark.ts";

/**
 * The tolerance of a direction. A unit vector has the length 1 with this tolerance.
 * Two directions are at a right angle when their dot product is 0 with this tolerance.
 */
export const DIRECTION_TOLERANCE = 1e-6;

/** The codes of the faults that a probe of a mark finds. Each check of marks has these codes, and codes of its own. */
export type ProbeCode = "level" | "name" | "label" | "number" | "direction" | "angle" | "size" | "grid";

/** The tests of the values of a mark that its type does not hold. A test gives true for a correct value, and it records the fault of a bad value. */
export interface MarkProbe {
  readonly finite: (part: string, value: number) => boolean;
  readonly point: (part: string, value: Point3) => boolean;
  readonly direction: (part: string, value: Point3) => boolean;
  readonly frame: (part: string, value: Frame) => boolean;
  /** This function examines a frame and the direction `across` in its plane. */
  readonly face: (value: Frame, across: Point3) => boolean;
  readonly positive: (part: string, value: number) => boolean;
  readonly count: (part: string, value: number) => boolean;
  /** This function examines the parts that each mark has: its names, its level and its label. */
  readonly base: (mark: MarkBase) => void;
}

/** This function makes the tests of one mark. `fault` records a fault with its code, the part of the mark and the message. */
export function markProbe(fault: (code: ProbeCode, part: string, message: string) => void): MarkProbe {
  const finite = (part: string, value: number): boolean => {
    if (Number.isFinite(value)) return true;
    fault("number", part, `${part} is not a finite number: ${String(value)}`);
    return false;
  };
  const point = (part: string, value: Point3): boolean => {
    const x = finite(`${part}.x`, value.x);
    const y = finite(`${part}.y`, value.y);
    const z = finite(`${part}.z`, value.z);
    return x && y && z;
  };
  const direction = (part: string, value: Point3): boolean => {
    if (!point(part, value)) return false;
    const length = length3(value);
    if (Math.abs(length - 1) <= DIRECTION_TOLERANCE) return true;
    fault("direction", part, `${part} is not a unit vector: its length is ${String(length)}`);
    return false;
  };
  const frame = (part: string, value: Frame): boolean => {
    const at = point(`${part}.at`, value.at);
    const out = direction(`${part}.out`, value.out);
    return at && out;
  };
  return {
    finite,
    point,
    direction,
    frame,
    face(value, across) {
      const hasFrame = frame("frame", value);
      const hasAcross = direction("across", across);
      if (!hasFrame || !hasAcross) return false;
      const dot = dot3(value.out, across);
      if (Math.abs(dot) <= DIRECTION_TOLERANCE) return true;
      fault("angle", "across", `across is not at a right angle to frame.out: their dot product is ${String(dot)}`);
      return false;
    },
    positive(part, value) {
      if (!finite(part, value)) return false;
      if (value > 0) return true;
      fault("size", part, `${part} is not more than 0: ${String(value)}`);
      return false;
    },
    count(part, value) {
      if (Number.isInteger(value) && value >= 1) return true;
      fault("grid", part, `${part} is not a whole number of 1 or more: ${String(value)}`);
      return false;
    },
    base(mark) {
      if (mark.record === "") fault("name", "record", "the mark has no record name");
      if (mark.kind === "") fault("name", "kind", "the mark has no kind");
      if (!(LEVELS as readonly string[]).includes(mark.level)) fault("level", "level", `the level is not known: ${String(mark.level)}`);
      if (mark.label.trim() === "") fault("label", "label", "the mark has no label");
      else if (/[\r\n]/.test(mark.label)) fault("label", "label", "the label has more than one line");
    },
  };
}

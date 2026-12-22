import { addPoints3, cross3, scalePoint3, type Point3 } from "@mark1russell7/layout-contract";
import type { Level } from "./levels.ts";
import type { Frame, MarkBase, PointMark } from "./mark.ts";
import { markProbe, type ProbeCode } from "./probe.ts";

/** These are the sides of a part that can have a port. `front` is the side that the cross product of `across` and `frame.out` points to. */
export const PART_SIDES: readonly ["left", "right", "front", "back"] = ["left", "right", "front", "back"];

/** A side of a part that can have a port. */
export type PartSide = (typeof PART_SIDES)[number];

/** These are the states of a part. A part that is `on` does its work, a part that `waits` is ready for it, and a part that is `off` does nothing. */
export const PART_STATES: readonly ["on", "waits", "off"] = ["on", "waits", "off"];

/** A state of a part. */
export type PartState = (typeof PART_STATES)[number];

/** A place of a part where a line can end, for example a socket of a switch. */
export interface PartPort {
  /** The name of the port. Each port of one part has its own name. */
  readonly id: string;
  readonly side: PartSide;
  /** The place along the side, from 0 to 1: from the left to the right, or from the back to the front. */
  readonly at: number;
  readonly level: Level;
  readonly label: string;
}

/**
 * A part of a system, for example a switch of a network. One record gives a flat form and a form in space, so a page has one model for the two.
 * `drawPart` of the entry `./capacity` gives the flat form. `partBlock` and `partPorts` give the marks of the form in space.
 */
export interface PartMark extends MarkBase {
  readonly type: "part";
  /** The center of the base, and the direction that is up. */
  readonly frame: Frame;
  /** The unit vector from the left side to the right side, at a right angle to `frame.out`. */
  readonly across: Point3;
  /** The size from the left to the right, in the unit of the space. */
  readonly width: number;
  /** The size from the back to the front. */
  readonly depth: number;
  /** The size along `frame.out`. */
  readonly height: number;
  readonly state: PartState;
  readonly ports: readonly PartPort[];
}

/** This function gives the place of a port on the plan of its part. `x` goes to the right and `y` goes to the front, from the center of the part. */
export function portPlan(part: Pick<PartMark, "width" | "depth">, port: Pick<PartPort, "side" | "at">): { readonly x: number; readonly y: number } {
  const [x, y] = [(port.at - 0.5) * part.width, (port.at - 0.5) * part.depth];
  switch (port.side) {
    case "left":
      return { x: -part.width / 2, y };
    case "right":
      return { x: part.width / 2, y };
    case "front":
      return { x, y: part.depth / 2 };
    case "back":
      return { x, y: -part.depth / 2 };
  }
}

/** This function gives the point of a port in space, and the direction out of its side. A line or a beam of a port ends at this point. */
export function portFrame(part: PartMark, port: Pick<PartPort, "side" | "at">): Frame {
  const front = cross3(part.across, part.frame.out);
  const { x, y } = portPlan(part, port);
  const flat = addPoints3(scalePoint3(part.across, x), scalePoint3(front, y));
  const out = { left: scalePoint3(part.across, -1), right: part.across, front, back: scalePoint3(front, -1) }[port.side];
  return { at: addPoints3(part.frame.at, addPoints3(flat, scalePoint3(part.frame.out, part.height / 2))), out };
}

/** This function gives the record name of a port: the name of its part, a `#` and the name of the port. */
export function portRecord(part: Pick<PartMark, "record">, port: Pick<PartPort, "id">): string {
  return `${part.record}#${port.id}`;
}

/** This function gives the ports of a part as point marks, for `createMarkers`. The kind of each point is `port`. */
export function partPorts(part: PartMark): readonly PointMark[] {
  return part.ports.map((port) => ({ type: "point", record: portRecord(part, port), kind: "port", level: port.level, label: `${part.label}, ${port.label}`, frame: portFrame(part, port) }));
}

/**
 * The codes of the faults of a part. The codes of `checkMarks` have the same meaning here.
 * - `state`: the state of the part is not known.
 * - `side`: the side of a port is not known.
 * - `place`: the place of a port is not from 0 to 1.
 * - `port`: a port has no name, or two ports have one name.
 */
export type PartFaultCode = Exclude<ProbeCode, "grid"> | "state" | "side" | "place" | "port";

/** One fault of a part of a list. */
export interface PartFault {
  readonly code: PartFaultCode;
  /** The index of the part in the list. */
  readonly index: number;
  /** The record name of the part. */
  readonly record: string;
  /** The field with the fault, for example `ports[2].side`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** This function gives the faults of a list of parts, in the sequence of the list. Use it as a gate in the tests of a producer, as `checkMarks`. */
export function checkParts(parts: readonly PartMark[]): readonly PartFault[] {
  const faults: PartFault[] = [];
  parts.forEach((mark, index) => {
    const fault = (code: PartFaultCode | "grid", part: string, message: string): void => {
      if (code !== "grid") faults.push({ code, index, record: mark.record, part, message });
    };
    const { finite, face, positive, base } = markProbe(fault);
    base(mark);
    face(mark.frame, mark.across);
    positive("width", mark.width);
    positive("depth", mark.depth);
    positive("height", mark.height);
    if (!(PART_STATES as readonly string[]).includes(mark.state)) fault("state", "state", `the state is not known: ${String(mark.state)}`);
    const names = new Set<string>();
    mark.ports.forEach((port, at) => {
      const name = `ports[${String(at)}]`;
      if (port.id === "" || names.has(port.id)) fault("port", `${name}.id`, port.id === "" ? "the port has no name" : `two ports have the name ${port.id}`);
      names.add(port.id);
      if (!(PART_SIDES as readonly string[]).includes(port.side)) fault("side", `${name}.side`, `the side is not known: ${String(port.side)}`);
      if (finite(`${name}.at`, port.at) && (port.at < 0 || port.at > 1)) fault("place", `${name}.at`, `the place is not from 0 to 1: ${String(port.at)}`);
      markProbe((code, part, message) => {
        fault(code, `${name}.${part}`, message);
      }).base({ record: port.id || "port", kind: "port", level: port.level, label: port.label });
    });
  });
  return faults;
}

import { distance3 } from "@mark1russell7/layout-contract";
import { markProbe } from "../marks/probe.ts";
import { CAPACITY_STATES, type CapacityMark } from "./mark.ts";

/**
 * These are the codes of the faults of a mark of capacity:
 * - `type`: the type of the mark is not known. A list from a later version of a producer can have a new type.
 * - `level`: the level of the mark is not known.
 * - `name`: a record name or the kind is empty, or two items of a belt have one name.
 * - `label`: the label is empty, or it has more than one line.
 * - `number`: a number is not finite.
 * - `direction`: a direction is not a unit vector.
 * - `angle`: the direction `across` is not at a right angle to `frame.out`.
 * - `size`: a size, a speed or a capacity is not more than 0.
 * - `grid`: the number of the columns is not a whole number of 1 or more, or a grid has no cell.
 * - `value`: an amount or a rate is below 0, or a value of a dial is not from 0 to 1. A cell with a state that is not known also has it.
 * - `order`: the items of a belt are not in the sequence of their times.
 * - `path`: a belt has fewer than 2 points, or two points of a belt or of a beam that follow each other are equal.
 */
export const CAPACITY_FAULT_CODES: readonly ["type", "level", "name", "label", "number", "direction", "angle", "size", "grid", "value", "order", "path"] = [
  "type",
  "level",
  "name",
  "label",
  "number",
  "direction",
  "angle",
  "size",
  "grid",
  "value",
  "order",
  "path",
];

/** A code of a fault of a mark of capacity. */
export type CapacityFaultCode = (typeof CAPACITY_FAULT_CODES)[number];

/** One fault of a mark of capacity of a list. */
export interface CapacityFault {
  readonly code: CapacityFaultCode;
  /** The index of the mark in the list. */
  readonly index: number;
  /** The record name of the mark. */
  readonly record: string;
  /** The part of the mark with the fault, for example `items[2].enter`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/**
 * This function gives the faults of a list of marks of capacity, in the sequence of the list. A list with no fault gives an empty list.
 * It examines the values that the types do not hold, as `checkMarks` does for the marks of the entry `/marks`.
 * A block with more in it than its capacity has no fault, because that state is real: its picture and its text tell it.
 */
export function checkCapacity(marks: readonly CapacityMark[]): readonly CapacityFault[] {
  const faults: CapacityFault[] = [];
  marks.forEach((mark, index) => {
    const fault = (code: CapacityFaultCode, part: string, message: string): void => {
      faults.push({ code, index, record: mark.record, part, message });
    };
    const { finite, point, frame, face, positive, count, base } = markProbe(fault);
    const amount = (part: string, value: number): void => {
      if (finite(part, value) && value < 0) fault("value", part, `${part} is below 0: ${String(value)}`);
    };
    const share = (part: string, value: number): void => {
      if (finite(part, value) && (value < 0 || value > 1)) fault("value", part, `${part} is not from 0 to 1: ${String(value)}`);
    };
    base(mark);

    switch (mark.type) {
      case "block":
        face(mark.frame, mark.across);
        positive("width", mark.width);
        positive("depth", mark.depth);
        positive("height", mark.height);
        positive("capacity", mark.capacity);
        amount("used", mark.used);
        amount("held", mark.held);
        break;
      case "slots": {
        face(mark.frame, mark.across);
        positive("cell", mark.cell);
        count("columns", mark.columns);
        if (mark.slots.length === 0) fault("grid", "slots", "the grid has no cell");
        // A grid can have many cells, so the states give one fault, not one fault for each cell.
        const bad = mark.slots.findIndex((state) => !(CAPACITY_STATES as readonly string[]).includes(state));
        if (bad >= 0) fault("value", `slots[${String(bad)}]`, `the state of slots[${String(bad)}] is not known: ${String(mark.slots[bad])}`);
        break;
      }
      case "dial":
        face(mark.frame, mark.across);
        positive("radius", mark.radius);
        share("value", mark.value);
        if (mark.limit !== undefined) share("limit", mark.limit);
        break;
      case "belt": {
        if (mark.path.length < 2) fault("path", "path", `the path has ${String(mark.path.length)} points, and a belt needs 2 or more`);
        mark.path.forEach((step, at) => {
          const before = mark.path[at - 1];
          if (frame(`path[${String(at)}]`, step) && before !== undefined && distance3(before.at, step.at) === 0) {
            fault("path", `path[${String(at)}]`, `path[${String(at)}] is at the same point as the point before it`);
          }
        });
        positive("width", mark.width);
        positive("speed", mark.speed);
        const names = new Set<string>();
        mark.items.forEach((item, at) => {
          const part = `items[${String(at)}]`;
          const before = mark.items[at - 1];
          if (item.id === "") fault("name", `${part}.id`, `${part} has no name`);
          else if (names.has(item.id)) fault("name", `${part}.id`, `${part} has the name of an earlier item: ${item.id}`);
          names.add(item.id);
          if (finite(`${part}.enter`, item.enter) && before !== undefined && item.enter < before.enter) {
            fault("order", `${part}.enter`, `${part} enters before the item before it: ${String(item.enter)} and ${String(before.enter)}`);
          }
        });
        break;
      }
      case "beam": {
        for (const [name, end] of [
          ["from", mark.from],
          ["to", mark.to],
        ] as const) {
          if (end.record === "") fault("name", `${name}.record`, `the end ${name} has no record name`);
        }
        const hasFrom = point("from.at", mark.from.at);
        const hasTo = point("to.at", mark.to.at);
        if (hasFrom && hasTo && distance3(mark.from.at, mark.to.at) === 0) fault("path", "to.at", "the two ends of the beam are at the same point");
        positive("width", mark.width);
        amount("rate", mark.rate);
        break;
      }
      default:
        fault("type", "type", `the type is not known: ${String((mark as { readonly type: unknown }).type)}`);
    }
  });
  return faults;
}

import { describe, expect, it } from "vitest";
import { CAPACITY_FAULT_CODES, checkCapacity, type CapacityFaultCode } from "./check.ts";
import type { CapacityMark } from "./mark.ts";
import { BEAM, BELT, BLOCK, DIAL, SAMPLE_CAPACITY, SLOTS } from "./sample.ts";

const UP = { x: 0, y: 1, z: 0 };

/** Each row has a mark with one fault: the code, the part with the fault, and the mark. */
const FAULTS: readonly (readonly [CapacityFaultCode, string, CapacityMark])[] = [
  ["type", "type", { ...BLOCK, type: "tank" } as unknown as CapacityMark],
  ["level", "level", { ...BLOCK, level: "bad" } as unknown as CapacityMark],
  ["name", "record", { ...BLOCK, record: "" }],
  ["name", "kind", { ...BLOCK, kind: "" }],
  ["label", "label", { ...BLOCK, label: " " }],
  ["number", "used", { ...BLOCK, used: NaN }],
  ["direction", "frame.out", { ...BLOCK, frame: { at: BLOCK.frame.at, out: { x: 0, y: 2, z: 0 } } }],
  ["angle", "across", { ...BLOCK, across: UP }],
  ["size", "width", { ...BLOCK, width: 0 }],
  ["size", "depth", { ...BLOCK, depth: -1 }],
  ["size", "height", { ...BLOCK, height: 0 }],
  ["size", "capacity", { ...BLOCK, capacity: 0 }],
  ["value", "used", { ...BLOCK, used: -1 }],
  ["value", "held", { ...BLOCK, held: -1 }],
  ["size", "cell", { ...SLOTS, cell: 0 }],
  ["grid", "columns", { ...SLOTS, columns: 1.5 }],
  ["grid", "slots", { ...SLOTS, slots: [] }],
  ["value", "slots[1]", { ...SLOTS, slots: ["used", "busy", "lost"] } as unknown as CapacityMark],
  ["size", "radius", { ...DIAL, radius: 0 }],
  ["value", "value", { ...DIAL, value: 1.2 }],
  ["value", "limit", { ...DIAL, limit: -0.1 }],
  ["path", "path", { ...BELT, path: BELT.path.slice(0, 1) }],
  ["path", "path[1]", { ...BELT, path: [...BELT.path.slice(0, 1), ...BELT.path] }],
  ["size", "width", { ...BELT, width: 0 }],
  ["size", "speed", { ...BELT, speed: 0 }],
  ["name", "items[0].id", { ...BELT, items: [{ id: "", enter: 0 }] }],
  ["name", "items[1].id", { ...BELT, items: [{ id: "a", enter: 0 }, { id: "a", enter: 1 }] }],
  ["order", "items[1].enter", { ...BELT, items: [{ id: "a", enter: 1 }, { id: "b", enter: 0 }] }],
  ["name", "to.record", { ...BEAM, to: { ...BEAM.to, record: "" } }],
  ["path", "to.at", { ...BEAM, to: { ...BEAM.to, at: BEAM.from.at } }],
  ["size", "width", { ...BEAM, width: 0 }],
  ["value", "rate", { ...BEAM, rate: -1 }],
];

describe("checkCapacity", () => {
  it.each(FAULTS)("gives the fault %s for the part %s", (code, part, mark) => {
    const faults = checkCapacity([DIAL, mark]);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatchObject({ code, part, index: 1, record: mark.record });
    expect(faults[0]?.message).not.toBe("");
  });

  it("has a test for each code", () => {
    expect(new Set(FAULTS.map(([code]) => code))).toEqual(new Set(CAPACITY_FAULT_CODES));
  });

  it("gives no fault for the samples, for a dial with no limit and for a block with too much in it", () => {
    expect(checkCapacity([...SAMPLE_CAPACITY, { ...DIAL, limit: undefined }, { ...BLOCK, used: 99 }])).toEqual([]);
  });
});

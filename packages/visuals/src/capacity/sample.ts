// The sample marks of capacity for the tests. Each value is made up. The entry does not export them.
import type { PartMark } from "../marks/part.ts";
import { slotStates, type BeamMark, type BeltMark, type BlockMark, type CapacityMark, type DialMark, type SlotsMark } from "./mark.ts";

const UP = { x: 0, y: 1, z: 0 };
const EAST = { x: 1, y: 0, z: 0 };
const SOUTH = { x: 0, y: 0, z: 1 };

/** The memory of a computer: a block on the floor that grows up. */
export const BLOCK: BlockMark = {
  type: "block",
  record: "sample/1:memory",
  kind: "memory",
  level: "ok",
  label: "Memory",
  frame: { at: { x: 0, y: 0, z: 0 }, out: UP },
  across: EAST,
  width: 1,
  depth: 1,
  height: 2,
  capacity: 32,
  used: 12,
  held: 4,
  unit: "GB",
};

/** The places of a computer for jobs: a grid on a wall that looks to the south. */
export const SLOTS: SlotsMark = {
  type: "slots",
  record: "sample/1:places",
  kind: "places",
  level: "near",
  label: "Places for jobs",
  frame: { at: { x: 2, y: 0, z: 0 }, out: SOUTH },
  across: EAST,
  cell: 0.4,
  columns: 4,
  slots: slotStates({ total: 10, used: 5, held: 2 }),
};

/** The load of a processor: a dial on a wall that looks to the south. */
export const DIAL: DialMark = {
  type: "dial",
  record: "sample/1:load",
  kind: "load",
  level: "over",
  label: "Processor load",
  frame: { at: { x: 5, y: 1, z: 0 }, out: SOUTH },
  across: EAST,
  radius: 0.8,
  value: 0.92,
  limit: 0.8,
};

/** A queue: a belt on the floor with a corner. Its length is 8, so an item is on it for 8 seconds. */
export const BELT: BeltMark = {
  type: "belt",
  record: "sample/1:queue",
  kind: "queue",
  level: "ok",
  label: "Queue",
  path: [
    { at: { x: 0, y: 0, z: 3 }, out: UP },
    { at: { x: 6, y: 0, z: 3 }, out: UP },
    { at: { x: 6, y: 0, z: 5 }, out: UP },
  ],
  width: 0.5,
  speed: 1,
  items: [
    { id: "job-1", enter: -9 },
    { id: "job-2", enter: -7 },
    { id: "job-3", enter: -4 },
    { id: "job-4", enter: -1 },
    { id: "job-5", enter: 2 },
  ],
};

/** The traffic between two computers. */
export const BEAM: BeamMark = {
  type: "beam",
  record: "sample/1:traffic",
  kind: "traffic",
  level: "unknown",
  label: "Traffic",
  from: { record: "sample/1:memory", at: { x: 0, y: 2.5, z: 0 } },
  to: { record: "sample/1:load", at: { x: 5, y: 2.5, z: 0 } },
  width: 0.08,
  rate: 2,
};

/** A switch of a network with four ports, one on each side. */
export const PART: PartMark = {
  type: "part",
  record: "sample/2",
  kind: "switch",
  level: "ok",
  label: "Switch",
  frame: { at: { x: 0, y: 0, z: 0 }, out: UP },
  across: EAST,
  width: 2,
  depth: 1,
  height: 0.5,
  state: "on",
  ports: [
    { id: "uplink", side: "back", at: 0.5, level: "ok", label: "Uplink" },
    { id: "one", side: "left", at: 0.25, level: "near", label: "Port 1" },
    { id: "two", side: "right", at: 0.75, level: "over", label: "Port 2" },
    { id: "three", side: "front", at: 0.2, level: "unknown", label: "Port 3" },
  ],
};

/** One mark of each type. */
export const SAMPLE_CAPACITY: readonly CapacityMark[] = [BLOCK, SLOTS, DIAL, BELT, BEAM];

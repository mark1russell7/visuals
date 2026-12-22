import { beltGate, flatNest, nestBox, nestMark, nestParents, partBlock, slotStates, type BeamMark, type BeltMark, type CapacityMark, type NestParents } from "@mark1russell7/visuals/capacity";
import { portFrame, tokenHops, tokenLink, type LinkMark, type PartMark, type TokenMark } from "@mark1russell7/visuals/marks";

// The sample of the capacity demo. Each value is made up: the computer, its machines, the queue and the switch.
// The y axis goes up, and the marks stand on the plane y = 0.

const UP = { x: 0, y: 1, z: 0 };
const SOUTH = { x: 0, y: 0, z: 1 };
const EAST = { x: 1, y: 0, z: 0 };

/** The times of the demo, in seconds: its first time, its last time and the time of the first picture. */
export const CAPACITY_TIMES: { readonly from: number; readonly to: number; readonly start: number } = { from: 0, to: 16, start: 5 };

/** The switch: one record with a flat form and a form in space. */
export const SWITCH: PartMark = {
  type: "part",
  record: "switch",
  kind: "part",
  level: "ok",
  label: "Switch",
  frame: { at: { x: -5.4, y: 0, z: -2 }, out: UP },
  across: EAST,
  width: 2,
  depth: 1.2,
  height: 0.5,
  state: "on",
  ports: [
    { id: "uplink", side: "back", at: 0.5, level: "ok", label: "Uplink" },
    { id: "one", side: "left", at: 0.5, level: "unknown", label: "Port 1" },
    { id: "two", side: "front", at: 0.25, level: "over", label: "Port 2" },
    { id: "three", side: "front", at: 0.75, level: "near", label: "Port 3" },
    { id: "four", side: "right", at: 0.5, level: "ok", label: "Port 4" },
  ],
};

/** The queue: a belt with a corner. A closed gate is at its end. */
const QUEUE: BeltMark = {
  type: "belt",
  record: "queue",
  kind: "belt",
  level: "near",
  label: "Queue of jobs",
  path: [
    { at: { x: -2.6, y: 0, z: 1.8 }, out: UP },
    { at: { x: 5, y: 0, z: 1.8 }, out: UP },
    { at: { x: 5, y: 0, z: 0.4 }, out: UP },
  ],
  width: 0.6,
  speed: 1,
  items: [-7, -5.5, -3, -1, 0.5, 2, 3, 5.5, 7, 9, 10, 12.5, 14].map((enter, index) => ({ id: `job-${String(index + 1)}`, enter })),
};

/** The traffic from a port of the switch to the memory of the computer. */
const TRAFFIC: BeamMark = {
  type: "beam",
  record: "traffic",
  kind: "beam",
  level: "ok",
  label: "Traffic",
  from: { record: "switch", at: portFrame(SWITCH, { side: "right", at: 0.5 }).at },
  to: { record: "memory", at: { x: -2.7, y: 0.9, z: -2 } },
  width: 0.09,
  rate: 1.5,
};

/** One mark of each type of a capacity. The page also shows each of them as a flat picture. */
export const CAPACITY_MARKS: readonly CapacityMark[] = [
  {
    type: "block",
    record: "memory",
    kind: "block",
    level: "ok",
    label: "Memory",
    frame: { at: { x: -2.1, y: 0, z: -2 }, out: UP },
    across: EAST,
    width: 1.2,
    depth: 1.2,
    height: 2.2,
    capacity: 64,
    used: 28,
    held: 12,
    unit: "GB",
  },
  {
    type: "slots",
    record: "places",
    kind: "slots",
    level: "near",
    label: "Places for jobs",
    frame: { at: { x: -6.4, y: 0, z: 2.2 }, out: UP },
    across: EAST,
    cell: 0.6,
    columns: 5,
    slots: slotStates({ total: 10, used: 6, held: 2 }),
  },
  {
    type: "dial",
    record: "load",
    kind: "dial",
    level: "over",
    label: "Processor load",
    frame: { at: { x: 5.4, y: 1.1, z: -2 }, out: SOUTH },
    across: EAST,
    radius: 0.95,
    value: 0.92,
    limit: 0.8,
  },
  QUEUE,
  TRAFFIC,
];

/** The gate at the end of the queue. */
const GATE = beltGate(QUEUE, { record: "gate", kind: "gate", level: "over", label: "Gate: closed", height: 0.8, thickness: 0.12, width: 0.9 });

/** The computer with its machines. Each box is in the box of its parent. */
const HOST = nestBox(
  {
    record: "host",
    size: 64,
    children: [
      { record: "machine-1", size: 32, part: 0.9, children: [{ record: "machine-1-job-1", size: 12, part: 0.7 }, { record: "machine-1-job-2", size: 8, part: 0.5 }] },
      { record: "machine-2", size: 20, part: 0.6, children: [{ record: "machine-2-job-1", size: 10 }] },
    ],
  },
  { x: 0, z: -3, w: 4, d: 2, h: 2 },
);

/** The names of the boxes of the computer. */
const BOX_NAMES: Readonly<Record<string, string>> = {
  host: "Computer: 64 GB",
  "machine-1": "Machine 1: 32 GB",
  "machine-1-job-1": "Job 1 of machine 1: 12 GB",
  "machine-1-job-2": "Job 2 of machine 1: 8 GB",
  "machine-2": "Machine 2: 20 GB",
  "machine-2-job-1": "Job 1 of machine 2: 10 GB",
};

/** The boxes of the computer as marks, and the parent of each of them. A job is solid, and a box with other boxes in it is clear glass. */
export const NEST_MARKS: readonly CapacityMark[] = flatNest([HOST]).map((box) =>
  nestMark(box, { kind: "nest", level: box.record.startsWith("machine-2") ? "near" : "ok", label: BOX_NAMES[box.record] ?? box.record, used: box.children.length === 0 ? 1 : 0 }),
);
export const NEST_PARENTS: NestParents = nestParents([HOST]);

/** The marks of a capacity that the stage draws: one of each type, the gate and the body of the switch. */
export const STAGE_MARKS: readonly CapacityMark[] = [...CAPACITY_MARKS, ...(GATE === undefined ? [] : [GATE]), partBlock(SWITCH)];

/** The link between the memory and the computer. The packets of the switch go along it. */
const STORE_LINK: LinkMark = {
  type: "link",
  record: "reads",
  kind: "reads",
  level: "ok",
  label: "The computer reads the memory",
  from: { record: "memory", at: { x: -2.1, y: 2.2, z: -2 } },
  to: { record: "host", at: { x: 1, y: 2, z: -2 } },
};

/** The links of the sample. The stage draws each of them as an arc. */
export const CAPACITY_LINKS: readonly LinkMark[] = [
  STORE_LINK,
  {
    type: "link",
    record: "runs-on",
    kind: "runs",
    level: "unknown",
    label: "The jobs run on the computer",
    from: { record: "places", at: { x: -4.9, y: 0.4, z: 1.6 } },
    to: { record: "host", at: { x: 1, y: 2, z: -2 } },
  },
];

/** The ways of a packet: along the beam to the memory, up in the memory, and on the arc to the computer. */
const PACKET_WAY = [
  { link: "traffic", points: [TRAFFIC.from.at, TRAFFIC.to.at] },
  { link: "memory", points: [TRAFFIC.to.at, STORE_LINK.from.at] },
  tokenLink(STORE_LINK, { arc: "dashed" }),
];

/** The packets of the sample. Each of them goes from the switch to the computer. The third packet is slow. */
export const CAPACITY_TOKENS: readonly TokenMark[] = [
  { start: 0.5, speed: 2, level: "ok" as const },
  { start: 4, speed: 2, level: "ok" as const },
  { start: 5, speed: 0.8, level: "near" as const },
  { start: 11, speed: 2, level: "unknown" as const },
].map(({ level, ...timing }, index) => ({ type: "token", record: `packet-${String(index + 1)}`, kind: "packet", level, label: `Packet ${String(index + 1)}`, hops: tokenHops(PACKET_WAY, { ...timing, wait: 0.3 }) }));

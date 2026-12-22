import { flatNest, nestBox, type NestBox, type NestNode } from "@mark1russell7/visuals/capacity";
import type { ZoomItem } from "@mark1russell7/visuals/zoom";

/** The sample of the zoom demo: computers, their machines and network cards, and the jobs and the queues in them. Each value is made up. */
interface Machine {
  readonly name: string;
  /** The memory of the machine, in GB. */
  readonly size: number;
  /** The memory of each job, in GB. A negative value is a job that uses more than its limit. */
  readonly jobs: readonly number[];
}

const COMPUTERS: readonly { readonly size: number; readonly machines: readonly Machine[]; readonly queues: readonly number[] }[] = [
  { size: 64, machines: [{ name: "Build machine", size: 32, jobs: [12, 8, 6] }, { name: "Test machine", size: 16, jobs: [4, 4, 4] }], queues: [3, 1, 0, 2] },
  { size: 64, machines: [{ name: "Build machine", size: 24, jobs: [10, -9] }, { name: "Database", size: 24, jobs: [18] }], queues: [2, 2, 1, 1] },
  { size: 32, machines: [{ name: "Web server", size: 20, jobs: [5, 5, 3, 2] }], queues: [6, 5, 4, 0] },
];

/** The part of a computer that the network card gets in the picture, in GB. */
const CARD = 10;
const items = new Map<string, ZoomItem>();
const count = (number: number, one: string): string => `${String(number)} ${one}${number === 1 ? "" : "s"}`;

/** This function gives a node, and keeps its text for the picture. */
function node(record: string, size: number, item: ZoomItem, children: readonly NestNode[] = []): NestNode {
  items.set(record, item);
  return { record, size, part: children.length === 0 ? 0.7 : 0.9, children };
}

/** The boxes of the computers, side by side on one floor. */
export const ZOOM_BOXES: readonly NestBox[] = COMPUTERS.map(({ size, machines, queues }, at) => {
  const name = `computer-${String(at + 1)}`;
  const inside = machines.map((machine, index) => {
    const record = `${name}/machine-${String(index + 1)}`;
    const jobs = machine.jobs.map((job, each) => node(`${record}/job-${String(each + 1)}`, Math.abs(job), { label: `Job ${String(each + 1)}`, text: `${String(Math.abs(job))} GB`, level: job < 0 ? "over" : "ok" }));
    return node(record, machine.size, { label: machine.name, text: `${count(jobs.length, "job")}, ${String(machine.size)} GB`, level: machine.jobs.some((job) => job < 0) ? "near" : "ok" }, jobs);
  });
  const card = node(`${name}/card`, CARD, { label: "Network card", text: count(queues.length, "queue") }, queues.map((packets, index) => node(`${name}/card/queue-${String(index + 1)}`, 1, { label: `Queue ${String(index + 1)}`, text: count(packets, "packet"), level: packets > 5 ? "near" : "ok" })));
  const root = node(name, size + CARD, { label: `Computer ${String(at + 1)}`, text: `${count(machines.length, "machine")}, ${String(size)} GB` }, [...inside, card]);
  return nestBox(root, { x: at * 4.4, z: 0, w: 4, d: 4, h: 2.4 }, { margin: 0.09, gap: 0.05 });
});

/** This function gives the text of a box of the sample. */
export const zoomItem = (record: string): ZoomItem => items.get(record) ?? { label: record };

/** The boxes of the buttons of the demo: one box of each level. */
export const ZOOM_STOPS: readonly string[] = ["computer-2", "computer-2/machine-1", "computer-3/card"];

/** Each box of the sample by its record. */
export const ZOOM_BY_RECORD: ReadonlyMap<string, NestBox> = new Map(flatNest(ZOOM_BOXES).map((box) => [box.record, box]));

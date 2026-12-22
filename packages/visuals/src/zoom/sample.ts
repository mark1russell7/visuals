// The sample nest of the tests: a host with two machines, and jobs in the machines. No entry of the package imports this file.
import { nestBox, type NestBox } from "../capacity/nest.ts";
import type { ZoomItem } from "./picture.ts";

export const HOST: NestBox = nestBox(
  {
    record: "host",
    size: 100,
    children: [
      { record: "vm-1", size: 50, children: [{ record: "job-1", size: 20 }, { record: "job-2", size: 20 }] },
      { record: "vm-2", size: 50, children: [{ record: "job-3", size: 20 }] },
    ],
  },
  { x: 0, z: 0, w: 4, d: 4, h: 2 },
  { margin: 0.1 },
);

export const itemOf = (record: string): ZoomItem => ({ label: `Name of ${record}`, text: record.startsWith("vm") ? "jobs" : undefined, level: record === "job-1" ? "over" : undefined });

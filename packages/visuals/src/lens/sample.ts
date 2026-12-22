import { quantity, type Quantity } from "@mark1russell7/quantity";
import { bandOf, type Lane, type LaneNames } from "./contract.ts";
import type { LensStack } from "./stack.ts";

// The sample of the tests: a request between two computers. No entry imports this file.

const s = (value: number): Quantity => quantity(value, "s");

export const LANES: readonly Lane[] = [
  { id: "app", verdict: "detects", band: bandOf(s(5)), summary: "The limit of the program ends.", facts: [], marks: [{ t: s(5), label: "the limit ends", kind: "detect" }], measured: [{ cell: "client limit", measured: "5.02 s", computed: "5 s", href: "https://example.com/cell", at: s(5.02) }], warning: null },
  { id: "tcp", verdict: "detects", band: bandOf(s(10), s(20)), summary: "The kernel stops its retries.", facts: [{ label: "retries", value: "6" }], marks: [{ t: s(0.2), label: "retry 1", kind: "send" }, { t: s(0.6), label: "retry 2", kind: "send" }], measured: [], warning: null },
  { id: "link", verdict: "blind", band: null, summary: "The link stays up.", facts: [], marks: [], measured: [], warning: null },
  { id: "peer", verdict: "silent", band: null, summary: "The server waits for data.", facts: [], marks: [{ t: s(1), label: "probe", kind: "probe" }], measured: [], warning: null },
  { id: "route", verdict: "recovers", band: bandOf(s(2), s(4)), summary: "The route goes to a second path.", facts: [], marks: [{ t: s(1.5), label: "timer", kind: "fire" }, { t: s(4), label: "new route", kind: "recover" }], measured: [], warning: null },
];

export const NAMES = (id: string): LaneNames => ({ title: `The ${id}`, label: `Lane ${id}`, short: id, term: null });

export const STACK: LensStack = {
  hosts: [
    { id: "client", label: "Client" },
    { id: "server", label: "Server", levels: ["link", "tcp", "app"] },
  ],
  levels: [
    { id: "link", label: "Link" },
    { id: "ip", label: "IP" },
    { id: "tcp", label: "TCP" },
    { id: "app", label: "Program" },
  ],
  lanes: { app: { host: "client", level: "app" }, tcp: { host: "client", level: "tcp" }, route: { host: "client", level: "tcp" }, link: { host: "client", level: "link" }, peer: { host: "server", level: "app" } },
  wires: [{ id: "wire", label: "the wire", from: { host: "client", level: "link" }, to: { host: "server", level: "link" }, cut: true }],
};

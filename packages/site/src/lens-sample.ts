import { quantity, valueIn, type Quantity } from "@mark1russell7/quantity";
import { bandOf, lensToken, memo, type Lane, type LaneEvent, type Lens, type LensCatalog, type LensFault, type LensStack } from "@mark1russell7/visuals/lens";
import type { TokenMark } from "@mark1russell7/visuals/marks";

// The sample of the lens demo: a request between two computers, and a wire that goes out.
// Each value is made up. The models are small, so a reader can check them.

const s = (value: number): Quantity => quantity(value, "s");

/** The settings of the demo: one value for each knob. */
export interface StorySettings {
  /** The time limit of the program. */
  readonly limit: Quantity;
  /** The time that the wire is out, or null for a wire that stays out. */
  readonly outage: Quantity | null;
}

/** The first retry of the kernel, and the largest time between two retries, in seconds. */
const FIRST = 0.2;
const MOST = 120;
/** The count of the retries of the kernel. After the last wait, it stops the connection. */
const RETRIES = 15;
/** The time of the packet from one computer to the other. */
const WAY = 0.012;

/** The retries of the kernel up to the first retry that goes through the wire, and the end. */
const retries = memo(({ outage }: StorySettings): { readonly at: readonly number[]; readonly back: number | undefined; readonly stop: number } => {
  const back = outage === null ? Infinity : valueIn(outage, "s");
  const at: number[] = [];
  let time = 0;
  for (let index = 0; index < RETRIES; index += 1) {
    time += Math.min(FIRST * 2 ** index, MOST);
    at.push(time);
    if (time >= back) return { at, back: time + WAY, stop: time };
  }
  return { at, back: undefined, stop: time + MOST };
});

type StoryLane = "program" | "tls" | "tcp" | "ip" | "link" | "server";
const lane = (id: StoryLane, parts: Pick<Lane, "verdict" | "band" | "summary"> & Partial<Lane>): Lane<StoryLane> => ({ facts: [], marks: [], measured: [], warning: null, ...parts, id });

/** The lenses of the story. Each lens has one lane. */
export const STORY_LENSES: readonly Lens<StorySettings, StoryLane>[] = [
  {
    id: "program",
    names: { title: "The program", label: "Program", short: "Prog", term: null },
    knobs: ["limit"],
    lanes: (settings) => {
      const { back } = retries(settings);
      const limit = valueIn(settings.limit, "s");
      if (back !== undefined && back < limit) return [lane("program", { verdict: "recovers", band: bandOf(s(back)), summary: "The answer comes before the limit of the program.", marks: [{ t: s(back), label: "the answer comes", kind: "recover" }] })];
      return [lane("program", { verdict: "detects", band: bandOf(settings.limit), summary: "The limit of the program ends, and the program stops the request.", facts: [{ label: "limit", value: `${String(limit)} s` }], marks: [{ t: settings.limit, label: "the limit ends", kind: "detect" }] })];
    },
  },
  { id: "tls", names: { title: "The encryption", label: "TLS", short: "TLS", term: null }, knobs: [], lanes: () => [lane("tls", { verdict: "blind", band: null, summary: "The encryption sees only the bytes that the kernel gives to it." })] },
  {
    id: "tcp",
    names: { title: "The connection", label: "TCP", short: "TCP", term: null },
    knobs: ["outage"],
    lanes: (settings) => {
      const { at, back, stop } = retries(settings);
      const marks = at.map((time, index): LaneEvent => ({ t: s(time), label: `retry ${String(index + 1)}`, kind: "send" }));
      if (back !== undefined) return [lane("tcp", { verdict: "recovers", band: bandOf(s(back)), summary: "The first retry after the fault goes through, and the connection continues.", marks: [...marks, { t: s(back), label: "the retry goes through", kind: "recover" }], measured: [{ cell: "the sample test", measured: `${(back * 1.04).toFixed(2)} s`, computed: `${back.toFixed(2)} s`, href: "", at: s(back * 1.04) }] })];
      return [lane("tcp", { verdict: "detects", band: bandOf(s(stop), s(stop * 1.1)), summary: "The kernel makes its last retry, and then it stops the connection.", marks: [...marks, { t: s(stop), label: "the kernel stops", kind: "detect" }] })];
    },
  },
  { id: "ip", names: { title: "The address", label: "IP", short: "IP", term: null }, knobs: [], lanes: () => [lane("ip", { verdict: "blind", band: null, summary: "The address and the route stay, so this level shows no fault." })] },
  {
    id: "link",
    names: { title: "The network card", label: "Link", short: "Link", term: null },
    knobs: [],
    lanes: () => [lane("link", { verdict: "detects", band: bandOf(quantity(2, "ms"), quantity(40, "ms")), summary: "The card loses the signal of the wire. The kernel does not stop the connection.", marks: [{ t: quantity(2, "ms"), label: "no signal", kind: "fire" }] })],
  },
  { id: "server", names: { title: "The server", label: "Server", short: "Srv", term: null }, knobs: [], lanes: () => [lane("server", { verdict: "silent", band: null, summary: "The server waits for data. An idle connection has no event." })] },
];

/** The stack of the story: two computers with the same levels, and the wire between them. */
export const STORY_STACK: LensStack = {
  hosts: [
    { id: "client", label: "Client" },
    { id: "server", label: "Server" },
  ],
  levels: [
    { id: "link", label: "Link" },
    { id: "ip", label: "IP" },
    { id: "tcp", label: "TCP" },
    { id: "tls", label: "TLS" },
    { id: "program", label: "Program" },
  ],
  lanes: {
    program: { host: "client", level: "program" },
    tls: { host: "client", level: "tls" },
    tcp: { host: "client", level: "tcp" },
    ip: { host: "client", level: "ip" },
    link: { host: "client", level: "link" },
    server: { host: "server", level: "program" },
  },
  wires: [{ id: "wire", label: "the wire", from: { host: "client", level: "link" }, to: { host: "server", level: "link" }, cut: true }],
};

/** This function gives the fault of the story: the wire is out from the start. */
export const storyFault = ({ outage }: StorySettings): LensFault => ({ label: "The wire is out", end: outage });

/**
 * This function gives the requests of the story on their way through the stack.
 * The request stays in the kernel until a retry goes through. Each retry that the fault stops ends on the wire.
 * A retry is slower in the picture than on a wire, because a reader cannot see a packet of some milliseconds.
 */
export function storyTokens(settings: StorySettings, end: number): readonly TokenMark[] {
  const { at, back, stop } = retries(settings);
  const client = (level: string, time: number) => ({ host: "client", level, at: s(time) });
  const server = (level: string, time: number) => ({ host: "server", level, at: s(time) });
  const last = at.at(-1) ?? 0;
  const way = back === undefined ? [client("tcp", stop)] : [client("tcp", last), client("link", last * 1.05), server("link", last * 1.3), server("program", last * 1.45), server("program", Math.max(end, last * 1.5))];
  const request = lensToken(STORY_STACK, { record: "request", label: "The request", level: back === undefined ? "near" : "ok", stops: [client("program", 0), client("tcp", 0.004), ...way] });
  const lost = (back === undefined ? at : at.slice(0, -1)).map((time, index) =>
    lensToken(STORY_STACK, { record: `retry-${String(index + 1)}`, label: `Retry ${String(index + 1)}`, level: "over", lost: true, stops: [client("tcp", time), client("link", time * 1.08), server("link", time * 1.3)] }),
  );
  return [request, ...lost];
}

/** The catalog of the parts of the two computers. Some parts have no lens, so the count shows the gaps. */
export const STORY_CATALOG: LensCatalog = {
  levels: STORY_STACK.levels,
  parts: [
    { id: "carrier", label: "The signal of the wire", level: "link", lenses: ["link"] },
    { id: "ring", label: "The ring of the card", level: "link", lenses: [] },
    { id: "route", label: "The route", level: "ip", lenses: ["ip"] },
    { id: "pmtu", label: "The largest packet", level: "ip", lenses: [] },
    { id: "retry", label: "The retry", level: "tcp", lenses: ["tcp"] },
    { id: "keepalive", label: "The probe of an idle connection", level: "tcp", lenses: ["server"] },
    { id: "session", label: "The session", level: "tls", lenses: ["tls"] },
    { id: "limit", label: "The time limit", level: "program", lenses: ["program"] },
    { id: "pool", label: "The pool of connections", level: "program", lenses: [] },
  ],
};

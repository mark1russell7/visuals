import type { Point3 } from "@mark1russell7/layout-contract";
import type { BlockMark } from "../capacity/mark.ts";
import type { LabelSide } from "../labels/place.ts";
import { LEVELS } from "../marks/levels.ts";
import type { LinkMark, PointMark } from "../marks/mark.ts";
import { tokenHops, type TokenMark } from "../marks/tokens.ts";
import { secondsOf, type LensFault } from "./axis.ts";
import type { Lane } from "./contract.ts";
import type { LensLevel } from "./coverage.ts";
import { LANE_LEVELS, laneAt } from "./state.ts";
import type { Quantity } from "@mark1russell7/quantity";

/** A computer of a stack, or a different thing with levels, for example a switch. */
export interface LensHost extends LensLevel {
  /** The names of the levels that the host has. With no list, the host has each level. */
  readonly levels?: readonly string[] | undefined;
}

/** A place of a stack: one level of one host. */
export interface LensSpot {
  readonly host: string;
  readonly level: string;
}

/** A link between two places, for example the wire between two network cards. */
export interface LensWire {
  readonly id: string;
  readonly label: string;
  readonly from: LensSpot;
  readonly to: LensSpot;
  /** This value is true for the wire that the fault cuts. The stage shows the sign of the fault in its middle. */
  readonly cut?: boolean | undefined;
}

/**
 * A stack as data: the hosts, their levels from the bottom to the top, the place of each lane and the wires.
 * The stack has no topic and no time. The lanes of the lenses have the times.
 */
export interface LensStack {
  readonly hosts: readonly LensHost[];
  readonly levels: readonly LensLevel[];
  /** The place of each lane, by the name of the lane. Two lanes with one place are side by side on the plane. */
  readonly lanes: Readonly<Record<string, LensSpot>>;
  readonly wires: readonly LensWire[];
}

/** The sizes of a stack in space. The unit is the unit of the page. */
export interface LensStackSize {
  /** The width of a plane, from the left to the right. The default is 6. */
  readonly width?: number | undefined;
  /** The depth of a plane, from the back to the front. The default is 3. */
  readonly depth?: number | undefined;
  /** The thickness of a plane. The default is 0.3. */
  readonly thick?: number | undefined;
  /** The distance between two levels. The default is 1.3. */
  readonly rise?: number | undefined;
  /** The space between two hosts. The default is 4. */
  readonly gap?: number | undefined;
}

/** The codes of the faults of a stack. `twice` is a second record with one name, and `unknown` is a name with no record. */
export type LensStackFaultCode = "twice" | "unknown";

/** One fault of a stack. */
export interface LensStackFault {
  readonly code: LensStackFaultCode;
  /** The field with the fault, for example `lanes.tcp.level`. */
  readonly part: string;
  readonly message: string;
}

/** One plane of a stack: one level of one host, with the lanes on it. */
export interface LensPlane extends LensSpot {
  /** The name of the record of the plane: the host, a `/` and the level. */
  readonly record: string;
  readonly label: string;
  /** The middle of the plane. */
  readonly center: Point3;
  /** The names of the lanes on the plane, from the back to the front. */
  readonly lanes: readonly string[];
}

const SIZE = { width: 6, depth: 3, thick: 0.3, rise: 1.3, gap: 4 } as const;
/** The space between two lanes on one plane, as a part of the depth of a lane. */
const LANE_GAP = 0.12;

const sizeOf = ({ width = SIZE.width, depth = SIZE.depth, thick = SIZE.thick, rise = SIZE.rise, gap = SIZE.gap }: LensStackSize): Required<{ readonly [K in keyof LensStackSize]: number }> => ({ width, depth, thick, rise, gap });

/** This function gives the name of the record of a plane: the host, a `/` and the level. */
export const spotRecord = ({ host, level }: LensSpot): string => `${host}/${level}`;

/** This function tells if a host has a level. */
const hasLevel = (host: LensHost, level: string): boolean => host.levels?.includes(level) ?? true;

/** This function gives the faults of a stack. Use it as a gate in the tests of a page. */
export function checkLensStack(stack: LensStack): readonly LensStackFault[] {
  const faults: LensStackFault[] = [];
  const names = (list: readonly { readonly id: string }[], part: string): Set<string> => {
    const seen = new Set<string>();
    list.forEach(({ id }, index) => {
      if (seen.has(id)) faults.push({ code: "twice", part: `${part}[${String(index)}].id`, message: `two records have the name ${id}` });
      seen.add(id);
    });
    return seen;
  };
  const levels = names(stack.levels, "levels");
  names(stack.hosts, "hosts");
  names(stack.wires, "wires");
  const unknown = (part: string, message: string): void => void faults.push({ code: "unknown", part, message });
  stack.hosts.forEach((host, index) => {
    host.levels?.forEach((level, at) => {
      if (!levels.has(level)) unknown(`hosts[${String(index)}].levels[${String(at)}]`, `no level has the name ${level}`);
    });
  });
  const spot = ({ host, level }: LensSpot, part: string): void => {
    const own = stack.hosts.find(({ id }) => id === host);
    if (own === undefined) unknown(`${part}.host`, `no host has the name ${host}`);
    if (!levels.has(level)) unknown(`${part}.level`, `no level has the name ${level}`);
    else if (own !== undefined && !hasLevel(own, level)) unknown(`${part}.level`, `the host ${host} does not have the level ${level}`);
  };
  for (const [lane, at] of Object.entries(stack.lanes)) spot(at, `lanes.${lane}`);
  stack.wires.forEach((wire, index) => {
    spot(wire.from, `wires[${String(index)}].from`);
    spot(wire.to, `wires[${String(index)}].to`);
  });
  return faults;
}

/** This function gives the planes of a stack: each level of each host. The first level is at the bottom, and the first host is at the left. */
export function lensPlanes(stack: LensStack, size: LensStackSize = {}): readonly LensPlane[] {
  const { width, thick, rise, gap } = sizeOf(size);
  const left = -((stack.hosts.length - 1) * (width + gap)) / 2;
  return stack.hosts.flatMap((host, column) =>
    stack.levels.flatMap((level, row) => {
      if (!hasLevel(host, level.id)) return [];
      const spot = { host: host.id, level: level.id };
      return [
        {
          ...spot,
          record: spotRecord(spot),
          label: `${level.label} of ${host.label}`,
          center: { x: left + column * (width + gap), y: row * rise + thick / 2, z: 0 },
          lanes: Object.entries(stack.lanes).flatMap(([lane, at]) => (at.host === host.id && at.level === level.id ? [lane] : [])),
        },
      ];
    }),
  );
}

/** The options of the picture of a stack at one time. */
export interface LensStackOptions extends LensStackSize {
  /** This function gives the place of a time on the axis of the page. Then a plane fills with the cursor of the timeline. */
  readonly place?: ((time: number) => number) | undefined;
}

/** The name of the kind of a plane with no lane. A page can give it a quiet look. */
export const EMPTY_PLANE = "empty";
/** The name of the kind of a plane with a lane. */
export const LANE_PLANE = "lane";

/**
 * This function gives the planes of a stack at a time in seconds, as blocks for `createCapacity` and `drawCapacity`.
 *
 * - The block of a lane fills from the left to the right. The thin part grows to the start of the band.
 * - In the band, the full part replaces the thin part. A full block has its answer.
 * - A lane that does not learn of the fault stays empty. The record of a block is the name of its lane.
 * - A plane with no lane is one empty block with the record of the plane. So the picture also shows what has no lens.
 */
export function lensBlocks(stack: LensStack, lanes: readonly Lane[], time: number, options: LensStackOptions = {}): readonly BlockMark[] {
  const { width, depth, thick } = sizeOf(options);
  const byId = new Map(lanes.map((lane) => [lane.id, lane]));
  const block = (parts: Pick<BlockMark, "record" | "kind" | "level" | "label" | "used" | "held">, center: Point3, deep: number): BlockMark => ({
    type: "block",
    ...parts,
    frame: { at: { x: center.x - width / 2, y: center.y, z: center.z }, out: { x: 1, y: 0, z: 0 } },
    across: { x: 0, y: 0, z: 1 },
    width: deep,
    depth: thick,
    height: width,
    capacity: 1,
    unit: "",
  });
  return lensPlanes(stack, options).flatMap((plane) => {
    const own = plane.lanes.flatMap((id) => byId.get(id) ?? []);
    if (own.length === 0) return [block({ record: plane.record, kind: EMPTY_PLANE, level: "unknown", label: plane.label, used: 0, held: 0 }, plane.center, depth)];
    const step = depth / own.length;
    return own.map((lane, index) => {
      const { state, toBand, inBand } = laneAt(lane, time, options.place);
      const at = { ...plane.center, z: plane.center.z - depth / 2 + step * (index + 0.5) };
      return block({ record: lane.id, kind: LANE_PLANE, level: LANE_LEVELS[state], label: plane.label, used: inBand, held: toBand - inBand }, at, own.length === 1 ? depth : step * (1 - LANE_GAP));
    });
  });
}

/** This function gives the point of a place where a token or a wire goes through a plane: in front of its middle. */
function doorOf(planes: ReadonlyMap<string, LensPlane>, spot: LensSpot, { depth }: { readonly depth: number }): Point3 {
  const plane = planes.get(spotRecord(spot));
  if (plane === undefined) throw new RangeError(`The stack does not have the place ${spotRecord(spot)}.`);
  return { ...plane.center, z: plane.center.z + depth * 0.62 };
}

/** This function gives the wires of a stack as links, for `createArcs`. It throws a `RangeError` for a wire to a place that the stack does not have. */
export function lensWires(stack: LensStack, size: LensStackSize = {}): readonly LinkMark[] {
  const planes = new Map(lensPlanes(stack, size).map((plane) => [plane.record, plane]));
  const end = (spot: LensSpot): LinkMark["from"] => ({ record: spotRecord(spot), at: doorOf(planes, spot, sizeOf(size)) });
  return stack.wires.map(({ id, label, from, to }) => ({ type: "link", record: id, kind: "wire", level: "unknown", label, from: end(from), to: end(to) }));
}

/** This function gives the signs of the fault: one point in the middle of each wire that the fault cuts. */
export function lensCuts(stack: LensStack, fault: LensFault, size: LensStackSize = {}): readonly PointMark[] {
  const wires = lensWires(stack, size);
  return stack.wires.flatMap((wire, index) => {
    const link = wires[index];
    if (wire.cut !== true || link === undefined) return [];
    const [a, b] = [link.from.at, link.to.at];
    return [{ type: "point", record: `${wire.id}!`, kind: "fault", level: "over", label: `${fault.label}, ${wire.label}`, frame: { at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, out: { x: 0, y: 0, z: 1 } } }];
  });
}

/** One name of a stack in space, for `createLabels`. */
export interface LensLabel {
  /** The name of the record of the plane below the text. */
  readonly record: string;
  readonly at: Point3;
  readonly text: string;
  /** The kind of the text: the name of a host, or the name of a level. */
  readonly kind: "host" | "level";
  /** A host has a higher rank than a level. So its name stays when two texts are at one place. */
  readonly rank: number;
  /** The sides of the point on which the text can be. The name of a level is at the left only, so it does not hide its plane. */
  readonly sides: readonly LabelSide[];
}

/** This function gives the names of a stack: each host above its highest plane, and each level at the left of its first plane. */
export function lensLabels(stack: LensStack, size: LensStackSize = {}): readonly LensLabel[] {
  const { width, rise } = sizeOf(size);
  const planes = lensPlanes(stack, size);
  const lanes = new Map(Object.entries(stack.lanes).map(([lane, spot]) => [spotRecord(spot), lane]));
  const planeRecord = (plane: LensPlane): string => lanes.get(plane.record) ?? plane.record;
  const hosts = stack.hosts.flatMap((host): LensLabel[] => {
    const top = planes.filter((plane) => plane.host === host.id).at(-1);
    return top === undefined ? [] : [{ record: planeRecord(top), at: { ...top.center, y: top.center.y + rise * 0.7 }, text: host.label, kind: "host", rank: 1, sides: ["above"] }];
  });
  const levels = stack.levels.flatMap((level): LensLabel[] => {
    const first = planes.find((plane) => plane.level === level.id);
    return first === undefined ? [] : [{ record: planeRecord(first), at: { ...first.center, x: first.center.x - width / 2 - 0.2 }, text: level.label, kind: "level", rank: 0, sides: ["left"] }];
  });
  return [...hosts, ...levels];
}

/** This function tells if a fault is there at a time in seconds. */
export function faultAt(fault: LensFault, time: number): boolean {
  return time >= (fault.start === undefined ? 0 : secondsOf(fault.start)) && (fault.end === null || time < secondsOf(fault.end));
}

/** This function gives the signs of the lanes of a stack: one point for each lane and each level of a sign. A page shows only the sign of the level at the time. */
export function lensSigns(stack: LensStack, lanes: readonly Lane[], size: LensStackSize = {}): readonly PointMark[] {
  return lensBlocks(stack, lanes, 0, size)
    .filter(({ kind }) => kind === LANE_PLANE)
    .flatMap(({ record, label, frame, height, depth }) => LEVELS.map((level): PointMark => ({ type: "point", record, kind: "sign", level, label, frame: { at: { x: frame.at.x + height + 0.45, y: frame.at.y + depth / 2, z: frame.at.z }, out: { x: 0, y: 1, z: 0 } } })));
}

/** One stop of a request on its way through a stack, with the time at which the request is there. */
export interface LensStop extends LensSpot {
  readonly at: Quantity;
}

/**
 * This function gives a request or a packet that goes through a stack, as a token. Each time of the token is in seconds.
 * The token goes from each stop to the next stop, and it goes out of the picture at its last stop.
 * A request that a fault stops has the last stop `lost`: the token then ends in the middle of the wire to that stop.
 */
export function lensToken(
  stack: LensStack,
  { record, label, level = "ok", stops, lost = false }: { readonly record: string; readonly label: string; readonly level?: TokenMark["level"] | undefined; readonly stops: readonly LensStop[]; readonly lost?: boolean | undefined },
  size: LensStackSize = {},
): TokenMark {
  const planes = new Map(lensPlanes(stack, size).map((plane) => [plane.record, plane]));
  const doors = stops.map((stop) => doorOf(planes, stop, sizeOf(size)));
  const links = doors.slice(1).map((to, index) => {
    const from = doors[index] ?? to;
    const half = lost && index === doors.length - 2;
    const end = half ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 } : to;
    const next = stops[index + 1];
    return { link: next === undefined ? "" : spotRecord(next), points: [from, end] };
  });
  const times = stops.slice(1).map((stop, index) => {
    const before = stops[index] ?? stop;
    return { leave: secondsOf(before.at), arrive: secondsOf(stop.at) };
  });
  return { type: "token", record, kind: "request", level, label, hops: tokenHops(links, { times }) };
}

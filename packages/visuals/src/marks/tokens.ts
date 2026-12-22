import { distance3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import { changeTimes, spanOfTimes, type TimeSpan } from "../replay.ts";
import { ARC_SHAPES, arcPoints, type ArcOptions, type ArcStyle } from "./arcs.ts";
import type { LinkMark, MarkBase } from "./mark.ts";
import { pathPart, pathStarts, pointBetween3 } from "./path.ts";
import { markProbe, type ProbeCode } from "./probe.ts";

/** One step of the way of a token: a link, and the times at which the token leaves its start and arrives at its end. */
export interface TokenHop {
  /** The name of the record of the link. */
  readonly link: string;
  /** The points of the link in the direction of the token. A hop has 2 or more points. */
  readonly points: readonly Point3[];
  /** The time at which the token leaves the first point. */
  readonly leave: number;
  /** The time at which the token arrives at the last point. It is not before `leave`. */
  readonly arrive: number;
}

/**
 * A thing that moves along a path of links between parts, for example a packet, a request or a job.
 * Its place is a function of the time only, so a replay shows it, and each view shows the same instant.
 * Each time of a token is in the unit of the page. Between two hops, the token waits at the end of the first hop.
 */
export interface TokenMark extends MarkBase {
  readonly type: "token";
  readonly hops: readonly TokenHop[];
}

/** One link of the way of a token, before it has its times. */
export type TokenLink = Pick<TokenHop, "link" | "points">;

/** The options of `tokenLink`. */
export interface TokenLinkOptions {
  /** With true, the token goes from the end of the link to its start, for example with the answer of a request. */
  readonly back?: boolean | undefined;
  /** The line style of the arc that `createArcs` draws for the link. With no value, the way is the straight line. */
  readonly arc?: ArcStyle | undefined;
  /** The options of the arcs. Give the options of `createArcs`, so the token stays on its arc. */
  readonly arcs?: ArcOptions | undefined;
}

/** This function gives the way of a token along a link. The way is the straight line of the link, or its arc. */
export function tokenLink(link: LinkMark, { back = false, arc, arcs = {} }: TokenLinkOptions = {}): TokenLink {
  const points = arc === undefined ? [link.from.at, link.to.at] : arcPoints(link.from.at, link.to.at, arcs, ARC_SHAPES[arc].lift);
  return { link: link.record, points: back ? points.toReversed() : points };
}

/** The times of the hops of a token: a start with a speed, or the two times of each hop. */
export type TokenTiming =
  | {
      /** The time at which the token leaves. */
      readonly start: number;
      /** The speed, in units of the space for each unit of the time. */
      readonly speed: number;
      /** The time that the token waits between two hops. The default is 0. */
      readonly wait?: number | undefined;
    }
  | {
      /** The two times of each hop, in the sequence of the links. */
      readonly times: readonly Pick<TokenHop, "leave" | "arrive">[];
    };

/**
 * This function gives the hops of a token from its links and its times.
 * It throws a `RangeError` for a speed that is not more than 0.
 * It also throws a `RangeError` for a count of times that is not the count of the links.
 */
export function tokenHops(links: readonly TokenLink[], timing: TokenTiming): readonly TokenHop[] {
  if ("times" in timing) {
    const { times } = timing;
    if (times.length !== links.length) throw new RangeError(`A token with ${String(links.length)} links has ${String(times.length)} times.`);
    return links.map((link, index) => ({ ...link, leave: times[index]?.leave ?? Number.NaN, arrive: times[index]?.arrive ?? Number.NaN }));
  }
  const { start, speed, wait = 0 } = timing;
  if (!(speed > 0)) throw new RangeError(`The speed of a token is not more than 0: ${String(speed)}`);
  let leave = start;
  return links.map((link) => {
    const arrive = leave + (pathStarts(link.points).at(-1) ?? 0) / speed;
    const hop = { ...link, leave, arrive };
    leave = arrive + wait;
    return hop;
  });
}

/** The place of a token at one time. */
export interface TokenPlace {
  readonly at: Point3;
  /** The unit vector of its direction. A hop with no length gives the zero vector. */
  readonly ahead: Point3;
  /** The index of its hop. A token that waits is at the end of this hop. */
  readonly hop: number;
  /** The name of the record of the link of its hop. */
  readonly link: string;
  /** The part of the length of the hop that is complete, from 0 to 1. A flat picture with a different way for the link uses it. */
  readonly part: number;
  /** This value is true for a token between two hops. */
  readonly waits: boolean;
}

/**
 * This function gives the place of a token at a time. The same time always gives the same place.
 * A token is in the picture from its first `leave` until its last `arrive`. At its last `arrive` and at each time out of this range, the result is `undefined`.
 */
export function tokenPlace(token: Pick<TokenMark, "hops">, time: number): TokenPlace | undefined {
  const { hops } = token;
  const last = hops.at(-1);
  if (last === undefined || !(time < last.arrive)) return undefined;
  const index = hops.findLastIndex((hop) => hop.leave <= time);
  const hop = hops[index];
  if (hop === undefined) return undefined;
  const span = hop.arrive - hop.leave;
  const part = span > 0 ? Math.min((time - hop.leave) / span, 1) : 1;
  const starts = pathStarts(hop.points);
  const { segment, part: along } = pathPart(starts, part * (starts.at(-1) ?? 0));
  const from = hop.points[segment];
  const to = hop.points[segment + 1];
  if (from === undefined || to === undefined) return undefined;
  const length = distance3(from, to);
  return {
    at: part === 1 ? to : pointBetween3(from, to, along),
    ahead: length > 0 ? scalePoint3(subtractPoints3(to, from), 1 / length) : { x: 0, y: 0, z: 0 },
    hop: index,
    link: hop.link,
    part,
    waits: time >= hop.arrive,
  };
}

/**
 * This function gives the times at which a token of a list leaves or arrives, each time once and from the first to the last.
 * Give them to `createScrubber` as `times`, so an arrow key goes from hop to hop.
 */
export function tokenTimes(tokens: readonly Pick<TokenMark, "hops">[]): readonly number[] {
  return changeTimes(tokens.flatMap((token) => token.hops.map(({ leave, arrive }) => ({ from: leave, to: arrive }))));
}

/** This function gives the range of time of a list of tokens, for `replayOf`. A list with no hop gives `undefined`. */
export function tokenSpan(tokens: readonly Pick<TokenMark, "hops">[]): TimeSpan | undefined {
  return spanOfTimes(tokenTimes(tokens));
}

/**
 * The codes of the faults of a token. The codes of `checkMarks` have the same meaning here.
 * - `path`: a token has no hop, a hop has fewer than 2 points, or two hops do not join.
 * - `order`: a hop arrives before it leaves, or it leaves before the hop before it arrives.
 */
export type TokenFaultCode = Exclude<ProbeCode, "grid" | "size" | "direction" | "angle"> | "path" | "order";

/** One fault of a token of a list. */
export interface TokenFault {
  readonly code: TokenFaultCode;
  /** The index of the token in the list. */
  readonly index: number;
  /** The record name of the token. */
  readonly record: string;
  /** The field with the fault, for example `hops[1].leave`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** The largest gap between two hops that is not a fault, as a part of the length of the second hop. */
const JOIN = 1e-6;

/** This function gives the faults of a list of tokens, in the sequence of the list. Use it as a gate in the tests of a producer, as `checkMarks`. */
export function checkTokens(tokens: readonly TokenMark[]): readonly TokenFault[] {
  const faults: TokenFault[] = [];
  tokens.forEach((mark, index) => {
    const fault = (code: TokenFaultCode, part: string, message: string): void => {
      faults.push({ code, index, record: mark.record, part, message });
    };
    // A token has no size, no direction and no grid, so the probe gives no fault of these codes.
    const { base, finite, point } = markProbe((code, part, message) => {
      fault(code as TokenFaultCode, part, message);
    });
    base(mark);
    if (mark.hops.length === 0) fault("path", "hops", "the token has no hop");
    mark.hops.forEach((hop, at) => {
      const name = `hops[${String(at)}]`;
      const before = mark.hops[at - 1];
      if (hop.link === "") fault("name", `${name}.link`, "the link has no record name");
      const known = hop.points.map((each, corner) => point(`${name}.points[${String(corner)}]`, each)).every(Boolean);
      const [first] = hop.points;
      const end = before?.points.at(-1);
      if (first === undefined || hop.points.length < 2) fault("path", `${name}.points`, `the hop has ${String(hop.points.length)} points, and it needs 2 or more`);
      else if (known && end !== undefined && distance3(first, end) > JOIN * Math.max(1, pathStarts(hop.points).at(-1) ?? 0)) {
        fault("path", `${name}.points[0]`, "the hop does not start at the end of the hop before it");
      }
      const leaves = finite(`${name}.leave`, hop.leave);
      const arrives = finite(`${name}.arrive`, hop.arrive);
      if (leaves && arrives && hop.arrive < hop.leave) fault("order", `${name}.arrive`, `the token arrives before it leaves: ${String(hop.arrive)} and ${String(hop.leave)}`);
      if (leaves && before !== undefined && hop.leave < before.arrive) fault("order", `${name}.leave`, `the token leaves before the hop before it arrives: ${String(hop.leave)} and ${String(before.arrive)}`);
    });
  });
  return faults;
}

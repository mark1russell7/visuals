import { distance3, type Point3 } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ARC_SHAPES, arcPoints } from "./arcs.ts";
import type { LinkMark } from "./mark.ts";
import { pathPart, pathStarts } from "./path.ts";
import { checkTokens, tokenHops, tokenLink, tokenPlace, tokenSpan, tokenTimes, type TokenLink, type TokenMark, type TokenTiming } from "./tokens.ts";

const RUNS = { seed: seedOf("marks/tokens"), numRuns: 300 } as const;
const at = (x: number, y = 0, z = 0): Point3 => ({ x, y, z });
const link = (record: string, from: Point3, to: Point3): LinkMark => ({ type: "link", record, kind: "wire", level: "ok", label: record, from: { record: `${record}:from`, at: from }, to: { record: `${record}:to`, at: to } });
const token = (links: readonly TokenLink[], timing: TokenTiming, rest: Partial<TokenMark> = {}): TokenMark => ({ type: "token", record: "packet", kind: "packet", level: "ok", label: "Packet", hops: tokenHops(links, timing), ...rest });

/** Two links: 10 units along x, then 5 units up. */
const WAY = [tokenLink(link("a", at(0), at(10))), tokenLink(link("b", at(10), at(10, 5)))];

const whole = fc.integer({ min: -20, max: 20 });
const pointArb = fc.record({ x: whole, y: whole, z: whole });
/** The arbitrary of a sound token: a chain of points cut into hops, with a speed and a wait. */
const tokenArb = fc
  .tuple(fc.array(pointArb, { minLength: 3, maxLength: 9 }), fc.integer({ min: 1, max: 3 }), whole, fc.integer({ min: 1, max: 9 }), fc.integer({ min: 0, max: 4 }))
  .map(([points, size, start, speed, wait]) => {
    const links: TokenLink[] = [];
    for (let first = 0; first < points.length - 1; first += size) links.push({ link: `link-${String(first)}`, points: points.slice(first, first + size + 1) });
    return { speed, mark: token(links, { start, speed, wait }) };
  });

describe("tokenPlace", () => {
  it("goes along each link, waits between two links, and is gone after the last link", () => {
    const packet = token(WAY, { start: 2, speed: 5, wait: 1 });
    expect(packet.hops.map(({ leave, arrive }) => [leave, arrive])).toEqual([[2, 4], [5, 6]]);
    expect(tokenPlace(packet, 1.9)).toBeUndefined();
    expect(tokenPlace(packet, 2)).toEqual({ at: at(0), ahead: at(1), hop: 0, link: "a", part: 0, waits: false });
    expect(tokenPlace(packet, 3)).toEqual({ at: at(5), ahead: at(1), hop: 0, link: "a", part: 0.5, waits: false });
    expect(tokenPlace(packet, 4.5)).toEqual({ at: at(10), ahead: at(1), hop: 0, link: "a", part: 1, waits: true });
    expect(tokenPlace(packet, 5.5)).toEqual({ at: at(10, 2.5), ahead: at(0, 1), hop: 1, link: "b", part: 0.5, waits: false });
    expect(tokenPlace(packet, 6)).toBeUndefined();
    expect(tokenPlace(packet, Number.NaN)).toBeUndefined();
  });

  it("uses the time of each hop when the page gives it", () => {
    const packet = token(WAY, { times: [{ leave: 0, arrive: 1 }, { leave: 1, arrive: 9 }] });
    expect(tokenPlace(packet, 0.5)?.at).toEqual(at(5));
    expect(tokenPlace(packet, 5)?.at).toEqual(at(10, 2.5));
  });

  it("goes back along a link, and stays on the arc of a link", () => {
    const wire = link("a", at(0), at(10));
    expect(tokenPlace(token([tokenLink(wire, { back: true })], { start: 0, speed: 10 }), 0.25)?.at).toEqual(at(7.5));
    const arc = tokenLink(wire, { arc: "solid" });
    expect(arc.points).toEqual(arcPoints(at(0), at(10), {}, ARC_SHAPES.solid.lift));
    const middle = tokenPlace(token([arc], { times: [{ leave: 0, arrive: 1 }] }), 0.5);
    expect(middle?.at.x).toBeCloseTo(5);
    expect(middle?.at.y).toBeGreaterThan(1);
  });

  it("moves at its speed with no jump, and stays on its way", () => {
    fc.assert(
      fc.property(tokenArb, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 0.5, noNaN: true }), ({ mark, speed }, share, step) => {
        const span = tokenSpan([mark]);
        if (span === undefined || !(span.to > span.from)) return;
        const time = span.from + share * (span.to - span.from);
        const [one, two] = [tokenPlace(mark, time), tokenPlace(mark, time + step)];
        // At the end of the range the token is gone.
        if (one === undefined || two === undefined) return;
        expect(distance3(one.at, two.at)).toBeLessThanOrEqual(speed * step + 1e-6);
        expect(tokenPlace(mark, time)).toEqual(one);
        const points = mark.hops[one.hop]?.points ?? [];
        const away = points.slice(1).map((to, index) => {
          const from = points[index] ?? to;
          return distance3(from, one.at) + distance3(one.at, to) - distance3(from, to);
        });
        expect(Math.min(...away)).toBeLessThan(1e-6);
      }),
      RUNS,
    );
  });

  it("gives a place for a hop with no length", () => {
    const still = token([{ link: "a", points: [at(1), at(1)] }], { times: [{ leave: 0, arrive: 2 }] });
    expect(tokenPlace(still, 1)).toMatchObject({ at: at(1), ahead: at(0), part: 0.5 });
  });
});

describe("the path of a token", () => {
  it("finds the segment of each distance", () => {
    const starts = pathStarts([at(0), at(4), at(4, 3)]);
    expect(starts).toEqual([0, 4, 7]);
    expect(pathPart(starts, 1)).toEqual({ segment: 0, part: 0.25 });
    expect(pathPart(starts, 5.5)).toEqual({ segment: 1, part: 0.5 });
  });
});

describe("tokenHops", () => {
  it("refuses a speed that is not more than 0, and a wrong count of times", () => {
    for (const speed of [0, -1, Number.NaN]) expect(() => tokenHops(WAY, { start: 0, speed })).toThrow(RangeError);
    expect(() => tokenHops(WAY, { times: [{ leave: 0, arrive: 1 }] })).toThrow("A token with 2 links has 1 times.");
  });
});

describe("tokenTimes and tokenSpan", () => {
  it("give each time once, and the range of the times", () => {
    const tokens = [token(WAY, { start: 2, speed: 5, wait: 1 }), token(WAY, { start: 4, speed: 5 })];
    expect(tokenTimes(tokens)).toEqual([2, 4, 5, 6, 7]);
    expect(tokenSpan(tokens)).toEqual({ from: 2, to: 7 });
    expect(tokenSpan([])).toBeUndefined();
  });
});

describe("checkTokens", () => {
  it("gives no fault for a sound token", () => {
    fc.assert(
      fc.property(tokenArb, ({ mark }) => {
        expect(checkTokens([mark])).toEqual([]);
      }),
      RUNS,
    );
  });

  const [first, second] = tokenHops(WAY, { start: 0, speed: 5 });
  if (first === undefined || second === undefined) throw new Error("The way has two hops.");
  it.each([
    ["path", "hops", []],
    ["path", "hops[0].points", [{ ...first, points: [at(0)] }]],
    ["path", "hops[1].points[0]", [first, { ...second, points: [at(11), at(12)] }]],
    ["order", "hops[0].arrive", [{ ...first, arrive: -1 }]],
    ["order", "hops[1].leave", [first, { ...second, leave: 1 }]],
    ["number", "hops[0].leave", [{ ...first, leave: Number.NaN }]],
    ["number", "hops[0].points[0]", [{ ...first, points: [at(Number.NaN), at(1)] }]],
    ["name", "hops[0].link", [{ ...first, link: "" }]],
  ] as const)("gives the fault %s of %s", (code, part, hops) => {
    const faults = checkTokens([token(WAY, { start: 0, speed: 5 }), token([], { start: 0, speed: 1 }, { hops })]);
    expect(faults.map((fault) => [fault.code, fault.index, fault.record])).toEqual([[code, 1, "packet"]]);
    expect(faults[0]?.part.startsWith(part)).toBe(true);
  });
});

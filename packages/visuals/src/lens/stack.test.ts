import { quantity } from "@mark1russell7/quantity";
import { describe, expect, it } from "vitest";
import { checkCapacity } from "../capacity/check.ts";
import { blockFill } from "../capacity/model.ts";
import { checkMarks } from "../marks/check.ts";
import { tokenPlace } from "../marks/tokens.ts";
import { checkLensStack, faultAt, lensBlocks, lensCuts, lensLabels, lensPlanes, lensSigns, lensToken, lensWires, type LensStack } from "./stack.ts";
import { LANES, STACK } from "./sample.ts";

const FAULT = { label: "The wire is out", start: quantity(1, "s"), end: quantity(8, "s") };
const block = (time: number, record: string, options = {}) => lensBlocks(STACK, LANES, time, options).find((one) => one.record === record)!;

describe("the check of a stack", () => {
  it("accepts a correct stack", () => {
    expect(checkLensStack(STACK)).toEqual([]);
  });

  it("finds each second name and each unknown name", () => {
    const bad: LensStack = {
      hosts: [{ id: "client", label: "Client" }, { id: "client", label: "Client" }, { id: "server", label: "Server", levels: ["link", "wifi"] }],
      levels: STACK.levels,
      lanes: { app: { host: "nobody", level: "app" }, tcp: { host: "server", level: "tcp" }, link: { host: "client", level: "none" } },
      wires: [{ id: "w", label: "w", from: { host: "client", level: "link" }, to: { host: "server", level: "app" } }],
    };
    expect(checkLensStack(bad).map(({ code, part }) => `${code} ${part}`)).toEqual([
      "twice hosts[1].id",
      "unknown hosts[2].levels[1]",
      "unknown lanes.app.host",
      "unknown lanes.tcp.level",
      "unknown lanes.link.level",
      "unknown wires[0].to.level",
    ]);
  });
});

describe("the planes of a stack", () => {
  it("has a plane for each level of each host, with the first level at the bottom and the hosts side by side", () => {
    const planes = lensPlanes(STACK);
    expect(planes.map(({ record }) => record)).toEqual(["client/link", "client/ip", "client/tcp", "client/app", "server/link", "server/tcp", "server/app"]);
    const at = (record: string) => planes.find((plane) => plane.record === record)!.center;
    expect(at("client/link").x).toBe(-at("server/link").x);
    // The levels of two hosts have the same heights, also when one host does not have each level.
    expect(at("client/tcp").y).toBe(at("server/tcp").y);
    expect(at("client/app").y).toBeGreaterThan(at("client/tcp").y);
  });

  it("puts two lanes of one plane side by side, and shows a plane with no lane", () => {
    const blocks = lensBlocks(STACK, LANES, 0);
    expect(checkCapacity(blocks)).toEqual([]);
    expect(blocks.map(({ record, kind }) => `${record} ${kind}`)).toEqual(["link lane", "client/ip empty", "tcp lane", "route lane", "app lane", "server/link empty", "server/tcp empty", "peer lane"]);
    const [tcp, route] = [block(0, "tcp"), block(0, "route")];
    expect(route.frame.at.z - tcp.frame.at.z).toBeGreaterThanOrEqual((route.width + tcp.width) / 2);
    expect(tcp.frame.at.y).toBe(route.frame.at.y);
  });

  it("fills the plane of a lane to its band, then through its band, and then it is full", () => {
    const parts = (time: number) => (({ used, held, level }) => ({ used, held, level }))(block(time, "tcp"));
    expect([5, 15, 20].map(parts)).toEqual([
      { used: 0, held: 0.5, level: "unknown" },
      { used: 0.5, held: 0.5, level: "near" },
      { used: 1, held: 0, level: "ok" },
    ]);
    expect(blockFill(block(15, "tcp"))).toMatchObject({ free: 0 });
    expect(block(5, "tcp", { place: (time: number) => time ** 2 }).held).toBe(0.25);
    expect(block(99, "peer")).toMatchObject({ used: 0, held: 0, level: "over" });
  });

  it("gives a wire between two levels, and the sign of its fault in the middle", () => {
    const [wire] = lensWires(STACK);
    expect(checkMarks([wire!, ...lensCuts(STACK, FAULT), ...lensSigns(STACK, LANES)])).toEqual([]);
    expect(wire?.from.record).toBe("client/link");
    expect(lensCuts(STACK, FAULT)[0]?.frame.at.x).toBeCloseTo(0, 9);
    expect(lensCuts({ ...STACK, wires: STACK.wires.map((one) => ({ ...one, cut: false })) }, FAULT)).toEqual([]);
    expect([0, 1, 7.9, 8].map((time) => faultAt(FAULT, time))).toEqual([false, true, true, false]);
    expect(faultAt({ label: "stays", end: null }, 1e9)).toBe(true);
    expect(() => lensWires({ ...STACK, wires: [{ id: "x", label: "x", from: { host: "a", level: "b" }, to: { host: "client", level: "link" } }] })).toThrow(RangeError);
  });
});

describe("the names of a stack", () => {
  it("has each host above its planes, and each level one time at the left", () => {
    const labels = lensLabels(STACK);
    expect(labels.map(({ text, record }) => [text, record])).toEqual([["Client", "app"], ["Server", "peer"], ["Link", "link"], ["IP", "client/ip"], ["TCP", "route"], ["Program", "app"]]);
    const left = Math.min(...lensPlanes(STACK).map(({ center }) => center.x)) - 3;
    expect(labels.filter(({ kind }) => kind === "level").every(({ at }) => at.x < left)).toBe(true);
  });
});

describe("a request on its way through a stack", () => {
  const stops = [
    { host: "client", level: "app", at: quantity(0, "s") },
    { host: "client", level: "link", at: quantity(1, "s") },
    { host: "server", level: "link", at: quantity(3, "s") },
  ];

  it("is at each stop at its time", () => {
    const token = lensToken(STACK, { record: "request", label: "the request", stops });
    const door = (record: string) => lensPlanes(STACK).find((plane) => plane.record === record)!.center;
    expect(tokenPlace(token, 0)?.at.y).toBeCloseTo(door("client/app").y, 9);
    expect(tokenPlace(token, 1)?.at.y).toBeCloseTo(door("client/link").y, 9);
    expect(tokenPlace(token, 2.999)?.at.x).toBeCloseTo(door("server/link").x, 1);
  });

  it("ends in the middle of the wire that a fault cuts", () => {
    const token = lensToken(STACK, { record: "request", label: "the request", stops, lost: true });
    expect(tokenPlace(token, 2.999)?.at.x).toBeCloseTo(0, 1);
  });
});

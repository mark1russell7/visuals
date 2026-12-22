import { describe, expect, it } from "vitest";
import { DEFAULT_LINES, LINE_CURVES, LINE_ROUTERS, lineRouter, readLines } from "./lines.ts";

describe("the catalog of the lines", () => {
  it("offers each router one time, with a text", () => {
    expect(new Set(LINE_ROUTERS.map(({ name }) => name)).size).toBe(LINE_ROUTERS.length);
    expect(LINE_ROUTERS.filter(({ describe: text }) => text.trim() === "")).toEqual([]);
    // The built-in routers and the opt-in routers are in one list.
    expect(LINE_ROUTERS.map(({ name }) => name)).toEqual(expect.arrayContaining(["corners", "shared", "tight", "portfolio"]));
  });

  it("has the default strategy", () => {
    expect(LINE_ROUTERS.some(({ name }) => name === DEFAULT_LINES.router)).toBe(true);
    expect(LINE_CURVES).toContain(DEFAULT_LINES.curve);
  });

  it("gives the router of each name, and the first router for a name that it does not have", () => {
    for (const { name } of LINE_ROUTERS) expect(lineRouter(name).name).toBe(name);
    expect(lineRouter("not a router").name).toBe(LINE_ROUTERS[0]?.name);
  });
});

describe("readLines", () => {
  it("keeps a strategy of the catalog", () => {
    expect(readLines("tight", "clothoid")).toEqual({ router: "tight", curve: "clothoid" });
  });

  it("gives the other strategy for each value that is not in the catalog", () => {
    expect(readLines("gone", 3)).toEqual(DEFAULT_LINES);
    expect(readLines(undefined, "arc", { router: "corners", curve: "spline" })).toEqual({ router: "corners", curve: "arc" });
    expect(readLines("tight", null, { router: "corners", curve: "spline" })).toEqual({ router: "tight", curve: "spline" });
  });
});

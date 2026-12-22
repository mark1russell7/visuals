import { checkLanes, laneOver, laneStack, lanesTable, lanesText } from "@mark1russell7/visuals/charts/lanes";
import { describe, expect, it } from "vitest";
import { LANES_CLOCK, LANES_SAMPLES, clockText, lanesAt } from "./lanes-sample.ts";

/** Each present of the clock of the page. */
const TIMES = Array.from({ length: (LANES_CLOCK.to - LANES_CLOCK.from) / LANES_CLOCK.step + 1 }, (_, at) => LANES_CLOCK.from + at * LANES_CLOCK.step);

describe("the clock of the lanes", () => {
  it("gives the text of a minute after 9:00", () => {
    expect(clockText(0)).toBe("9:00");
    expect(clockText(65)).toBe("10:05");
    expect(clockText(120)).toBe("11:00");
  });

  it("starts at a present that is a stop of the slider", () => {
    expect(TIMES).toContain(LANES_CLOCK.start);
    expect(TIMES[TIMES.length - 1]).toBe(LANES_CLOCK.to);
  });
});

/** The samples of the build host. */
const HOSTS = LANES_SAMPLES.filter((sample) => sample.id !== "pool");

describe("the samples of the lanes", () => {
  it("have no fault at each present", () => {
    for (const sample of LANES_SAMPLES) for (const now of TIMES) expect(checkLanes(lanesAt(sample, now))).toEqual([]);
  });

  it("have one name each, and a title", () => {
    expect(new Set(LANES_SAMPLES.map((sample) => sample.id)).size).toBe(LANES_SAMPLES.length);
    for (const sample of LANES_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with the memory of one host: two jobs run, and three jobs are planned", () => {
    const memory = LANES_SAMPLES[0];
    expect(memory?.id).toBe("memory");
    if (memory === undefined) return;
    expect(lanesText(lanesAt(memory, LANES_CLOCK.start), memory.format)).toBe("Memory: 12 GB of 16 GB now. 2 running. 3 planned.");
  });

  it("have a plan that does not fit for 10 minutes, in each lane", () => {
    for (const sample of HOSTS) for (const lane of sample.lanes.lanes) expect(laneOver(lane)).toEqual([{ from: 85, to: 95 }]);
  });

  it("have a bar above the line of the capacity only while the plan does not fit", () => {
    for (const sample of HOSTS) {
      for (const lane of sample.lanes.lanes) {
        const bases = laneStack(lane.bars);
        const above = lane.bars.filter((bar, at) => (bases[at] ?? 0) + (bar.size ?? 1) > (lane.capacity ?? Infinity));
        expect(above.map((bar) => bar.name)).toEqual(["Deploy web"]);
        for (const bar of above) expect(laneOver(lane)).toContainEqual({ from: bar.start, to: bar.end });
      }
    }
  });

  it("keep each bar at its place while the present moves", () => {
    for (const sample of HOSTS) {
      const stacks = TIMES.map((now) => lanesAt(sample, now).lanes.map((lane) => laneStack(lane.bars)));
      for (const stack of stacks) expect(stack).toEqual(stacks[0]);
    }
  });

  it("have a sample with two lanes, and each lane has its own unit", () => {
    const host = LANES_SAMPLES.find((sample) => sample.id === "host");
    expect(host?.lanes.lanes.map((lane) => lane.name)).toEqual(["Memory", "Processors"]);
    if (host === undefined) return;
    expect(lanesText(lanesAt(host, LANES_CLOCK.start), host.format)).toBe("Memory: 12 GB of 16 GB now. 2 running. 3 planned. Processors: 6 of 8 now. 2 running. 3 planned.");
  });

  it("give a table with one row for each bar, and the texts of the clock", () => {
    for (const sample of HOSTS) {
      const table = lanesTable(lanesAt(sample, LANES_CLOCK.start), sample.format);
      expect(table.head).toEqual(["Lane", "Bar", "Group", "Start", "End", "Size", "State"]);
      expect(table.rows).toHaveLength(sample.lanes.lanes.length * 8);
      expect(table.rows[5]).toEqual(["Memory", "Build docs", "Build", "10:10", "10:45", "6 GB", "Planned"]);
    }
  });

  it("have a pool with nine kinds, a used part for each job, a marker and a capacity that changes", () => {
    const pool = LANES_SAMPLES.find((sample) => sample.id === "pool");
    if (pool === undefined) throw new Error("no pool");
    expect(pool.lanes.groups).toHaveLength(9);
    expect(new Set(pool.lanes.lanes[0]?.bars.map((bar) => bar.group)).size).toBe(9);
    for (const bar of pool.lanes.lanes[0]?.bars ?? []) expect(bar.used).toBeLessThanOrEqual(bar.size ?? 1);
    expect(lanesText(lanesAt(pool, LANES_CLOCK.start), pool.format)).toBe("Workers: 8 of 10 now. 3 running. 3 planned. Release: 10:35.");
    expect(lanesTable(lanesAt(pool, LANES_CLOCK.start), pool.format).rows[4]).toEqual(["Workers", "Browser 9:40", "Browser", "9:40", "10:25", "4", "2.5", "Running"]);
    expect(pool.lanes.lanes.flatMap(laneOver)).toEqual([]);
  });
});

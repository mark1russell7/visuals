import { checkBars } from "@mark1russell7/visuals/charts/bars";
import { checkLanes, lanesOfSpans } from "@mark1russell7/visuals/charts/lanes";
import { checkLine } from "@mark1russell7/visuals/charts/line";
import { tableOf } from "@mark1russell7/visuals/charts/table";
import { rowsInWindow, shapeTimes, timelineSet } from "@mark1russell7/visuals/charts/timeline";
import { describe, expect, it } from "vitest";
import { WINDOW_JOBS, WINDOW_LANES, WINDOW_LINE, WINDOW_MEMORY, WINDOW_STATES, hoursOfStates, rowsOfJobs, windowText } from "./timeline-sample.ts";

const HOUR = 3_600_000;
const at = (day: number, hour: number): number => Date.UTC(2026, 11, day, hour);

describe("the sample of the timeline", () => {
  it("has no fault in each viewer, and each job has its own name", () => {
    expect(timelineSet(WINDOW_LANES).faults).toEqual([]);
    expect(checkLanes(lanesOfSpans(WINDOW_LANES, { series: WINDOW_STATES }).lanes)).toEqual([]);
    expect(checkLine(WINDOW_LINE)).toEqual([]);
    expect(checkBars(hoursOfStates(WINDOW_JOBS, undefined))).toEqual([]);
    expect(tableOf("table", rowsOfJobs(WINDOW_JOBS)).faults).toEqual([]);
    expect(new Set(WINDOW_JOBS.map((job) => job.id)).size).toBe(WINDOW_JOBS.length);
    expect(new Set(WINDOW_JOBS.map((job) => job.state))).toEqual(new Set(WINDOW_STATES));
  });

  it("does one job at a time on each machine, in less memory than the machines have", () => {
    for (const machine of new Set(WINDOW_JOBS.map((job) => job.machine))) {
      const jobs = WINDOW_JOBS.filter((job) => job.machine === machine);
      jobs.slice(1).forEach((job, index) => expect(job.start).toBeGreaterThanOrEqual(jobs[index]!.end));
    }
    expect(Math.max(...WINDOW_LINE.points.map((point) => point.value))).toBeLessThanOrEqual(WINDOW_MEMORY);
  });

  it("counts only the hours of a job that are in the window", () => {
    const window = { from: at(5, 0), to: at(5, 12) };
    const { jobs } = rowsInWindow({ jobs: WINDOW_JOBS }, window, { part: "jobs", start: "start", end: "end" });
    const total = jobs.reduce((sum, job) => sum + Math.min(job.end, window.to) - Math.max(job.start, window.from), 0) / HOUR;
    const { items } = hoursOfStates(jobs, window);
    expect(items.map((item) => item.name)).toEqual(WINDOW_STATES);
    expect(items.reduce((sum, item) => sum + item.value, 0)).toBe(total);
    expect(rowsInWindow(WINDOW_LANES, window, shapeTimes("lanes")).spans).toHaveLength(jobs.length);
  });

  it("tells the count of the jobs in the window", () => {
    expect(windowText(WINDOW_JOBS)).toBe("All 24 jobs, 3 failed.");
    expect(windowText(WINDOW_JOBS.slice(0, 2))).toBe("2 of 24 jobs, none failed.");
  });
});

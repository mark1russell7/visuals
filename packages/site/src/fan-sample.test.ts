import { checkFan, fanLinePicture, fanPicture, fanTable } from "@mark1russell7/visuals/charts";
import { describe, expect, it } from "vitest";
import { FAN_SAMPLES } from "./fan-sample.ts";

describe("the samples of the fan", () => {
  it("have no fault", () => {
    for (const sample of FAN_SAMPLES) expect(checkFan(sample.fan)).toEqual([]);
  });

  it("have one name each, and a title", () => {
    expect(new Set(FAN_SAMPLES.map((sample) => sample.id)).size).toBe(FAN_SAMPLES.length);
    for (const sample of FAN_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with a queue of 31 steps, whose line ends before the last step", () => {
    const queue = FAN_SAMPLES[0];
    expect(queue?.id).toBe("queue");
    expect(queue?.fan.steps).toHaveLength(31);
    expect(queue?.fan.lines?.[0]?.points).toHaveLength(19);
    // A queue has no count below zero, and the forecast has no spread at its start.
    expect(Math.min(...(queue?.fan.steps.flatMap((step) => step.values) ?? []))).toBe(0);
    expect(new Set(queue?.fan.steps[0]?.values)).toEqual(new Set([14]));
  });

  it("give the queue a real path to the last step, with one later point for each step after the present", () => {
    const queue = FAN_SAMPLES[0];
    expect(queue).toBeDefined();
    if (queue === undefined) return;
    expect(queue.later.map((point) => point.x)).toEqual([19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    const line = queue.fan.lines?.[0];
    expect(line).toBeDefined();
    if (line === undefined) return;
    const path = [...line.points, ...queue.later];
    // A real queue has a whole count of jobs, and no count below zero.
    for (const point of path) expect(Number.isInteger(point.y) && point.y >= 0).toBe(true);
    expect(checkFan({ ...queue.fan, lines: [{ ...line, points: path }] })).toEqual([]);
  });

  it("keep the two axes of the queue for each present, so the chart draws only the real path again", () => {
    const queue = FAN_SAMPLES[0];
    const line = queue?.fan.lines?.[0];
    expect(line).toBeDefined();
    if (queue === undefined || line === undefined) return;
    const path = [...line.points, ...queue.later];
    // The look of a count on the page: the value 0, no tick below 0 and whole ticks.
    const options = { zero: queue.zero, floor: 0, whole: queue.count };
    for (const size of [
      { width: 320, height: 200 },
      { width: 600, height: 240 },
      { width: 1100, height: 320 },
    ]) {
      const picture = fanPicture(queue.fan, size, options);
      expect(picture.y.min).toBe(0);
      for (const tick of picture.yTicks) expect(Number.isInteger(tick.value)).toBe(true);
      for (let count = 1; count <= path.length; count++) {
        const next = fanLinePicture(picture, { ...queue.fan, lines: [{ ...line, points: path.slice(0, count) }] }, options);
        expect(next?.lines).toHaveLength(1);
        expect(next?.bands).toBe(picture.bands);
      }
    }
  });

  it("have no real path and no later point in the sample of the two plans", () => {
    const plans = FAN_SAMPLES.find((sample) => sample.id === "plans");
    expect(plans?.fan.lines).toBeUndefined();
    expect(plans?.later).toEqual([]);
    expect(plans?.count).toBe(false);
  });

  it("have a sample with values on the two sides of zero, so its picture has the line of zero", () => {
    const plans = FAN_SAMPLES.find((sample) => sample.id === "plans");
    expect(plans).toBeDefined();
    if (plans === undefined) return;
    expect(fanPicture(plans.fan, { width: 600, height: 240 }).zero).toBeDefined();
  });

  it("give a table with short texts, so the table is not wider than a phone", () => {
    for (const sample of FAN_SAMPLES) {
      const table = fanTable(sample.fan, sample.format);
      expect(table.head.length).toBeLessThanOrEqual(7);
      for (const row of table.rows) for (const text of row) expect(text.length).toBeLessThanOrEqual(7);
    }
  });
});

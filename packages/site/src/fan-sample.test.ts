import { checkFan, fanPicture, fanTable } from "@mark1russell7/visuals/charts";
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

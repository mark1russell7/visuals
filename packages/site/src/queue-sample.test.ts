import { checkQueue, queueRuns, queueTable, queueText } from "@mark1russell7/visuals/charts/queue";
import { describe, expect, it } from "vitest";
import { QUEUE_AGING, QUEUE_CLOCK, QUEUE_SAMPLES, laterText, queueAt } from "./queue-sample.ts";

/** Each time of the slider of the page. */
const TIMES = Array.from({ length: (QUEUE_CLOCK.to - QUEUE_CLOCK.from) / QUEUE_CLOCK.step + 1 }, (_, at) => QUEUE_CLOCK.from + at * QUEUE_CLOCK.step);

/** This function gives a sample by its name. */
const sampleOf = (id: string): (typeof QUEUE_SAMPLES)[number] => {
  const sample = QUEUE_SAMPLES.find((item) => item.id === id);
  if (sample === undefined) throw new Error(`The page has no sample ${id}.`);
  return sample;
};

describe("the slider of the queue", () => {
  it("gives the text of the minutes after the first picture", () => {
    expect(laterText(0)).toBe("+0 min");
    expect(laterText(15)).toBe("+15 min");
  });

  it("ends at a stop of the slider", () => {
    expect(TIMES[0]).toBe(0);
    expect(TIMES[TIMES.length - 1]).toBe(QUEUE_CLOCK.to);
  });
});

describe("the samples of the queue", () => {
  it("have no fault at each time", () => {
    for (const sample of QUEUE_SAMPLES) for (const later of TIMES) expect(checkQueue(queueAt(sample, later))).toEqual([]);
  });

  it("have one name each, and a title", () => {
    expect(new Set(QUEUE_SAMPLES.map((sample) => sample.id)).size).toBe(QUEUE_SAMPLES.length);
    for (const sample of QUEUE_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with one line of 20 jobs, and 3 of them are aged", () => {
    const line = sampleOf("line");
    expect(QUEUE_SAMPLES[0]).toBe(line);
    expect(queueText(queueAt(line, 0), line.format)).toBe("20 waiting. Longest wait 12 min. 3 aged.");
    expect(queueText(queueAt(line, 5), line.format)).toBe("20 waiting. Longest wait 17 min. 10 aged.");
  });

  it("have a sample with three levels, and a job goes up one level after each aging time", () => {
    const levels = sampleOf("levels");
    expect(queueText(queueAt(levels, 0), levels.format)).toBe("20 waiting. Longest wait 12 min. 3 aged. L0 quick · 8. L1 short · 9. L2 batch · 3.");
    expect(queueText(queueAt(levels, 5), levels.format)).toBe("20 waiting. Longest wait 17 min. 10 aged. L0 quick · 11. L1 short · 7. L2 batch · 2.");
    // After two aging times, each job is in the lowest level.
    expect(queueRuns(queueAt(levels, 2 * QUEUE_AGING))).toEqual([{ level: 0, from: 0, count: 20 }]);
  });

  it("keep the order of arrival in each level", () => {
    const levels = sampleOf("levels");
    const line = queueAt(sampleOf("line"), 0).items.map((item) => item.name);
    for (const later of TIMES) {
      const queue = queueAt(levels, later);
      for (const run of queueRuns(queue)) {
        const names = queue.items.slice(run.from, run.from + run.count).map((item) => item.name);
        const arrivals = names.map((name) => line.indexOf(name));
        expect(arrivals).toEqual([...arrivals].sort((a, b) => a - b));
      }
    }
  });

  it("give a table with one row for each job, with the units of the page", () => {
    const line = sampleOf("line");
    const table = queueTable(queueAt(line, 0), line.format);
    expect(table.head).toEqual(["Place", "Item", "Group", "Size", "Wait", "State"]);
    expect(table.rows).toHaveLength(20);
    expect(table.rows[0]).toEqual(["1", "Build api", "Build", "8 GB", "12 min", "Aged"]);
    const levels = sampleOf("levels");
    expect(queueTable(queueAt(levels, 0), levels.format).rows[0]).toEqual(["1", "Test api", "Test", "L0 quick", "2 GB", "11 min", "Aged"]);
  });
});

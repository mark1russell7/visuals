import { CAPACITY_TYPES, beltPlaces, capacityText, checkCapacity, drawPart, type BeltMark } from "@mark1russell7/visuals/capacity";
import { checkMarks, checkParts, partPorts } from "@mark1russell7/visuals/marks";
import { describe, expect, it } from "vitest";
import { CAPACITY_LINKS, CAPACITY_MARKS, CAPACITY_TIMES, NEST_MARKS, NEST_PARENTS, STAGE_MARKS, SWITCH } from "./capacity-sample.ts";

describe("the sample of the capacity demo", () => {
  it("has one mark of each type, and no mark has a fault", () => {
    expect(CAPACITY_MARKS.map((mark) => mark.type).toSorted()).toEqual(CAPACITY_TYPES.toSorted());
    expect(checkCapacity([...STAGE_MARKS, ...NEST_MARKS])).toEqual([]);
    expect(checkParts([SWITCH])).toEqual([]);
    expect(checkMarks([...CAPACITY_LINKS, ...partPorts(SWITCH)])).toEqual([]);
  });

  it("gives each record of the picture its own name", () => {
    const records = [...STAGE_MARKS, ...NEST_MARKS, ...CAPACITY_LINKS, ...partPorts(SWITCH)].map((mark) => mark.record);
    expect(new Set(records).size).toBe(records.length);
    // Each box has a name for a person, and not its record name.
    for (const mark of NEST_MARKS) expect(mark.label).not.toBe(mark.record);
    expect([...NEST_PARENTS.values()].filter((parent) => parent === undefined)).toHaveLength(1);
  });

  it("gives a line of text with its values for each flat picture", () => {
    const { start: time } = CAPACITY_TIMES;
    const colors = { sky: "#fff", ground: "#888", levels: { unknown: "#111", ok: "#222", near: "#333", over: "#444" }, held: "#555", free: "#666", track: "#777", halo: "#fff", accent: "#000", field: [] };
    const lines = [...CAPACITY_MARKS.map((mark) => capacityText(mark, { time }).line), drawPart(SWITCH, colors).line];
    expect(lines).toContain("Memory: 28 GB used, 12 GB held, 24 GB free of 64 GB. OK.");
    for (const line of lines) expect(line).toMatch(/^[^:]+: .+\.$/);
  });

  it("has a job on the belt at each time", () => {
    const belt = CAPACITY_MARKS.find((mark): mark is BeltMark => mark.type === "belt");
    if (belt === undefined) throw new Error("the sample has no belt");
    for (let time = CAPACITY_TIMES.from; time <= CAPACITY_TIMES.to; time += 0.5) expect(beltPlaces(belt, time).length).toBeGreaterThan(0);
  });
});

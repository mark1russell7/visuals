import { distance3, inverseTransform3, rotationAbout, transformPoint3, type Transform3 } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkCapacity } from "./check.ts";
import { CAPACITY_TYPES, slotStates, transformCapacity, type BeltItem, type BeltMark, type BlockMark, type CapacityMark } from "./mark.ts";
import {
  DIAL_START,
  DIAL_SWEEP,
  PULSE_RATE_MOST,
  PULSE_TIME,
  beamPoint,
  beamPulses,
  beltCounts,
  beltLeave,
  beltPlaces,
  beltPoint,
  beltTrack,
  blockFill,
  blockParts,
  dialAngle,
  dialPoint,
  slotCenter,
  slotCounts,
  slotRows,
} from "./model.ts";
import { BEAM, BELT, BLOCK, DIAL, SAMPLE_CAPACITY, SLOTS } from "./sample.ts";
import { capacityHull, solidCorners } from "./solids.ts";

const positive = uniformDouble({ min: 0.01, max: 1000 });
const amount = uniformDouble({ min: 0, max: 1000 });

/** Blocks with each size and each fill, also with more in them than their capacity. */
const blocks: fc.Arbitrary<BlockMark> = fc.record({ height: positive, capacity: positive, used: amount, held: amount }).map((sizes) => ({ ...BLOCK, ...sizes }));

/** Belts with a path of 2 to 6 points and with items in the sequence of their times. */
const belts: fc.Arbitrary<BeltMark> = fc
  .record({
    xs: fc.array(uniformDouble({ min: 0.1, max: 10 }), { minLength: 1, maxLength: 5 }),
    speed: uniformDouble({ min: 0.05, max: 20 }),
    enters: fc.array(uniformDouble({ min: -100, max: 100 }), { maxLength: 40 }),
  })
  .map(({ xs, speed, enters }) => {
    let x = 0;
    const path = [0, ...xs].map((step, index) => ({ at: { x: (x += step), y: 0, z: index % 2 }, out: { x: 0, y: 1, z: 0 } }));
    const items = [...enters].sort((a, b) => a - b).map((enter, index): BeltItem => ({ id: `item-${String(index)}`, enter }));
    return { ...BELT, path, speed, items };
  });

const times = uniformDouble({ min: -150, max: 300 });

describe("the marks of capacity", () => {
  it("has one sample of each type, with no fault, and each goes through JSON with no change", () => {
    expect(SAMPLE_CAPACITY.map((mark) => mark.type)).toEqual([...CAPACITY_TYPES]);
    expect(checkCapacity(SAMPLE_CAPACITY)).toEqual([]);
    expect(JSON.parse(JSON.stringify(SAMPLE_CAPACITY)) as CapacityMark[]).toEqual(SAMPLE_CAPACITY);
  });

  it("makes the states of a grid from counts, with the used cells first", () => {
    expect(slotStates({ total: 4, used: 1, held: 2 })).toEqual(["used", "held", "held", "free"]);
    expect(slotStates({ total: 2, used: 3, held: 2 })).toEqual(["used", "used"]);
    expect(slotStates({ total: 2, used: 0 })).toEqual(["free", "free"]);
  });

  it("moves each corner of the space of a mark as the transform moves a point, and the inverse gives the first marks again", () => {
    const transform: Transform3 = { position: { x: 3, y: -2, z: 7 }, rotation: rotationAbout({ x: 0.6, y: 0, z: 0.8 }, 1.1) };
    const moved = transformCapacity(SAMPLE_CAPACITY, transform);
    expect(checkCapacity(moved)).toEqual([]);
    for (const [index, mark] of moved.entries()) {
      // The section of a beam turns with the y axis of the stage, so its corners have no test here.
      if (mark.type === "beam") continue;
      const first = SAMPLE_CAPACITY[index];
      const wanted = first === undefined ? [] : capacityHull(first).flatMap(solidCorners).map((corner) => transformPoint3(transform, corner));
      const found = capacityHull(mark).flatMap(solidCorners);
      expect(found).toHaveLength(wanted.length);
      found.forEach((corner, at) => expect(distance3(corner, wanted[at] ?? { x: NaN, y: 0, z: 0 })).toBeLessThan(1e-9));
    }
    const back = transformCapacity(moved, inverseTransform3(transform));
    const beam = back[4];
    if (beam?.type !== "beam") throw new Error("the fifth sample is a beam");
    expect(distance3(beam.to.at, BEAM.to.at)).toBeLessThan(1e-9);
  });
});

describe("the block", () => {
  it("has the parts used, held and free, in this sequence from the base", () => {
    expect(blockFill(BLOCK)).toEqual({ used: 12, held: 4, free: 16, whole: 32, excess: 0 });
    expect(blockParts(BLOCK)).toEqual([
      { state: "used", amount: 12, from: 0, to: 0.75 },
      { state: "held", amount: 4, from: 0.75, to: 1 },
      { state: "free", amount: 16, from: 1, to: 2 },
    ]);
  });

  it("has no part for an amount of 0, and no gap with one part", () => {
    expect(blockParts({ ...BLOCK, used: 0, held: 0 }, 0.1)).toEqual([{ state: "free", amount: 32, from: 0, to: 2 }]);
    expect(blockParts({ ...BLOCK, used: 32, held: 0 }, 0.1)).toEqual([{ state: "used", amount: 32, from: 0, to: 2 }]);
    expect(blockParts({ ...BLOCK, used: 0, held: 0, capacity: 0 })).toEqual([]);
  });

  it("tells the amount above its capacity, and its parts then fill the block with no free part", () => {
    const full: BlockMark = { ...BLOCK, used: 30, held: 10 };
    expect(blockFill(full)).toEqual({ used: 30, held: 10, free: 0, whole: 40, excess: 8 });
    expect(blockParts(full).map((part) => part.state)).toEqual(["used", "held"]);
    expect(blockParts(full).at(-1)?.to).toBe(2);
  });

  it("has amounts with the sum of the whole, and parts and gaps with the sum of the height", () => {
    fc.assert(
      fc.property(blocks, uniformDouble({ min: 0, max: 5 }), (mark, gap) => {
        const fill = blockFill(mark);
        expect(Math.abs(fill.used + fill.held + fill.free - Math.max(mark.capacity, mark.used + mark.held))).toBeLessThan(1e-9);
        const parts = blockParts(mark, gap);
        expect(parts[0]?.from).toBe(0);
        expect(parts.at(-1)?.to).toBe(mark.height);
        const gaps = parts.slice(1).map((part, index) => part.from - (parts[index]?.to ?? NaN));
        const lengths = parts.map((part) => part.to - part.from);
        const sum = [...lengths, ...gaps].reduce((total, each) => total + each, 0);
        expect(Math.abs(sum - mark.height)).toBeLessThan(1e-9 * mark.height);
        for (const each of gaps) {
          expect(each).toBeLessThanOrEqual(gap + 1e-9);
          expect(each).toBeGreaterThanOrEqual(-1e-9);
        }
        // The gaps leave three quarters of the height for the parts.
        expect(lengths.reduce((total, each) => total + each, 0)).toBeGreaterThanOrEqual(mark.height * 0.75 - 1e-9 * mark.height);
        // Two lengths compare as their two amounts.
        for (const [index, part] of parts.entries()) expect((lengths[index] ?? 0) * fill.whole).toBeCloseTo(part.amount * lengths.reduce((total, each) => total + each, 0), 4);
      }),
      { seed: seedOf("capacity/block") },
    );
  });
});

describe("the grid of slots", () => {
  it("counts its cells, and puts them row by row from the first corner", () => {
    expect(slotCounts(SLOTS)).toEqual({ used: 5, held: 2, free: 3 });
    expect(slotRows(SLOTS)).toBe(3);
    expect(distance3(slotCenter(SLOTS, 0), { x: 2.2, y: 0.2, z: 0 })).toBeLessThan(1e-12);
    expect(distance3(slotCenter(SLOTS, 5), { x: 2.6, y: 0.6, z: 0 })).toBeLessThan(1e-12);
  });
});

describe("the dial", () => {
  it("goes clockwise from the lower left, over the top, to the lower right", () => {
    expect(dialAngle(0)).toBe(DIAL_START);
    expect(dialAngle(0.5)).toBeCloseTo(Math.PI / 2, 12);
    expect(dialAngle(1)).toBeCloseTo(DIAL_START - DIAL_SWEEP, 12);
    expect(distance3(dialPoint(DIAL, 0.5), { x: 5, y: 1.8, z: 0 })).toBeLessThan(1e-12);
    expect(dialPoint(DIAL, 0).x).toBeLessThan(5);
    expect(dialPoint(DIAL, 1).x).toBeGreaterThan(5);
  });

  it("puts a value out of its range at the nearest end", () => {
    expect(dialAngle(-3)).toBe(dialAngle(0));
    expect(dialAngle(7)).toBe(dialAngle(1));
  });
});

describe("the belt", () => {
  it("gives the place of each item at a time", () => {
    const places = beltPlaces(BELT, 0);
    // The length of the belt is 8 and the speed is 1. The item job-1 left at the time -1, and job-5 enters at the time 2.
    expect(places.map(({ item, distance, segment }) => [item.id, distance, segment])).toEqual([
      ["job-2", 7, 1],
      ["job-3", 4, 0],
      ["job-4", 1, 0],
    ]);
    expect(places[0]?.at).toEqual({ x: 6, y: 0, z: 4 });
    expect(places[1]?.at).toEqual({ x: 4, y: 0, z: 3 });
    expect(beltCounts(BELT, 0)).toEqual({ later: 1, on: 3, gone: 1 });
  });

  it("starts an item at the first point and ends it at the last point", () => {
    const track = beltTrack(BELT);
    expect(track.length).toBe(8);
    expect(beltPoint(track, 0).at).toEqual(BELT.path[0]?.at);
    expect(beltPoint(track, 8).at).toEqual(BELT.path[2]?.at);
    expect(() => beltPoint(beltTrack({ ...BELT, path: [] }), 0)).toThrow(RangeError);
  });

  it("keeps the order of its items: an item that enters first is in front", () => {
    fc.assert(
      fc.property(belts, times, (belt, time) => {
        const places = beltPlaces(belt, time);
        const order = places.map(({ item }) => belt.items.indexOf(item));
        expect(order).toEqual([...order].sort((a, b) => a - b));
        for (const [index, place] of places.entries()) {
          const next = places[index + 1];
          if (next !== undefined) expect(place.distance).toBeGreaterThanOrEqual(next.distance);
        }
      }),
      { seed: seedOf("capacity/belt-order") },
    );
  });

  it("removes an item at the time that its speed gives, and not before", () => {
    fc.assert(
      fc.property(belts, fc.nat(), (belt, pick) => {
        const item = belt.items[pick % Math.max(belt.items.length, 1)];
        if (item === undefined) return;
        const track = beltTrack(belt);
        const leave = beltLeave(belt, item);
        expect(leave).toBeCloseTo(item.enter + track.length / belt.speed, 9);
        const has = (time: number): boolean => beltPlaces(belt, time).some((place) => place.item === item);
        const span = leave - item.enter;
        expect(has(item.enter - span * 1e-3)).toBe(false);
        expect(has(item.enter)).toBe(true);
        expect(has(leave - span * 1e-3)).toBe(true);
        expect(has(leave)).toBe(false);
        // At a part of its time, the item is at the same part of the length.
        const middle = beltPlaces(belt, item.enter + span * 0.25).find((place) => place.item === item);
        expect(middle?.distance).toBeCloseTo(track.length * 0.25, 6);
      }),
      { seed: seedOf("capacity/belt-leave") },
    );
  });

  it("counts each item one time, and the same time always gives the same places", () => {
    fc.assert(
      fc.property(belts, times, (belt, time) => {
        const { later, on, gone } = beltCounts(belt, time);
        expect(later + on + gone).toBe(belt.items.length);
        expect(on).toBe(beltPlaces(belt, time).length);
        expect(beltPlaces(belt, time)).toEqual(beltPlaces(belt, time));
      }),
      { seed: seedOf("capacity/belt-count") },
    );
  });
});

describe("the beam", () => {
  it("starts a pulse at the time 0 and then at each step of its rate", () => {
    // The rate is 2, so a pulse starts each 0.5 seconds. A pulse takes 1.5 seconds.
    expect(beamPulses(BEAM, 0)).toEqual([0, 0.5 / PULSE_TIME, 1 / PULSE_TIME]);
    expect(beamPulses(BEAM, 0.25)[0]).toBeCloseTo(0.25 / PULSE_TIME, 12);
    expect(beamPulses({ ...BEAM, rate: 0 }, 5)).toEqual([]);
    expect(beamPoint(BEAM, 0.5)).toEqual({ x: 2.5, y: 2.5, z: 0 });
  });

  it("has each pulse on the beam, with the count of its rate and no more than the largest rate", () => {
    fc.assert(
      fc.property(uniformDouble({ min: 0.1, max: 100 }), times, (rate, time) => {
        const pulses = beamPulses({ ...BEAM, rate }, time);
        for (const place of pulses) {
          expect(place).toBeGreaterThanOrEqual(0);
          expect(place).toBeLessThanOrEqual(1);
        }
        const count = Math.min(rate, PULSE_RATE_MOST) * PULSE_TIME;
        expect(pulses.length).toBeGreaterThanOrEqual(Math.floor(count - 1e-6));
        expect(pulses.length).toBeLessThanOrEqual(Math.ceil(count + 1e-6));
      }),
      { seed: seedOf("capacity/beam") },
    );
  });
});

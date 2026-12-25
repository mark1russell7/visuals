import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  checkWaves,
  signalLevel,
  waveAt,
  waveLevel,
  wavePicture,
  waveText,
  waveValueText,
  wavesOrder,
  wavesSpan,
  wavesTable,
  wavesText,
  wavesTexts,
  wavesTimeText,
  wavesTimes,
  worstLevel,
  WAVES_WORDS,
  type WaveSignal,
  type Waves,
} from "./waves-model.ts";

const at = (...values: number[]): { time: number; value: number }[] => values.map((value, index) => ({ time: index * 1000, value }));
const limit = { near: 70, over: 90 };
const load: WaveSignal = { name: "Load", unit: "%", points: at(20, 40, 95), limit, zero: true, top: 100 };
const heat: WaveSignal = { name: "Heat", unit: "°C", points: at(48, 51, 50) };
const dead: WaveSignal = { name: "Fan", unit: "rpm", points: [], limit };

/** This function gives the numbers of a path. */
const numbers = (path: string): number[] => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

/** The places on the curves of an edge, 20 for each curve: the start, the two handles and the end of a cubic curve. */
function trace(edge: string): { x: number; y: number }[] {
  const places: { x: number; y: number }[] = [];
  for (const part of edge.split("M").slice(1)) {
    const [start = "", ...curves] = part.split("C");
    let [x0 = 0, y0 = 0] = numbers(start);
    places.push({ x: x0, y: y0 });
    for (const curve of curves) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] = numbers(curve);
      for (let step = 1; step <= 20; step += 1) {
        const t = step / 20;
        const u = 1 - t;
        const mix = (a: number, b: number, c: number, d: number): number => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
        places.push({ x: mix(x0, x1, x2, x3), y: mix(y0, y1, y2, y3) });
      }
      [x0, y0] = [x3, y3];
    }
  }
  return places;
}

describe("the levels", () => {
  it("compares a value with its limit, and each end of the limit is in the worse level", () => {
    expect([69.9, 70, 89.9, 90, 200].map((value) => waveLevel(value, limit))).toEqual(["ok", "near", "near", "over", "over"]);
    expect([waveLevel(undefined, limit), waveLevel(Number.NaN, undefined), waveLevel(1e9, undefined)]).toEqual(["unknown", "unknown", "ok"]);
  });

  it("gives the worst level, and puts the worst signal first with equal signals in their sequence", () => {
    expect([worstLevel([]), worstLevel(["unknown", "ok"]), worstLevel(["near", "over", "ok"])]).toEqual(["unknown", "ok", "over"]);
    expect([load, heat, dead].map(signalLevel)).toEqual(["over", "ok", "unknown"]);
    expect(wavesOrder([dead, heat, load, { ...heat, name: "B" }])).toEqual([2, 1, 3, 0]);
  });
});

describe("checkWaves", () => {
  it("accepts good signals, also a signal with no point", () => {
    expect(checkWaves({ signals: [load, heat, dead] })).toEqual([]);
  });

  it("tells each fault with its part", () => {
    const codes = (data: Waves): string[] => checkWaves(data).map((fault) => `${fault.code} ${fault.part}`);
    expect(codes({ signals: [{ name: " ", points: [] }, heat, heat] })).toEqual(["name signals[0].name", "name signals[2].name"]);
    expect(codes({ signals: [{ name: "A", points: [{ time: 0, value: Number.NaN }, { time: 9e15, value: 1 }] }] })).toEqual(["number signals[0].points[0].value", "number signals[0].points[1].time"]);
    expect(codes({ signals: [{ name: "A", points: [{ time: 5, value: 1 }, { time: 5, value: 1 }] }] })).toEqual(["order signals[0].points[1].time"]);
    expect(codes({ signals: [{ ...load, limit: { near: 91, over: 90 }, top: Infinity }] })).toEqual(["number signals[0].top", "limit signals[0].limit"]);
    expect(codes({ signals: [], span: { from: 2, to: 1 } })).toEqual(["order span"]);
  });
});

describe("wavePicture", () => {
  const box = { width: 106, height: 46 };

  it("puts the value 0 at the bottom and the top value at the top, with the time from left to right", () => {
    const picture = wavePicture({ points: at(0, 50, 100), zero: true, top: 100 }, box);
    expect(picture.dots).toEqual([{ x: 3, y: 43 }, { x: 53, y: 23 }, { x: 103, y: 3 }]);
    expect([picture.low, picture.high]).toEqual([0, 100]);
  });

  it("has the bands of the limit in the box, and no band above it", () => {
    const { bands, level } = wavePicture(load, box);
    expect(bands.over).toEqual({ y: 3, height: expect.closeTo(4, 9) });
    expect(bands.near).toEqual({ y: expect.closeTo(7, 9), height: expect.closeTo(8, 9) });
    expect(level).toBe("over");
    // A quiet wave with no value 0 shows where its limit starts, and the limit that is far above has no band.
    const quiet = wavePicture({ points: at(48, 51, 50), limit }, box);
    expect([quiet.bands.near === undefined, quiet.bands.over]).toEqual([false, undefined]);
    expect(wavePicture(heat, box).bands).toEqual({ near: undefined, over: undefined });
  });

  it("starts a new part after a gap in the time, and has no edge in the gap", () => {
    const points = [0, 1, 2, 3, 20, 21].map((second) => ({ time: second * 1000, value: second }));
    expect(wavePicture({ points }, box).edge.match(/M/g)).toHaveLength(2);
    expect(wavePicture({ points: points.slice(0, 4) }, box).edge.match(/M/g)).toHaveLength(1);
  });

  it("draws one value, equal values and no value with finite numbers only", () => {
    for (const points of [[], at(5), at(5, 5, 5), at(0, 0)]) {
      for (const zero of [true, false]) {
        const { edge, area, low, high } = wavePicture({ points, zero }, box);
        expect(`${edge}${area}`).not.toMatch(/NaN|Infinity/);
        expect(high).toBeGreaterThan(low);
      }
    }
  });

  it("uses the span of the page, so the same place is the same time in two waves", () => {
    const span = { from: 0, to: 4000 };
    expect(wavePicture({ points: at(1, 2, 3) }, box, span).dots.map((dot) => dot.x)).toEqual([3, 28, 53]);
  });

  it("goes through each point, and shows no value that is out of the range of its two points", () => {
    const steps = fc.array(fc.record({ step: fc.integer({ min: 1, max: 2 }), value: fc.integer({ min: -1000, max: 1000 }) }), { minLength: 2, maxLength: 30 });
    fc.assert(
      fc.property(steps, (list) => {
        let time = 0;
        const points = list.map(({ step, value }) => ({ time: (time += step), value }));
        const { edge, dots } = wavePicture({ points }, { width: 600, height: 300 });
        // The text of a path has rounded numbers.
        const round = 0.1;
        for (const place of trace(edge)) {
          const next = dots.findIndex((dot) => dot.x >= place.x - round);
          const near = dots.slice(Math.max(next - 1, 0), next + 2).map((dot) => dot.y);
          expect(place.y).toBeGreaterThanOrEqual(Math.min(...near) - round);
          expect(place.y).toBeLessThanOrEqual(Math.max(...near) + round);
        }
        const places = trace(edge);
        for (const dot of dots) expect(places.some((place) => Math.hypot(place.x - dot.x, place.y - dot.y) < round)).toBe(true);
      }),
    );
  });

  it("draws a long signal, because a list of values is not on the stack", () => {
    const points = Array.from({ length: 200_000 }, (_value, index) => ({ time: index, value: index % 7 }));
    expect(wavePicture({ points }, box)).toMatchObject({ level: "ok" });
    expect(wavesTexts({ signals: [{ name: "Long", points }] })[0]!.range).toBe("0 to 6");
  });
});

describe("the time of the waves", () => {
  it("has the span of the points of each signal, or the span of the data", () => {
    const late = { ...heat, points: [{ time: 5000, value: 1 }] };
    expect(wavesSpan({ signals: [load, late, dead] })).toEqual({ from: 0, to: 5000 });
    expect(wavesSpan({ signals: [dead] })).toEqual({ from: 0, to: 0 });
    expect(wavesSpan({ signals: [load], span: { from: 1, to: 2 } })).toEqual({ from: 1, to: 2 });
    expect(wavesTimes({ signals: [late, load, heat] })).toEqual([0, 1000, 2000, 5000]);
    expect(wavesTimeText({ signals: [load] })(1000)).toMatch(/1970/);
  });

  it("gives the nearest point, and no point in a gap", () => {
    const points = [0, 10, 20, 30, 100].map((time) => ({ time, value: time }));
    expect([-3, 4, 6, 30, 38, 65, 95, 500].map((time) => waveAt(points, time))).toEqual([0, 0, 1, 3, 3, undefined, 4, undefined]);
    expect(waveAt([], 3)).toBeUndefined();
  });

  it("agrees with a search through each point", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 500 }), { minLength: 1, maxLength: 40 }), fc.integer({ min: -50, max: 550 }), (times, time) => {
        const points = times.sort((a, b) => a - b).map((one) => ({ time: one, value: 0 }));
        const found = waveAt(points, time);
        const nearest = Math.min(...points.map((point) => Math.abs(point.time - time)));
        if (found !== undefined) expect(Math.abs(points[found]!.time - time)).toBe(nearest);
      }),
    );
  });
});

describe("the texts", () => {
  it("has a value with its unit, and fewer digits for a larger value", () => {
    expect([[3.14159, "s"], [31.4159, "%"], [314.159, "°C"], [5, undefined]].map(([value, unit]) => waveValueText(value as number, { unit: unit as string | undefined }))).toEqual(["3.14 s", "31.4%", "314°C", "5"]);
  });

  it("starts with the count of the bad signals, and names a signal with no limit and a signal with no reading", () => {
    const text = wavesText({ signals: [load, heat, dead] });
    expect(text).toBe(
      "Over the limit: 1 of 3. No reading: 1 of 3. Load: 95%. Over the limit. Limit: 70% to 90%. Range: 20% to 95%. Heat: 50°C. No limit. Range: 48°C to 51°C. Fan. No reading. Limit: 70 rpm to 90 rpm.",
    );
    expect(wavesText({ signals: [] })).toBe("No data");
    expect(waveText(wavesTexts({ signals: [heat] }, (value) => `${String(value)} deg`, { ...WAVES_WORDS, free: "Free" })[0]!)).toBe("Heat: 50 deg. Free. Range: 48 deg to 51 deg.");
  });

  it("gives the same values as a table", () => {
    expect(wavesTable({ signals: [load, dead] })).toEqual({
      head: ["Signal", "Last value", "State", "Limit", "Range"],
      rows: [["Load", "95%", "Over the limit", "70% to 90%", "20% to 95%"], ["Fan", "", "No reading", "70 rpm to 90 rpm", ""]],
    });
  });
});

import { quantity, unbounded, valueIn, type Quantity } from "@mark1russell7/quantity";
import { describe, expect, it } from "vitest";
import { bandOf, controlsOf, finite, lanesOf, memo, say, sayBand, sequence, shiftBand, shiftExit, shiftLane, withDiagnosis, type Band, type Lane, type Lens, type LensStage } from "./contract.ts";

const s = (value: number): Quantity => quantity(value, "s");
const ends = (band: Band | null | undefined): number[] | null => (band == null ? null : [valueIn(band.low, "s"), valueIn(band.high, "s")]);

interface Settings {
  readonly limit: number;
  readonly retries: number;
}
const lane = (id: string, band: Band | null): Lane => ({ id, verdict: band === null ? "silent" : "detects", band, summary: "", facts: [], marks: [{ t: s(1), label: "send", kind: "send" }], measured: [{ cell: "c", measured: "1", computed: "1", href: "", at: s(2) }, { cell: "d", measured: "none", computed: "none", href: "", at: null }], warning: null });
const lens = (id: string, knobs: Lens<Settings>["knobs"], band: (settings: Settings) => Band | null): Lens<Settings> => ({ id, names: { title: id, label: id, short: id, term: null }, knobs, lanes: (settings) => [lane(id, band(settings))] });

describe("a lens", () => {
  it("gives the lanes of each lens in the order of the lenses", () => {
    const lenses = [lens("a", ["limit"], ({ limit }) => bandOf(s(limit))), lens("b", ["retries"], () => null)];
    expect(lanesOf(lenses, { limit: 3, retries: 1 }).map(({ id, band }) => [id, ends(band)])).toEqual([["a", [3, 3]], ["b", null]]);
  });

  it("shows the control of a knob one time, on the first lens that shows it", () => {
    const controls = controlsOf([lens("a", ["limit"], () => null), lens("b", ["limit", "retries"], () => null), lens("c", ["retries"], () => null)]);
    expect([...controls]).toEqual([["a", ["limit"]], ["b", ["retries"]], ["c", []]]);
  });

  it("computes a model one time for the same settings", () => {
    let runs = 0;
    const model = memo((settings: Settings) => (runs += settings.limit));
    const settings = { limit: 1, retries: 0 };
    expect([model(settings), model(settings), model({ ...settings })]).toEqual([1, 1, 2]);
  });

  it("puts the facts of a diagnosis beside the facts of the model, and replaces the facts of the diagnosis before it", () => {
    const start: Lane = { ...lane("a", null), facts: [{ label: "RTT", value: "10 ms" }] };
    const first = withDiagnosis(start, [{ label: "RTT", value: "12 ms" }]);
    expect(first.facts).toEqual([{ label: "RTT", value: "10 ms" }, { label: "RTT", value: "12 ms", source: "diagnosis" }]);
    expect(withDiagnosis(first, [{ label: "loss", value: "1%" }]).facts).toEqual([{ label: "RTT", value: "10 ms" }, { label: "loss", value: "1%", source: "diagnosis" }]);
    expect(start.facts).toHaveLength(1);
  });
});

describe("the stages of a story", () => {
  it("moves a band by a band, and an event by the low end", () => {
    expect(ends(shiftBand(bandOf(s(1), s(2)), bandOf(s(10), s(20))))).toEqual([11, 22]);
    const moved = shiftLane(lane("a", bandOf(s(1), s(1.5))), bandOf(s(10), s(12)));
    expect(ends(moved.band)).toEqual([11, 13.5]);
    expect(moved.marks.map(({ t }) => valueIn(t, "s"))).toEqual([11]);
    expect(moved.measured.map(({ at }) => (at === null ? null : valueIn(at, "s")))).toEqual([12, null]);
    expect(shiftLane(lane("b", null), bandOf(s(1))).band).toBeNull();
  });

  it("keeps an end with no band, and moves an end with a band", () => {
    expect(shiftExit({ kind: "end", at: null, label: "waits" }, bandOf(s(3)))).toEqual({ kind: "end", at: null, label: "waits" });
    const exit = shiftExit({ kind: "end", at: bandOf(s(1)), label: "stops" }, bandOf(s(3)));
    expect(ends(exit.at)).toEqual([4, 4]);
  });

  const stage = (id: string, low: number, high: number, kind: "pass" | "end" = "pass"): LensStage<Settings> => ({ id, title: id, short: id, lenses: [lens(`${id}-lens`, [], () => bandOf(s(low), s(high)))], exit: () => ({ kind, at: bandOf(s(low), s(high)), label: id }) });

  it("starts each stage at the pass of the stage before it", () => {
    const staged = sequence([stage("dial", 1, 2), stage("send", 2, 3), stage("read", 3, 3.5)], { limit: 0, retries: 0 });
    expect(staged.map(({ start }) => ends(start))).toEqual([[0, 0], [1, 2], [3, 5]]);
    expect(staged.map(({ lanes }) => ends(lanes[0]?.band))).toEqual([[1, 2], [3, 5], [6, 8.5]]);
    expect(staged.map(({ own }) => ends(own[0]?.band))).toEqual([[1, 2], [2, 3], [3, 3.5]]);
  });

  it("gives no start, no lanes and no exit to a stage after an end", () => {
    const staged = sequence([stage("dial", 1, 2, "end"), stage("send", 2, 3)], { limit: 0, retries: 0 });
    expect(staged[1]).toMatchObject({ start: null, own: [], lanes: [], exit: null });
  });
});

describe("the text of a time", () => {
  it("uses a unit that suits the size", () => {
    expect([0, 0.000_012_3, 0.0042, 0.204, 6.528, 924.6].map((time) => say(s(time)))).toEqual(["0 s", "12.3 µs", "4.2 ms", "204 ms", "6.528 s", "15 min 25 s"]);
    expect(say(undefined)).toBe("never");
    expect(say({ unknown: "no read" })).toBe("unknown (no read)");
    expect(say(unbounded("s"))).toBe("never");
  });

  it("prints a band, and one time for a band of one point", () => {
    expect(sayBand(bandOf(s(21), s(31.092)))).toBe("21 s to 31.092 s");
    expect(sayBand(bandOf(quantity(200, "ms")))).toBe("200 ms");
  });

  it("tells a finite time from no time", () => {
    expect([finite(s(1)), finite(undefined), finite(unbounded("s")), finite({ unknown: "x" })]).toEqual([true, false, false, false]);
  });
});

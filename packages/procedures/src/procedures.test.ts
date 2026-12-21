/** The tests of the procedures: each one gives the value of the plain function of visuals, and refuses a bad input. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { dagFinishOf, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { checkLine, lineSet, lineTable, type LineData, type LinePoint } from "@mark1russell7/visuals/charts/line";
import { SHAPE_TABLES, tableOf } from "@mark1russell7/visuals/charts/table";
import { heldPicture, heldScale, type HeldBar } from "@mark1russell7/visuals/charts/held";
import { FIT_TONES, fitChipOf, type FitTone } from "@mark1russell7/visuals/charts/chips";
import { createRegistry, invokePath, outputValue } from "@procedures/client";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CASES } from "../test/support.ts";
import { chartsModule, chartsProcedures } from "./index.ts";

const registry = createRegistry(chartsModule);
/** This function calls a procedure with the JSON form of an input, as a call over a wire does. */
const call = async (name: string, input: unknown): Promise<unknown> => {
  const path = ["charts", name];
  return outputValue(await invokePath(path, JSON.parse(JSON.stringify(input)) as unknown, { registry }), path);
};
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;

/** The arbitrary of a link record of a cell: a safe address, an address that a page cannot open, and a record with no text. */
const linkArb = fc.record({ href: fc.constantFrom("https://shop.example/pack", "/a/kit/", "#need", "javascript:alert(1)", "//other.example"), text: fc.string({ maxLength: 6 }) }, { requiredKeys: ["href"] });
/** The arbitrary of a JSON value of a cell: a text, a number, a flag, a point, a link or nothing. */
const cellArb = fc.oneof(fc.string({ maxLength: 6 }), fc.integer({ min: -1000, max: 1000 }), fc.boolean(), fc.constant(null), fc.record({ lat: fc.integer({ min: -90, max: 90 }), lon: fc.integer({ min: -180, max: 180 }) }), linkArb);
/** The arbitrary of the data of a shape: records with the fields of the parts of the shape, a part that is not an array, or a value that is not a record. */
const shapeDataArb = (shape: string): fc.Arbitrary<unknown> => {
  const spec = SHAPE_TABLES[shape];
  const fields = spec?.parts.flatMap((part) => part.columns.map((column) => column.field)) ?? [];
  const row = fc.dictionary(fc.constantFrom(...fields, "extra"), cellArb, { maxKeys: fields.length + 1 });
  const parts = Object.fromEntries((spec?.parts ?? []).map((part) => [part.name, fc.oneof({ weight: 8, arbitrary: fc.array(fc.oneof({ weight: 9, arbitrary: row }, { weight: 1, arbitrary: fc.integer() }), { maxLength: 6 }) }, { weight: 1, arbitrary: fc.string() })]));
  return fc.oneof({ weight: 9, arbitrary: fc.record(parts, { requiredKeys: [] }) }, { weight: 1, arbitrary: fc.oneof(fc.string(), fc.integer(), fc.constant(null)) });
};

/** The arbitrary of the data of a line chart: at most three series on a few times, with bands and with faults. */
const lineDataArb: fc.Arbitrary<LineData> = fc
  .array(
    fc.record({
      time: fc.integer({ min: 0, max: 5 }).map((day) => day * 86_400_000),
      value: fc.integer({ min: -50, max: 50 }),
      series: fc.option(fc.constantFrom("Open", "Plan", "Done", "Extra"), { nil: undefined }),
      band: fc.option(fc.tuple(fc.integer({ min: -60, max: 0 }), fc.integer({ min: 0, max: 60 })), { nil: undefined }),
    }),
    { maxLength: 14 },
  )
  .map((rows) => ({
    points: rows.map(({ time, value, series, band }): LinePoint => ({ time, value, ...(series === undefined ? {} : { series }), ...(band === undefined ? {} : { lo: value + band[0], hi: value + band[1] }) })),
  }));

describe("the procedures of the charts", () => {
  it("are charts.dag, charts.dagSpread, charts.fit, charts.held, charts.line, charts.rollout and charts.table, each with no effect", () => {
    expect(chartsProcedures.map((procedure) => procedure.path.join("."))).toEqual(["charts.dag", "charts.dagSpread", "charts.fit", "charts.held", "charts.line", "charts.rollout", "charts.table"]);
  });

  it("charts.held gives the picture of heldPicture for each bar on the track of heldScale, or on the scale of the input", async () => {
    const amount = fc.oneof({ weight: 9, arbitrary: fc.double({ min: 0, max: 500, noNaN: true }) }, { weight: 1, arbitrary: fc.constantFrom(-1, -0.5) });
    const bar: fc.Arbitrary<HeldBar> = fc.record({ held: amount, need: amount, upTo: amount }, { requiredKeys: ["held", "need"] });
    await fc.assert(
      fc.asyncProperty(fc.array(bar, { maxLength: 12 }), fc.option(fc.double({ min: 0, max: 800, noNaN: true }), { nil: undefined }), async (bars, scale) => {
        const end = scale ?? heldScale(bars);
        const pictures = bars.map((each) => heldPicture(each, end));
        const expected = { scale: end, pictures, faults: pictures.filter((picture) => picture.state === "fault").length };
        expect(await call("held", { bars, ...(scale === undefined ? {} : { scale }) })).toEqual(asJson(expected));
      }),
      { seed: seedOf("procedures/charts.held"), numRuns: 200 },
    );
  });

  it("charts.held gives one track to the bars of a table, a gap to the need and a text with each value", async () => {
    const result = await call("held", { bars: [{ held: 3, need: 6, upTo: 4.5 }, { held: 12, need: 6 }] });
    expect(result).toMatchObject({
      scale: 12,
      pictures: [
        { state: "short", held: 0.25, upTo: 0.375, need: 0.5, gap: { from: 0.25, to: 0.5 }, text: "3 of 6, up to 4.5, 3 short" },
        { state: "met", held: 1, need: 0.5, text: "12 of 6, 6 spare" },
      ],
      faults: 0,
    });
  });

  it("charts.fit gives the chip of fitChipOf for each chip, and the faults with the index of the chip", async () => {
    const tone = fc.oneof({ weight: 4, arbitrary: fc.constantFrom<string>(...FIT_TONES) }, { weight: 1, arbitrary: fc.string({ maxLength: 8 }) });
    const chip = fc.record({ word: fc.oneof(fc.string({ maxLength: 12 }), fc.constantFrom("", "  ", "fits at idle")), tone });
    await fc.assert(
      fc.asyncProperty(fc.array(chip, { maxLength: 12 }), async (chips) => {
        const shown = chips.map((each) => fitChipOf({ word: each.word, tone: each.tone as FitTone }));
        const expected = { chips: shown.map((each) => each.chip), faults: shown.flatMap((each, index) => each.faults.map((fault) => ({ index, ...fault }))) };
        expect(await call("fit", { chips })).toEqual(asJson(expected));
      }),
      { seed: seedOf("procedures/charts.fit"), numRuns: 200 },
    );
  });

  it("charts.fit never gives a chip with no word, and gives the tone unknown for a tone that the palette does not have", async () => {
    const result = (await call("fit", { chips: [{ word: " ", tone: "serious" }, { word: "fits", tone: "red" }] })) as { readonly chips: readonly { readonly word: string; readonly tone: string }[]; readonly faults: readonly { readonly index: number; readonly part: string }[] };
    expect(result.chips).toEqual([{ word: "serious", tone: "serious" }, { word: "fits", tone: "unknown" }]);
    expect(result.faults.map(({ index, part }) => [index, part])).toEqual([[0, "word"], [1, "tone"]]);
  });

  it("charts.table gives the value of tableOf for each shape", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...Object.keys(SHAPE_TABLES), "no-such-shape").chain((shape) => shapeDataArb(shape).map((data) => ({ shape, data }))),
        async ({ shape, data }) => {
          expect(await call("table", { shape, data })).toEqual(asJson(tableOf(shape, data)));
        },
      ),
      { seed: seedOf("procedures/charts.table"), numRuns: 200 },
    );
  });

  it("charts.table gives the link column of a table, and keeps an address that a page cannot open as a text", async () => {
    const data = { rows: [{ seller: { href: "https://shop.example/pack", text: "Shop" } }, { seller: { href: "javascript:alert(1)", text: "Bad" } }, { seller: { href: "#need" } }] };
    const table = await call("table", { shape: "table", data });
    expect(table).toEqual(asJson(tableOf("table", data)));
    expect(table).toMatchObject({ parts: [{ columns: [{ field: "seller", kind: "link" }], rows: [[{ href: "https://shop.example/pack", text: "Shop" }], ["Bad"], [{ href: "#need", text: "#need" }]] }] });
  });

  it("charts.line gives the rows of lineTable and the faults of checkLine", async () => {
    await fc.assert(
      fc.asyncProperty(lineDataArb, fc.boolean(), async (data, withChoice) => {
        const choice = withChoice ? { difference: ["Open", "Plan"] as const, references: [{ name: "Target", value: 10 }, { name: "", value: 1 }] } : {};
        const expected = { ...lineTable(lineSet(data, choice)), faults: checkLine(data, choice) };
        expect(await call("line", { data, ...choice })).toEqual(asJson(expected));
      }),
      { seed: seedOf("procedures/charts.line"), numRuns: 200 },
    );
  });

  it("charts.dagSpread gives the values of dagFinishOf and dagSpread, and counts a run with no finish only in the shares", async () => {
    const run = fc.record({ end: fc.oneof({ weight: 9, arbitrary: fc.integer({ min: 0, max: 400 }) }, { weight: 1, arbitrary: fc.constant(null) }), critical: fc.subarray(["core", "view", "ship"]) });
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 6 }), fc.array(run, { maxLength: 40 }), fc.integer({ min: 1, max: 40 }), async (workers, runs, bins) => {
        const finish = dagFinishOf(workers, runs);
        expect(await call("dagSpread", { workers, runs, bins })).toEqual(asJson({ finish, spread: dagSpread(finish.ends ?? [], bins) ?? null }));
      }),
      { seed: seedOf("procedures/charts.dagSpread"), numRuns: 100 },
    );
  });

  it.each(CASES)("charts.$name refuses an input of a wrong form", async ({ name, refused }) => {
    await expect(call(name, refused)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("charts.line has the faults of data that the chart does not draw", async () => {
    const data = { points: [{ time: 0, value: 3, lo: 4, hi: 6 }] };
    const result = (await call("line", { data })) as { readonly faults: readonly { readonly code: string }[] };
    expect(result.faults.map((fault) => fault.code)).toEqual(["band"]);
  });
});

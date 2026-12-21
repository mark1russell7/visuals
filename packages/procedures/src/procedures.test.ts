/** The tests of the procedures: each one gives the value of the plain function of visuals, and refuses a bad input. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { dagFinishOf, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { lanesOfSpans, lanesTable } from "@mark1russell7/visuals/charts/lanes";
import { checkLine, lineSet, lineTable, type LineData, type LinePoint } from "@mark1russell7/visuals/charts/line";
import { SHAPE_TABLES, tableOf } from "@mark1russell7/visuals/charts/table";
import { createRegistry, invokePath, outputValue } from "@procedures/client";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CASES } from "../test/support.ts";
import { chartsModule, chartsProcedures, type LanesOutput } from "./index.ts";

const registry = createRegistry(chartsModule);
/** This function calls a procedure with the JSON form of an input, as a call over a wire does. */
const call = async (name: string, input: unknown): Promise<unknown> => {
  const path = ["charts", name];
  return outputValue(await invokePath(path, JSON.parse(JSON.stringify(input)) as unknown, { registry }), path);
};
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;

/** The arbitrary of a JSON value of a cell: a text, a number, a flag, a point or nothing. */
const cellArb = fc.oneof(fc.string({ maxLength: 6 }), fc.integer({ min: -1000, max: 1000 }), fc.boolean(), fc.constant(null), fc.record({ lat: fc.integer({ min: -90, max: 90 }), lon: fc.integer({ min: -180, max: 180 }) }));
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
  it("are charts.dag, charts.dagSpread, charts.lanes, charts.line, charts.rollout and charts.table, each with no effect", () => {
    expect(chartsProcedures.map((procedure) => procedure.path.join("."))).toEqual(["charts.dag", "charts.dagSpread", "charts.lanes", "charts.line", "charts.rollout", "charts.table"]);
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

  it("charts.lanes gives one bar to each row of the shape lanes, in the lane of the row, and the table of lanesTable", async () => {
    const hour = 3_600_000;
    const span = fc
      .record({ lane: fc.constantFrom("Hall", "Room", "Yard", "__proto__"), start: fc.integer({ min: 0, max: 48 }), hours: fc.integer({ min: 0, max: 6 }), label: fc.option(fc.constantFrom("Yoga", "Choir"), { nil: undefined }) })
      .map(({ lane, start, hours, label }) => ({ lane, start: start * hour, end: (start + hours) * hour, ...(label === undefined ? {} : { label }) }));
    await fc.assert(
      fc.asyncProperty(fc.array(span, { maxLength: 30 }), async (spans) => {
        const result = (await call("lanes", { data: { spans } })) as LanesOutput;
        expect(result.faults).toEqual([]);
        const bars = result.lanes.flatMap((lane) => lane.bars.map((bar) => ({ lane: lane.name, ...bar })));
        // Each row has one bar, and the bar is in the lane of its row, with the times of its row.
        expect(bars.map((bar) => bar.row).sort((a, b) => a - b)).toEqual(spans.map((_, row) => row));
        for (const bar of bars) expect([bar.lane, bar.start, bar.end]).toEqual([spans[bar.row]!.lane, spans[bar.row]!.start, spans[bar.row]!.end]);
        const { head, rows } = lanesTable(lanesOfSpans({ spans }).lanes);
        expect([result.head, result.rows]).toEqual(asJson([head, rows]));
      }),
      { seed: seedOf("procedures/charts.lanes"), numRuns: 200 },
    );
  });

  it("charts.lanes has the faults of a span that ends before it starts, and no lane", async () => {
    const result = (await call("lanes", { data: { spans: [{ lane: "Hall", start: 2, end: 1 }] } })) as LanesOutput;
    expect([result.lanes, result.rows, result.faults.map((fault) => fault.part)]).toEqual([[], [], ["lanes[0].bars[0].end"]]);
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

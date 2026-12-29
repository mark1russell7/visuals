/** The tests of the procedures: each one gives the value of the plain function of visuals, and refuses a bad input. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { dagFinishOf, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { checkFan, fanPicture, fanReadout, fanTable, fanText, type Fan } from "@mark1russell7/visuals/charts/fan";
import { checkLanes, laneCapacity, laneOver, laneStack, lanesHeads, lanesOfSpans, lanesPicture, lanesTable, lanesText, type Lanes } from "@mark1russell7/visuals/charts/lanes";
import { checkTerrain, drawTerrain, terrainOf, terrainTable, terrainText, type TerrainData } from "@mark1russell7/visuals/terrain";
import { drawTowers, towerSceneOf, towerTable, towerText, type TowerData } from "@mark1russell7/visuals/edge-tower";
import { drawWorkGraph, workGraphOf, workTable, workText, type GraphData } from "@mark1russell7/visuals/work-graph";
import { checkWaves, wavePicture, wavesOrder, wavesSpan, wavesTable, wavesText, type Waves } from "@mark1russell7/visuals/charts/waves";
import { checkDots, dotsFormat, dotsPicture, dotsStill, dotsTable, dotsText, type Dots } from "@mark1russell7/visuals/charts/dots";
import { checkQueue, queuePicture, queueTable, queueText, type Queue } from "@mark1russell7/visuals/charts/queue";
import { checkRhythms, rhythmBeats, rhythmPicture, rhythmText, type Rhythms } from "@mark1russell7/visuals/charts/rhythm";
import { flowModel, type FlowData } from "@mark1russell7/visuals/charts/flow";
import { checkHeat, heatModel, type HeatData } from "@mark1russell7/visuals/charts/heat";
import { LINE_SERIES_LIMIT, checkLine, lineSet, lineTable, type LineData, type LinePoint } from "@mark1russell7/visuals/charts/line";
import { SHAPE_TABLES, shapeTableRows, tableOf } from "@mark1russell7/visuals/charts/table";
import { rowsInWindow, shapeTimes } from "@mark1russell7/visuals/charts/timeline";
import { heldPicture, heldScale, type HeldBar } from "@mark1russell7/visuals/charts/held";
import { FIT_TONES, fitChipOf, type FitTone } from "@mark1russell7/visuals/charts/chips";
import { createRegistry, invokePath, outputValue } from "@procedures/client";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CASES } from "../test/support.ts";
import { chartsModule, chartsProcedures, EDGE_TOWER_MAX_EDGES, type EdgeTowerOutput, FLOW_MAX_LINKS, TERRAIN_MAX_CELLS, type DotsOutput, type FanOutput, type HeatOutput, type LanesOutput, type QueueOutput, type RhythmOutput, type TerrainOutput, type WavesOutput, type WindowOutput, type WorkGraphOutput, type WorkLanesOutput, WORK_GRAPH_MAX_EDGES } from "./index.ts";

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

/** The arbitrary of the size of a picture. */
const sizeArb = fc.record({ width: fc.integer({ min: 200, max: 1200 }), height: fc.integer({ min: 120, max: 800 }) });

/** The arbitrary of a fan: 1, 3 or 5 levels, and steps in their order. Some fans have a step with too few values, values that are not in order, or a line with no name. */
const fanArb: fc.Arbitrary<Fan> = fc
  .record({
    levels: fc.constantFrom([0.5], [0.1, 0.5, 0.9], [0.05, 0.25, 0.5, 0.75, 0.95]),
    steps: fc.array(fc.record({ gap: fc.integer({ min: 1, max: 4 }), values: fc.array(fc.integer({ min: -100, max: 100 }), { minLength: 5, maxLength: 5 }) }), { maxLength: 6 }),
    lines: fc.option(fc.array(fc.record({ name: fc.constantFrom("Plan", "Now"), points: fc.array(fc.record({ x: fc.integer({ min: 0, max: 9 }), y: fc.integer({ min: -100, max: 100 }) }), { maxLength: 3 }) }), { maxLength: 2 }), { nil: undefined }),
    wrong: fc.constantFrom("none", "none", "none", "count", "order", "name"),
  })
  .map(({ levels, steps, lines, wrong }): Fan => {
    let x = 0;
    const count = wrong === "count" ? levels.length - 1 : levels.length;
    const placed = steps.map(({ gap, values }) => {
      const kept = values.slice(0, count);
      return { x: (x += gap), values: wrong === "order" ? kept : kept.sort((a, b) => a - b) };
    });
    return { levels, steps: placed, ...(lines === undefined ? {} : { lines: wrong === "name" ? lines.map((line) => ({ ...line, name: "" })) : lines }) };
  });

/** The arbitrary of a queue: items with and without a size and a group. Some items have a negative wait or an empty name. */
const queueArb: fc.Arbitrary<Queue> = fc.record(
  {
    items: fc.array(
      fc.record(
        {
          name: fc.constantFrom("Build", "Test", "Docs", "Build", "Test", "Docs", "Ship", ""),
          wait: fc.oneof({ weight: 15, arbitrary: fc.integer({ min: 0, max: 90 }) }, { weight: 1, arbitrary: fc.constant(-1) }),
          size: fc.integer({ min: 1, max: 9 }),
          group: fc.integer({ min: 0, max: 1 }),
          level: fc.integer({ min: 0, max: 1 }),
        },
        { requiredKeys: ["name", "wait"] },
      ),
      { maxLength: 8 },
    ),
    groups: fc.constant(["Apps", "Tools"]),
    levels: fc.constant(["First", "Later"]),
    aging: fc.integer({ min: 1, max: 60 }),
  },
  { requiredKeys: ["items", "groups", "levels"] },
);

/** The arbitrary of a dot plot: two rows, and some runs. Some data has a run with no row or a band with its ends in the wrong order. */
const dotsArb: fc.Arbitrary<Dots> = fc
  .record({
    median: fc.option(fc.integer({ min: 0, max: 90 }), { nil: undefined }),
    band: fc.option(fc.tuple(fc.integer({ min: 0, max: 50 }), fc.oneof({ weight: 9, arbitrary: fc.integer({ min: 50, max: 90 }) }, { weight: 1, arbitrary: fc.constant(-1) })), { nil: undefined }),
    dots: fc.array(
      fc.record({ value: fc.double({ min: 0, max: 100, noNaN: true }), row: fc.oneof({ weight: 30, arbitrary: fc.integer({ min: 0, max: 1 }) }, { weight: 1, arbitrary: fc.constant(2) }), label: fc.constantFrom("Run 1", "Run 2"), open: fc.boolean(), out: fc.boolean(), href: fc.constantFrom("/runs/1", "javascript:x") }, { requiredKeys: ["value"] }),
      { maxLength: 12 },
    ),
  })
  .map(({ median, band, dots }) => ({ rows: [{ name: "Short", median, ...(band === undefined ? {} : { band: { low: band[0], high: band[1] } }) }, { name: "Long", note: "2 of 3", mark: 40, tracks: undefined }], dots }));

/** The arbitrary of the data of a flow: links between a few names, with loops, amounts below 0 and empty names. */
const flowDataArb: fc.Arbitrary<FlowData> = fc
  .array(
    fc.record({
      source: fc.constantFrom("Taxes", "Fees", "Budget", "Schools", "Roads", ""),
      target: fc.constantFrom("Budget", "Schools", "Roads", "Parks", "Taxes"),
      amount: fc.oneof({ weight: 9, arbitrary: fc.integer({ min: 0, max: 100 }) }, { weight: 1, arbitrary: fc.integer({ min: -5, max: -1 }) }),
    }),
    { maxLength: 10 },
  )
  .map((links) => ({ links }));

/** The arbitrary of a value of a heat map: a whole number or a decimal number. */
const heatValueArb = fc.oneof(fc.integer({ min: -500, max: 500 }), fc.double({ min: -1e6, max: 1e6, noNaN: true }));
/** The arbitrary of one item of a heat map. The row with the empty name is a fault. */
const heatItemArb = fc.record({ row: fc.constantFrom("Build", "Test", "Docs", ""), column: fc.constantFrom("Linux", "Windows", "Mac"), value: heatValueArb });
/**
 * The arbitrary of the data of a heat map: a few rows and columns, with pairs that have no item.
 * Most data has no fault. The other data can have an empty name or two items for one pair.
 */
const heatDataArb: fc.Arbitrary<HeatData> = fc
  .oneof(
    { weight: 3, arbitrary: fc.uniqueArray(heatItemArb.filter((item) => item.row !== ""), { maxLength: 12, selector: (item) => `${item.row}/${item.column}` }) },
    { weight: 1, arbitrary: fc.array(heatItemArb, { maxLength: 14 }) },
  )
  .map((cells) => ({ cells }));

describe("the procedures of the charts", () => {
  it("are charts.dag, charts.dagSpread, charts.dots, charts.edgeTower, charts.fan, charts.fit, charts.flow, charts.heat, charts.held, charts.lanes, charts.line, charts.queue, charts.rhythm, charts.rollout, charts.table, charts.terrain, charts.waves, charts.window, charts.workGraph and charts.workLanes, each with no effect", () => {
    expect(chartsProcedures.map((procedure) => procedure.path.join("."))).toEqual(["charts.dag", "charts.dagSpread", "charts.dots", "charts.edgeTower", "charts.fan", "charts.fit", "charts.flow", "charts.heat", "charts.held", "charts.lanes", "charts.line", "charts.queue", "charts.rhythm", "charts.rollout", "charts.table", "charts.terrain", "charts.waves", "charts.window", "charts.workGraph", "charts.workLanes"]);
  });

  it("charts.flow gives the model of flowModel, or no model and its faults", async () => {
    await fc.assert(
      fc.asyncProperty(flowDataArb, fc.option(fc.record({ width: fc.integer({ min: 40, max: 900 }), height: fc.integer({ min: 40, max: 600 }) }), { nil: undefined }), async (data, size) => {
        const made = flowModel(data, { size });
        const expected = made.tag === "ok" ? { model: made.value, faults: [] } : { model: null, faults: made.error };
        expect(await call("flow", { data, ...(size === undefined ? {} : { size }) })).toEqual(asJson(expected));
      }),
      { seed: seedOf("procedures/charts.flow"), numRuns: 200 },
    );
  });

  it("charts.flow ends with the fault cycle and no model for data with a loop", async () => {
    const data = { links: [{ source: "A", target: "B", amount: 1 }, { source: "B", target: "C", amount: 1 }, { source: "C", target: "A", amount: 1 }] };
    const result = (await call("flow", { data })) as { readonly model: unknown; readonly faults: readonly { readonly code: string }[] };
    expect(result.model).toBeNull();
    expect(result.faults.map((fault) => fault.code)).toEqual(["cycle"]);
  });

  it("charts.flow gives each node the height of the larger of its in and out amounts", async () => {
    const data = { links: [{ source: "Taxes", target: "Budget", amount: 70 }, { source: "Budget", target: "Schools", amount: 45 }, { source: "Budget", target: "Roads", amount: 35 }] };
    const result = (await call("flow", { data })) as { readonly model: { readonly scale: number; readonly nodes: readonly { readonly name: string; readonly value: number; readonly box: { readonly h: number } }[] } };
    const { scale, nodes } = result.model;
    expect(nodes.map((node) => [node.name, node.value])).toEqual([["Taxes", 70], ["Budget", 80], ["Schools", 45], ["Roads", 35]]);
    for (const node of nodes) expect(node.box.h).toBeCloseTo(node.value * scale, 6);
  });

  it("charts.flow refuses more links than FLOW_MAX_LINKS", async () => {
    const links = Array.from({ length: FLOW_MAX_LINKS + 1 }, (_, at) => ({ source: `s${String(at)}`, target: "t", amount: 1 }));
    await expect(call("flow", { data: { links } })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("charts.heat gives the steps, the legend and the cells of heatModel, and the faults of checkHeat", async () => {
    await fc.assert(
      fc.asyncProperty(heatDataArb, fc.option(fc.integer({ min: 0, max: 8 }), { nil: undefined }), fc.boolean(), async (data, steps, whole) => {
        const faults = checkHeat(data);
        const result = (await call("heat", { data, steps, whole })) as HeatOutput;
        expect(result.faults).toEqual(asJson(faults));
        if (faults.length > 0) {
          expect(result.cells).toEqual([]);
          return;
        }
        const model = heatModel(data, { size: { width: 0, height: 0 }, steps, whole });
        expect(result.steps).toEqual(asJson(model.scale.steps));
        expect(result.legend).toEqual(asJson(model.legend));
        expect(result.rows).toEqual(model.rows.map((label) => label.name));
        expect(result.columns).toEqual(model.columns.map((label) => label.name));
        expect(result.cells).toEqual(model.cells.map(({ row, column, value, step, level, text }) => ({ row, column, value: value ?? null, step: step ?? null, level: level ?? null, text })));
        expect(result.cells).toHaveLength(result.rows.length * result.columns.length);
      }),
      { seed: seedOf("procedures/charts.heat"), numRuns: 200 },
    );
  });

  it("charts.heat never gives a larger value a lighter color", async () => {
    await fc.assert(
      fc.asyncProperty(heatDataArb, async (data) => {
        const { cells } = (await call("heat", { data })) as HeatOutput;
        const drawn = cells.filter((cell) => cell.value !== null && cell.level !== null);
        for (const a of drawn) for (const b of drawn) if ((a.value ?? 0) > (b.value ?? 0)) expect(a.level).toBeGreaterThanOrEqual(b.level ?? 0);
      }),
      { seed: seedOf("procedures/charts.heat/levels"), numRuns: 200 },
    );
  });

  it("charts.heat tells a count of steps that the chart does not use, and draws with the default count", async () => {
    const data = { cells: [{ row: "Build", column: "Linux", value: 3 }, { row: "Build", column: "Mac", value: 80 }] };
    const result = (await call("heat", { data, steps: 40 })) as HeatOutput;
    expect(result.omitted.map((omission) => omission.part)).toEqual(["steps"]);
    expect(result.steps).toEqual((await call("heat", { data }) as HeatOutput).steps);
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

  it("charts.lanes gives the text of lanesText and the picture of lanesPicture for a size, and no picture with no size", async () => {
    const span = fc
      .record({ lane: fc.constantFrom("Hall", "Room", "Yard"), start: fc.integer({ min: 0, max: 48 }), hours: fc.integer({ min: 0, max: 6 }) })
      .map(({ lane, start, hours }) => ({ lane, start: start * 3_600_000, end: (start + hours) * 3_600_000 }));
    await fc.assert(
      fc.asyncProperty(fc.array(span, { maxLength: 12 }), sizeArb, fc.option(fc.integer({ min: 0, max: 50 }), { nil: undefined }), async (spans, size, hour) => {
        const options = hour === undefined ? {} : { now: hour * 3_600_000 };
        const { lanes } = lanesOfSpans({ spans }, options);
        const result = (await call("lanes", { data: { spans }, ...options, size })) as LanesOutput;
        const { x, ...picture } = lanesPicture(lanes, size);
        expect(result.text).toBe(lanesText(lanes));
        expect(asJson(result.picture)).toEqual(asJson({ ...picture, x: { min: x.min, max: x.max, step: x.step, ticks: x.ticks } }));
        expect(((await call("lanes", { data: { spans }, ...options })) as LanesOutput).picture).toBeNull();
      }),
      { seed: seedOf("procedures/charts.lanes/picture"), numRuns: 100 },
    );
  });

  it("charts.workLanes gives the values of the functions of the lanes for lanes with capacities, sizes and planned bars, or only the faults of checkLanes", async () => {
    const barArb = fc
      .record({ name: fc.constantFrom("Build", "Test", "Docs"), start: fc.integer({ min: 0, max: 20 }), length: fc.integer({ min: -1, max: 8 }), size: fc.integer({ min: 1, max: 5 }), used: fc.integer({ min: 0, max: 6 }), planned: fc.boolean(), group: fc.integer({ min: 0, max: 2 }), id: fc.uuid() }, { requiredKeys: ["name", "start", "length"] })
      .map(({ length, ...bar }) => ({ ...bar, end: bar.start + length }));
    const stepsArb = fc
      .uniqueArray(fc.record({ time: fc.integer({ min: 0, max: 20 }), capacity: fc.integer({ min: 0, max: 8 }) }), { maxLength: 3, selector: (step) => step.time })
      .map((steps) => [...steps].sort((a, b) => a.time - b.time));
    const lanesArb: fc.Arbitrary<Lanes> = fc.record(
      { lanes: fc.uniqueArray(fc.record({ name: fc.constantFrom("Memory", "Disk", "Workers"), capacity: fc.integer({ min: 1, max: 8 }), capacitySteps: stepsArb, bars: fc.array(barArb, { maxLength: 6 }) }, { requiredKeys: ["name", "bars"] }), { maxLength: 3, selector: (lane) => lane.name }), groups: fc.constant(["A", "B", "C"]), now: fc.integer({ min: 0, max: 20 }), markers: fc.array(fc.record({ name: fc.constantFrom("Release", "Night"), time: fc.integer({ min: 0, max: 20 }) }), { maxLength: 2 }), whole: fc.boolean() },
      { requiredKeys: ["lanes", "groups"] },
    );
    let good = 0;
    let wrong = 0;
    let over = 0;
    await fc.assert(
      fc.asyncProperty(lanesArb, fc.option(sizeArb, { nil: undefined }), async (lanes, size) => {
        const result = (await call("workLanes", { lanes, size })) as WorkLanesOutput;
        const faults = checkLanes(lanes);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ lanes: [], text: "", head: [], rows: [], picture: null, faults });
          return;
        }
        good += 1;
        const { head, rows } = lanesTable(lanes);
        expect(asJson([result.text, result.head, result.rows])).toEqual(asJson([lanesText(lanes), head, rows]));
        expect(result.lanes.map((lane) => [lane.name, lane.head, lane.capacity, lane.over, lane.bars.map((bar) => bar.base)])).toEqual(
          lanes.lanes.map((lane, at) => [lane.name, lanesHeads(lanes)[at], (lanes.now === undefined ? lane.capacity : laneCapacity(lane, lanes.now)) ?? null, laneOver(lane), laneStack(lane.bars)]),
        );
        over += result.lanes.filter((lane) => lane.over.length > 0).length;
        if (size === undefined) expect(result.picture).toBeNull();
        else {
          const { x, ...picture } = lanesPicture(lanes, size);
          expect(asJson(result.picture)).toEqual(asJson({ ...picture, x: { min: x.min, max: x.max, step: x.step, ticks: x.ticks } }));
        }
      }),
      { seed: seedOf("procedures/charts.workLanes"), numRuns: 200 },
    );
    // The arbitrary gives the two kinds of data and lanes above their capacity, so each branch has its cases.
    expect(Math.min(good, wrong, over)).toBeGreaterThan(20);
  });

  it("charts.workLanes counts only the bars that run in the load, and tells that a plan does not fit", async () => {
    const lanes: Lanes = { lanes: [{ name: "Memory", capacity: 4, bars: [{ name: "Build", start: 0, end: 10, size: 3 }, { name: "Test", start: 5, end: 12, size: 2, planned: true }] }], now: 6 };
    const { lanes: made } = (await call("workLanes", { lanes })) as WorkLanesOutput;
    expect(made).toEqual([{ name: "Memory", head: "Memory: 3 of 4 now", capacity: 4, load: 3, over: [{ from: 5, to: 10 }], bars: [{ state: "running", base: 0 }, { state: "planned", base: 3 }] }]);
    const { now: _, ...later } = lanes;
    const { lanes: plain } = (await call("workLanes", { lanes: later })) as WorkLanesOutput;
    expect([plain[0]!.head, plain[0]!.load, plain[0]!.bars.map((bar) => bar.state)]).toEqual(["Memory", null, [null, "planned"]]);
  });

  it("charts.workLanes takes the live fields: the used part of a bar, a change of the capacity and a marker", async () => {
    const lanes: Lanes = { lanes: [{ name: "Memory", capacity: 4, capacitySteps: [{ time: 5, capacity: 2 }], bars: [{ id: "a", name: "Build", start: 0, end: 10, size: 3, used: 1 }] }], now: 6, markers: [{ name: "Release", time: 8 }] };
    const result = (await call("workLanes", { lanes, size: { width: 600, height: 200 } })) as WorkLanesOutput;
    expect(result.lanes).toEqual([{ name: "Memory", head: "Memory: 3 of 2 now", capacity: 2, load: 3, over: [{ from: 5, to: 10 }], bars: [{ state: "running", base: 0 }] }]);
    expect(result.rows).toEqual([["Memory", "Build", "0", "10", "3", "1", "Running"]]);
    expect(result.text).toContain("Release: 8.");
    const { markers, lanes: drawn, bars } = result.picture!;
    expect(markers.map((marker) => marker.text)).toEqual(["Release"]);
    // The line of the capacity has a step at its change.
    expect(drawn[0]!.limit).toHaveLength(4);
    expect(bars[0]!.used!.h).toBeCloseTo(bars[0]!.box.h / 3, 6);
  });

  it("charts.workLanes refuses a field that a lane, a bar, a change or a marker does not have", async () => {
    const bar = { name: "Build", start: 0, end: 10 };
    for (const lanes of [
      { lanes: [{ name: "Memory", bars: [bar], limit: 4 }] },
      { lanes: [{ name: "Memory", bars: [{ ...bar, color: "red" }] }] },
      { lanes: [{ name: "Memory", bars: [bar], capacitySteps: [{ time: 1, capacity: 2, reason: "night" }] }] },
      { lanes: [{ name: "Memory", bars: [bar] }], markers: [{ name: "Release", time: 1, tone: "good" }] },
    ])
      await expect(call("workLanes", { lanes })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("charts.fan gives the texts, the table and the picture of the functions of the fan, or only the faults of checkFan", async () => {
    let good = 0;
    let wrong = 0;
    await fc.assert(
      fc.asyncProperty(fanArb, fc.option(sizeArb, { nil: undefined }), fc.record({ zero: fc.boolean(), floor: fc.integer({ min: -200, max: 0 }), whole: fc.boolean() }, { requiredKeys: [] }), async (fan, size, rule) => {
        const result = (await call("fan", { fan, size, ...rule })) as FanOutput;
        const faults = checkFan(fan);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ texts: [], head: [], rows: [], picture: null, faults });
          return;
        }
        good += 1;
        const { head, rows } = fanTable(fan);
        expect(asJson(result)).toEqual(
          asJson({ texts: fan.steps.map((_, index) => fanText(fan, fanReadout(fan, index)!)), head, rows, picture: size === undefined ? null : fanPicture(fan, size, rule), faults: [] }),
        );
      }),
      { seed: seedOf("procedures/charts.fan"), numRuns: 200 },
    );
    // The arbitrary gives the two kinds of data, so each branch has its cases.
    expect(Math.min(good, wrong)).toBeGreaterThan(20);
  });

  it("charts.queue gives the text, the table and the picture of the functions of the queue, or only the faults of checkQueue", async () => {
    let good = 0;
    let wrong = 0;
    await fc.assert(
      fc.asyncProperty(queueArb, fc.option(sizeArb, { nil: undefined }), async (queue, size) => {
        const result = (await call("queue", { queue, size })) as QueueOutput;
        const faults = checkQueue(queue);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ text: "", head: [], rows: [], picture: null, faults });
          return;
        }
        good += 1;
        const { head, rows } = queueTable(queue);
        expect(asJson(result)).toEqual(asJson({ text: queueText(queue), head, rows, picture: size === undefined ? null : queuePicture(queue, size), faults: [] }));
      }),
      { seed: seedOf("procedures/charts.queue"), numRuns: 200 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(20);
  });

  it("charts.rhythm gives the text, the exact beats and the picture of the functions of the rhythms, or only the faults of checkRhythms", async () => {
    let good = 0;
    let wrong = 0;
    const parts = fc.array(fc.record({ name: fc.constantFrom("A", "B", "C", "D", "E", "F", ""), beats: fc.oneof({ weight: 9, arbitrary: fc.integer({ min: 1, max: 9 }) }, { weight: 1, arbitrary: fc.constantFrom(0, 65, 2.5) }) }), { maxLength: 3 });
    const rhythmsArb: fc.Arbitrary<Rhythms> = fc.record({ parts, loop: fc.constantFrom(0.5, 2, 3) }, { requiredKeys: ["parts"] });
    const windowArb = fc.record({ from: fc.integer({ min: 0, max: 3 }).map((part) => part / 8), to: fc.integer({ min: 4, max: 8 }).map((part) => part / 8) });
    await fc.assert(
      fc.asyncProperty(rhythmsArb, fc.option(fc.integer({ min: 200, max: 1200 }), { nil: undefined }), fc.option(windowArb, { nil: undefined }), async (rhythms, width, window) => {
        const result = (await call("rhythm", { rhythms, width, window })) as RhythmOutput;
        const faults = checkRhythms(rhythms);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ text: "", beats: [], picture: null, faults });
          return;
        }
        good += 1;
        expect(asJson(result)).toEqual(asJson({ text: rhythmText(rhythms), beats: rhythmBeats(rhythms), picture: width === undefined ? null : rhythmPicture(rhythms, width, window), faults: [] }));
      }),
      { seed: seedOf("procedures/charts.rhythm"), numRuns: 200 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(20);
  });

  it("charts.rhythm gives 3 against 4 with exact times, and refuses a picture with no width", async () => {
    const rhythms: Rhythms = { parts: [{ name: "Right", beats: 3 }, { name: "Left", beats: 4 }], loop: 2 };
    const { beats } = (await call("rhythm", { rhythms })) as RhythmOutput;
    expect(beats.map(({ exact, seconds, parts: names }) => [exact, seconds, names])).toEqual([["0", "0", [0, 1]], ["1/4", "1/2", [1]], ["1/3", "2/3", [0]], ["1/2", "1", [1]], ["2/3", "4/3", [0]], ["3/4", "3/2", [1]]]);
    await expect(call("rhythm", { rhythms, width: 0 })).rejects.toThrow();
  });

  it("charts.dots gives the text, the table and the picture of the functions of the dot plot, or only the faults of checkDots", async () => {
    let good = 0;
    let wrong = 0;
    const width = fc.option(fc.integer({ min: 200, max: 1200 }), { nil: undefined });
    const limits = fc.record({ values: fc.record({ min: fc.integer({ min: -20, max: 20 }), max: fc.integer({ min: 80, max: 200 }) }, { requiredKeys: [] }), floor: fc.constant(0) }, { requiredKeys: [] });
    await fc.assert(
      fc.asyncProperty(dotsArb, width, limits, fc.constantFrom(undefined, "Runs"), async (dots, wide, options, label) => {
        const result = (await call("dots", { dots, width: wide, label, ...options })) as DotsOutput;
        const faults = checkDots(dots);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ text: "", head: [], rows: [], picture: null, html: null, faults });
          return;
        }
        good += 1;
        const format = dotsFormat(dots, options);
        const { head, rows } = dotsTable(dots, format);
        expect(asJson(result)).toEqual(asJson({ text: dotsText(dots, format), head, rows, picture: wide === undefined ? null : dotsPicture(dots, wide, options), html: label === undefined ? null : dotsStill(dots, { label, width: wide, ...options }), faults: [] }));
      }),
      { seed: seedOf("procedures/charts.dots"), numRuns: 200 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(20);
  });

  it("charts.terrain gives the text, the table, the levels and the still of the functions of the terrain, or only the faults of checkTerrain", async () => {
    let good = 0;
    let wrong = 0;
    const colors = { steps: ["#112233", "rgb(1 2 3)"] as const, near: "#fa0", over: "#f00", plate: "#333", limit: "#fff" };
    const cell = fc.record({ row: fc.integer({ min: 0, max: 3 }), column: fc.integer({ min: 0, max: 3 }), value: fc.integer({ min: 0, max: 12 }) });
    const terrains = fc.record({ limits: fc.array(fc.option(fc.integer({ min: 0, max: 12 }), { nil: undefined }), { minLength: 3, maxLength: 4 }), cells: fc.array(cell, { maxLength: 6 }) }).map(({ limits, cells }): TerrainData => ({
      rows: limits.map((limit, id) => ({ id, label: `Job ${String(id)}`, limit })),
      columns: ["a", "b", "c", "d"].map((label, id) => ({ id, label })),
      cells,
      unit: "GB",
    }));
    await fc.assert(
      fc.asyncProperty(terrains, fc.constantFrom(undefined, colors), fc.constantFrom(undefined, "tilt" as const, "flat" as const), async (data, paint, view) => {
        const result = (await call("terrain", { terrain: data, colors: paint, view })) as TerrainOutput;
        const faults = checkTerrain(data);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ text: "", head: [], rows: [], ridges: [], picture: null, faults });
          return;
        }
        good += 1;
        const terrain = terrainOf(data);
        const ridges = terrain.ridges.map(({ id, label, level, values, over }) => ({ id, label, level, values, over }));
        expect(asJson(result)).toEqual(asJson({ text: terrainText(terrain), ...terrainTable(terrain), ridges, picture: paint === undefined ? null : drawTerrain(terrain, { ...paint, steps: [...paint.steps] }, view), faults: [] }));
      }),
      { seed: seedOf("procedures/charts.terrain"), numRuns: 200 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(20);
  });

  it("charts.terrain refuses a color that is not safe in a style, and too many cells", async () => {
    const { input } = CASES.find((each) => each.name === "terrain")! as { input: { terrain: object; colors: object } };
    await expect(call("terrain", { ...input, colors: { ...input.colors, plate: "red}</style><script>" } })).rejects.toThrow();
    const cells = Array.from({ length: TERRAIN_MAX_CELLS + 1 }, () => ({ row: "a", column: 0, value: 1 }));
    await expect(call("terrain", { terrain: { rows: [], columns: [], cells } })).rejects.toThrow();
  });

  it("charts.edgeTower gives the text, the table, the windows and the still of the functions of the towers, and keeps the good edges next to a fault", async () => {
    let good = 0;
    let wrong = 0;
    const colors = { glass: "#1f5fa8", frame: "#345", place: "#ddeeff", run: "#888", text: "#111" };
    const end = fc.integer({ min: 0, max: 5 });
    const graphs = fc
      .record({ clean: fc.boolean(), groups: fc.array(fc.constantFrom("North", "South", null), { minLength: 1, maxLength: 6 }), edges: fc.array(fc.record({ id: fc.integer({ min: 0, max: 30 }), source: end, target: end }), { minLength: 1, maxLength: 9 }) })
      .map(({ clean, groups, edges }): TowerData => ({
        nodes: (clean ? ["North", "North", "North", "South", null, null] : groups).map((group, id) => ({ id, group, label: `Part ${String(id)}` })),
        // The edges of a clean graph go from the first three nodes to the last three nodes, in the two directions.
        edges: clean ? edges.map(({ source, target }, id) => (source > target ? { id, source: source % 3, target: 3 + (target % 3) } : { id, source: 3 + (source % 3), target: target % 3 })) : edges,
      }));
    await fc.assert(
      fc.asyncProperty(graphs, fc.constantFrom(undefined, colors), fc.boolean(), async (data, paint, opened) => {
        const { scene, faults } = towerSceneOf(data);
        const open = opened ? scene!.runs.map(({ id }) => id) : undefined;
        const result = (await call("edgeTower", { data, open, colors: paint })) as EdgeTowerOutput;
        const windows = scene!.runs.flatMap((run) => run.edges.map(({ id, window }) => ({ run: run.id, id, floor: window.floor, column: window.column })));
        if (windows.length > 0 && faults.length > 0) wrong += 1;
        if (windows.length > 0 && faults.length === 0) good += 1;
        expect(result.runs.flatMap((run) => run.edges.map(({ id, floor, column }) => ({ run: run.id, id, floor, column })))).toEqual(windows);
        expect(asJson({ ...result, runs: undefined })).toEqual(asJson({ text: towerText(scene!), ...towerTable(scene!), picture: paint === undefined ? null : drawTowers(scene!, paint, new Set(open)), faults }));
      }),
      { seed: seedOf("procedures/charts.edgeTower"), numRuns: 100 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(10);
  });

  it("charts.edgeTower names the two ends of each edge, and refuses a color that is not safe and too many edges", async () => {
    const { input } = CASES.find((each) => each.name === "edgeTower")! as { input: { data: TowerData; colors: object } };
    const { runs, faults } = (await call("edgeTower", input)) as EdgeTowerOutput;
    expect(runs.map(({ id, from, to }) => ({ id, from, to }))).toEqual([{ id: "Store~c", from: "Store", to: "c" }]);
    expect(runs[0]!.edges.map(({ id, source, target }) => [id, source, target])).toEqual([["e1", "Private name 7f3c", "c"], ["e2", "c", "b"]]);
    expect(faults.map(({ code, part }) => [code, part])).toEqual([["inside", "edges[2]"]]);
    await expect(call("edgeTower", { ...input, colors: { ...input.colors, glass: "red}</style><script>" } })).rejects.toThrow();
    const edges = Array.from({ length: EDGE_TOWER_MAX_EDGES + 1 }, (_, id) => ({ id, source: "a", target: "c" }));
    await expect(call("edgeTower", { data: { ...input.data, edges } })).rejects.toThrow();
  });

  it("charts.edgeTower gives only the faults for a graph with too many places", async () => {
    const nodes = Array.from({ length: 401 }, (_, id) => ({ id }));
    const result = (await call("edgeTower", { data: { nodes, edges: [] } })) as EdgeTowerOutput;
    expect(result).toEqual({ text: "", head: [], rows: [], runs: [], picture: null, faults: [expect.objectContaining({ code: "limit", part: "nodes" })] });
  });

  it("charts.workGraph gives the text, the table, the waiting tasks and the still of the functions of the work graph, or only the faults", async () => {
    let good = 0;
    let wrong = 0;
    const colors = { block: "#dbe4ff", route: "rgb(1 2 3)", text: "#111" };
    const end = fc.integer({ min: 0, max: 5 });
    const graphs = fc.record({ size: fc.integer({ min: 1, max: 6 }), edges: fc.array(fc.record({ source: end, target: end }), { maxLength: 5 }) }).map(({ size, edges }): GraphData => ({ nodes: Array.from({ length: size }, (_, id) => ({ id, label: `Task ${String(id)}` })), edges }));
    await fc.assert(
      fc.asyncProperty(graphs, fc.constantFrom(undefined, colors), fc.constantFrom(undefined, "tilt" as const, "flat" as const), fc.constantFrom(undefined, "down" as const), async (data, paint, view, direction) => {
        const result = (await call("workGraph", { data, colors: paint, view, direction })) as WorkGraphOutput;
        const { graph, faults } = workGraphOf(data, { direction });
        if (graph === undefined) {
          wrong += 1;
          expect(faults.length).toBeGreaterThan(0);
          expect(result).toEqual({ text: "", head: [], rows: [], tasks: [], picture: null, faults });
          return;
        }
        good += 1;
        // The ids are the indexes of the rows here.
        const tasks = graph.blocks.map(({ id, label, needs, waiting }) => ({ id, label, needs, waiting }));
        expect(asJson(result)).toEqual(asJson({ text: workText(graph), ...workTable(graph), tasks, picture: paint === undefined ? null : drawWorkGraph(graph, paint, view), faults: [] }));
      }),
      { seed: seedOf("procedures/charts.workGraph"), numRuns: 100 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(10);
  });

  it("charts.workGraph gives the ids of the waiting tasks, and refuses a color that is not safe and too many edges", async () => {
    const { input } = CASES.find((each) => each.name === "workGraph")! as { input: { data: GraphData; colors: object } };
    expect(((await call("workGraph", input)) as WorkGraphOutput).tasks.map(({ waiting }) => waiting)).toEqual([["b", "c"], ["c"], []]);
    await expect(call("workGraph", { ...input, colors: { ...input.colors, block: "red}</style><script>" } })).rejects.toThrow();
    const edges = Array.from({ length: WORK_GRAPH_MAX_EDGES + 1 }, () => ({ source: "a", target: "b" }));
    await expect(call("workGraph", { data: { ...input.data, edges } })).rejects.toThrow();
  });

  it("charts.waves gives the text, the table, the sequence and the pictures of the functions of the waves, or only the faults of checkWaves", async () => {
    let good = 0;
    let wrong = 0;
    const steps = fc.array(fc.record({ step: fc.integer({ min: 0, max: 20 }), value: fc.integer({ min: -50, max: 150 }) }), { maxLength: 6 });
    const signal = fc.record({ steps, limit: fc.option(fc.record({ near: fc.integer({ min: 40, max: 80 }), over: fc.integer({ min: 78, max: 110 }) }), { nil: undefined }), zero: fc.boolean() });
    const waves = fc.array(signal, { maxLength: 4 }).map((signals): Waves => ({
      signals: signals.map(({ steps: list, limit, zero }, at) => {
        let time = 0;
        return { name: `Signal ${String(at)}`, unit: "%", limit, zero, points: list.map(({ step, value }) => ({ time: (time += step), value })) };
      }),
    }));
    await fc.assert(
      fc.asyncProperty(waves, fc.constantFrom(undefined, { width: 160, height: 40 }), async (data, size) => {
        const result = (await call("waves", { waves: data, size })) as WavesOutput;
        const faults = checkWaves(data);
        if (faults.length > 0) {
          wrong += 1;
          expect(result).toEqual({ text: "", head: [], rows: [], order: [], pictures: null, faults });
          return;
        }
        good += 1;
        const span = wavesSpan(data);
        const pictures = size === undefined ? null : data.signals.map((one) => wavePicture(one, size, span));
        expect(asJson(result)).toEqual(asJson({ text: wavesText(data), ...wavesTable(data), order: wavesOrder(data.signals), pictures, faults: [] }));
      }),
      { seed: seedOf("procedures/charts.waves"), numRuns: 200 },
    );
    expect(Math.min(good, wrong)).toBeGreaterThan(10);
  });

  it("charts.waves tells which signal is over its limit, and it puts this signal first", async () => {
    const points = (value: number): object[] => [{ time: 0, value: 10 }, { time: 1000, value }];
    const limit = { near: 70, over: 90 };
    const { rows, order, text } = (await call("waves", { waves: { signals: [{ name: "Calm", points: points(20), limit }, { name: "Hot", points: points(95), limit }] } })) as WavesOutput;
    expect(rows.map((row) => row[2])).toEqual(["Below the limit", "Over the limit"]);
    expect(order).toEqual([1, 0]);
    expect(text).toContain("Over the limit: 1 of 2.");
    await expect(call("waves", { waves: { signals: [] }, size: { width: 0, height: 10 } })).rejects.toThrow();
  });

  it("charts.dots refuses a picture with no width", async () => {
    await expect(call("dots", { dots: { dots: [{ value: 1 }] }, width: 0 })).rejects.toThrow();
  });

  it.each(["fan", "queue", "lanes", "workLanes"])("charts.%s refuses a picture with no width", async (name) => {
    const { input } = CASES.find((each) => each.name === name)!;
    await expect(call(name, { ...input, size: { width: 0, height: 100 } })).rejects.toThrow();
  });

  it("charts.lanes has the faults of a span that ends before it starts, and no lane", async () => {
    const result = (await call("lanes", { data: { spans: [{ lane: "Hall", start: 2, end: 1 }] } })) as LanesOutput;
    expect([result.lanes, result.rows, result.faults.map((fault) => fault.part)]).toEqual([[], [], ["lanes[0].bars[0].end"]]);
  });

  it("charts.lanes gives the series of each span, and keeps the sequence of the option", async () => {
    const spans = [{ lane: "A", start: 0, end: 1, series: "Failed" }, { lane: "A", start: 1, end: 2 }];
    const result = (await call("lanes", { data: { spans }, series: ["Done", "Failed"] })) as LanesOutput;
    expect(result.series).toEqual(["Done", "Failed", "No series"]);
    expect(result.lanes[0]!.bars.map((bar) => bar.series)).toEqual([1, 2]);
    const plain = (await call("lanes", { data: { spans: [{ lane: "A", start: 0, end: 1 }] } })) as LanesOutput;
    expect([plain.series, plain.lanes[0]!.bars[0]!.series]).toEqual([[], null]);
  });

  it("charts.line keeps the columns of the option series, also for a series with no point", async () => {
    const data = { points: [{ time: 0, value: 1, series: "Actual" }] };
    const result = (await call("line", { data, series: ["Plan", "Actual"] })) as { readonly head: readonly string[] };
    expect(result.head).toEqual(["Time", "Plan", "Actual"]);
  });

  it("charts.line gives each option of the line chart to the table and to the faults", async () => {
    const point = (time: number, value: number, series: string): LinePoint => ({ time, value, series });
    const data: LineData = { points: [point(0, 10, "Limit"), point(1, 4, "Load"), point(2, 20, "Limit"), point(3, 6, "Load")] };
    const choice = { stepped: ["Limit"], titles: { x: "Hour (UTC)", y: "Load (req/s)" }, difference: ["Limit", "Load"] as const };
    expect(await call("line", { data, ...choice })).toEqual(asJson({ ...lineTable(lineSet(data, choice)), faults: [] }));
    const many: LineData = { points: Array.from({ length: LINE_SERIES_LIMIT + 1 }, (_, at) => point(at, at, `S${String(at)}`)) };
    const codes = async (input: object): Promise<unknown> => ((await call("line", { data: many, ...input })) as { readonly faults: readonly { readonly code: string }[] }).faults.map((fault) => fault.code);
    expect([await codes({}), await codes({ muted: ["S0"] })]).toEqual([["series"], []]);
  });

  it("charts.table gives the rows of shapeTableRows for a sort and a filter", async () => {
    const order = fc.record({ sort: fc.record({ field: fc.constantFrom("lane", "start", "none"), descending: fc.boolean() }), filter: fc.constantFrom("", "a", "room 1") }, { requiredKeys: [] });
    const row = fc.record({ lane: fc.constantFrom("Hall A", "Room 1", "Room 12"), start: fc.integer({ min: 0, max: 5 }), end: fc.integer({ min: 5, max: 9 }) });
    await fc.assert(
      fc.asyncProperty(fc.array(row, { maxLength: 8 }), order, async (spans, choice) => {
        const table = tableOf("lanes", { spans });
        const expected = { ...table, parts: table.parts.map((part) => ({ ...part, rows: shapeTableRows(part, choice).map((at) => part.rows[at]) })) };
        expect(await call("table", { shape: "lanes", data: { spans }, ...choice })).toEqual(asJson(expected));
      }),
      { seed: seedOf("procedures/charts.table/order"), numRuns: 200 },
    );
  });

  it("charts.window gives the rows of rowsInWindow, with the counts of the rows", async () => {
    const time = fc.integer({ min: 0, max: 50 });
    const span = fc.record({ start: time, length: time }).map(({ start, length }) => ({ lane: "A", start, end: start + length }));
    const window = fc.option(fc.tuple(time, time).map(([a, b]) => ({ from: Math.min(a, b), to: Math.max(a, b) })));
    await fc.assert(
      fc.asyncProperty(fc.array(span, { maxLength: 12 }), window, async (spans, range) => {
        const kept = rowsInWindow({ spans }, range ?? undefined, shapeTimes("lanes"));
        expect(await call("window", { shape: "lanes", data: { spans }, window: range })).toEqual(asJson({ data: kept, kept: kept.spans.length, total: spans.length, faults: [] }));
      }),
      { seed: seedOf("procedures/charts.window"), numRuns: 200 },
    );
  });

  it("charts.window takes the fields of the time from the input, and has a fault for data with no time", async () => {
    const data = { rows: [{ at: "2026-12-01" }, { at: "2026-12-09" }] };
    const window = { from: Date.UTC(2026, 11, 1), to: Date.UTC(2026, 11, 2) };
    expect(await call("window", { shape: "table", data, window, times: { part: "rows", start: "at" } })).toEqual({ data: { rows: [data.rows[0]] }, kept: 1, total: 2, faults: [] });
    const codes = async (input: object): Promise<unknown> => ((await call("window", { window, ...input })) as WindowOutput).faults.map((fault) => [fault.code, fault.part]);
    expect(await codes({ shape: "table", data })).toEqual([["times", "shape"]]);
    expect(await codes({ shape: "lanes", data })).toEqual([["part", "data.spans"]]);
  });

  it("charts.window gives a reversed window the same rows as the window in its sequence", async () => {
    const data = { points: [0, 1, 2, 3].map((at) => ({ time: at, value: at })) };
    const rows = async (from: number, to: number): Promise<number> => ((await call("window", { shape: "time-series", data, window: { from, to } })) as WindowOutput).kept;
    expect([await rows(1, 2), await rows(2, 1)]).toEqual([2, 2]);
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

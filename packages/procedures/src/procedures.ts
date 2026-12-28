/**
 * The procedures of the charts: `charts.table`, `charts.line`, `charts.lanes`, `charts.workLanes`, `charts.fan`, `charts.queue`, `charts.rhythm`, `charts.heat`, `charts.rollout`, `charts.dag`, `charts.dagSpread` and `charts.dots`.
 * They are also `charts.edgeTower`, `charts.flow`, `charts.held`, `charts.fit`, `charts.terrain`, `charts.waves`, `charts.window` and `charts.workGraph`.
 * Each procedure gives the value of the plain function of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkDag, criticalPath, dagFinishOf, dagKnee, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { checkDots, dotsFormat, dotsPicture, dotsStill, dotsTable, dotsText } from "@mark1russell7/visuals/charts/dots";
import { checkHeat, heatOmissions, heatPicture, heatSet } from "@mark1russell7/visuals/charts/heat";
import { flowModel } from "@mark1russell7/visuals/charts/flow";
import { checkRollout, rolloutRows } from "@mark1russell7/visuals/charts/rollout";
import { checkFan, fanFormat, fanPicture, fanReadout, fanTable, fanText } from "@mark1russell7/visuals/charts/fan";
import { checkLanes, laneBarState, laneCapacity, laneLoad, laneOver, laneStack, lanesHeads, lanesOfSpans, lanesPicture, lanesTable, lanesText } from "@mark1russell7/visuals/charts/lanes";
import { checkQueue, queuePicture, queueTable, queueText } from "@mark1russell7/visuals/charts/queue";
import { RHYTHM_LOOP, checkRhythms, rhythmBeats, rhythmPicture, rhythmText, rhythmWindow } from "@mark1russell7/visuals/charts/rhythm";
import { checkLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { shapeTableRows, tableOf, type ShapeTable } from "@mark1russell7/visuals/charts/table";
import { rowsInWindow, shapeTimes } from "@mark1russell7/visuals/charts/timeline";
import { checkTerrain, drawTerrain, terrainOf, terrainTable, terrainText } from "@mark1russell7/visuals/terrain";
import { drawTowers, towerSceneOf, towerTable, towerText } from "@mark1russell7/visuals/edge-tower";
import { checkWaves, wavePicture, wavesOrder, wavesSpan, wavesTable, wavesText } from "@mark1russell7/visuals/charts/waves";
import { drawWorkGraph, workGraphOf, workTable, workText } from "@mark1russell7/visuals/work-graph";
import { heldPicture, heldScale } from "@mark1russell7/visuals/charts/held";
import { fitChipOf, type FitChip, type FitTone } from "@mark1russell7/visuals/charts/chips";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { edgeTowerInputSchema, edgeTowerOutputSchema, type EdgeTowerInput, type EdgeTowerOutput, workGraphInputSchema, workGraphOutputSchema, type WorkGraphInput, type WorkGraphOutput, terrainInputSchema, terrainOutputSchema, type TerrainInput, type TerrainOutput, wavesInputSchema, wavesOutputSchema, type WavesInput, type WavesOutput, rhythmInputSchema, rhythmOutputSchema, type RhythmInput, type RhythmOutput, dotsInputSchema, dotsOutputSchema, type DotsInput, type DotsOutput, fanInputSchema, fanOutputSchema, queueInputSchema, queueOutputSchema, type FanInput, type FanOutput, type QueueInput, type QueueOutput, fitInputSchema, fitOutputSchema, heldInputSchema, heldOutputSchema, type FitFault, type FitInput, type FitOutput, type HeldInput, type HeldOutput, flowInputSchema, flowOutputSchema, type FlowInput, type FlowOutput, dagInputSchema, dagOutputSchema, dagSpreadInputSchema, dagSpreadOutputSchema, type DagSpreadInput, type DagSpreadOutput, heatInputSchema, heatOutputSchema, type HeatInput, type HeatOutput, lanesInputSchema, lanesOutputSchema, type LanesInput, type LanesOutput, lineInputSchema, lineOutputSchema, rolloutInputSchema, rolloutOutputSchema, tableInputSchema, tableOutputSchema, type DagInput, type DagOutput, type LineInput, type LineOutput, type RolloutInput, type RolloutOutput, type TableInput, windowInputSchema, windowOutputSchema, type WindowInput, type WindowOutput, workLanesInputSchema, workLanesOutputSchema, type WorkLanesInput, type WorkLanesOutput } from "./schemas.ts";
import { observed } from "./telemetry.ts";

/** This function gives the count of the rows of each part of a table. */
const rowCount = (table: ShapeTable): number => table.parts.reduce((count, part) => count + part.rows.length, 0);

/** This function gives the table of the input of `charts.table`. Each part has the rows of `shapeTableRows`, in their sequence. */
function orderedTable(input: TableInput): ShapeTable {
  const table = tableOf(input.shape, input.data);
  if (input.sort === undefined && input.filter === undefined) return table;
  return { ...table, parts: table.parts.map((part) => ({ ...part, rows: shapeTableRows(part, input).map((row) => part.rows[row] ?? []) })) };
}

/** The procedure `charts.table`: the data of a shape as columns and rows, with the value of `tableOf`, and optionally with a sort and a filter. */
export const chartsTable: AnyProcedure = createProcedure()
  .path(["charts", "table"])
  .input(tableInputSchema)
  .output(tableOutputSchema)
  .meta({ description: "Give the data of a shape as tables: the columns with their kinds, one row for each mark, and the faults, optionally with a sort and a filter of the rows", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: TableInput): Promise<ShapeTable> =>
      observed(
        {
          path: ["charts", "table"],
          input: {},
          output: (table: ShapeTable) => ({ "visuals.charts.parts": table.parts.length, "visuals.charts.rows": rowCount(table), "visuals.charts.faults": table.faults.length }),
        },
        () => orderedTable(input),
      ),
  )
  .build();

/** The procedure `charts.line`: the table of a line chart, with the rows of `lineTable` and the faults of `checkLine`. */
export const chartsLine: AnyProcedure = createProcedure()
  .path(["charts", "line"])
  .input(lineInputSchema)
  .output(lineOutputSchema)
  .meta({ description: "Give the table of a line chart, with one row of texts for each time, and the faults of its data", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: LineInput): Promise<LineOutput> =>
      observed(
        {
          path: ["charts", "line"],
          input: { "visuals.charts.points": input.data.points.length },
          output: (result: LineOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => {
          const choice = { difference: input.difference, references: input.references, series: input.series };
          return { ...lineTable(lineSet(input.data, choice)), faults: checkLine(input.data, choice) };
        },
      ),
  )
  .build();

/**
 * The procedure `charts.lanes`: the lanes of the data of the shape `lanes`, with the map of `lanesOfSpans`.
 * Each row of the data has one bar, in the lane that the row names. The output also has the text of `lanesText`, the rows of `lanesTable` and the faults of `checkLanes`.
 * With a size in the input, it has the picture of `lanesPicture`.
 */
export const chartsLanes: AnyProcedure = createProcedure()
  .path(["charts", "lanes"])
  .input(lanesInputSchema)
  .output(lanesOutputSchema)
  .meta({ description: "Give the lanes of spans of time: one bar for each row in the lane of the row, the text and the table of the bars in UTC, the picture for a size, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: LanesInput): Promise<LanesOutput> =>
      observed(
        {
          path: ["charts", "lanes"],
          input: { "visuals.charts.spans": input.data.spans.length },
          output: (result: LanesOutput) => ({ "visuals.charts.lanes": result.lanes.length, "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => {
          const { lanes, rows } = lanesOfSpans(input.data, input);
          const faults = checkLanes(lanes);
          const table = lanesTable(lanes);
          if (faults.length > 0) return { lanes: [], series: [], text: "", head: table.head, rows: [], picture: null, faults };
          let at = 0;
          const bars = lanes.lanes.map((lane) => ({ name: lane.name, bars: lane.bars.map((bar) => ({ row: rows[at++] ?? -1, name: bar.name, start: bar.start, end: bar.end, series: bar.group ?? null })) }));
          return { lanes: bars, series: lanes.groups ?? [], text: lanesText(lanes), ...table, picture: input.size === undefined ? null : lanesPicture(lanes, input.size), faults };
        },
      ),
  )
  .build();

/** This function gives the output of `charts.workLanes`. Data with a fault gives only the faults of `checkLanes`. */
function workLanesOutput({ lanes, size }: WorkLanesInput): WorkLanesOutput {
  const faults = checkLanes(lanes);
  if (faults.length > 0) return { lanes: [], text: "", head: [], rows: [], picture: null, faults };
  const heads = lanesHeads(lanes);
  const { now } = lanes;
  return {
    lanes: lanes.lanes.map((lane, at) => {
      const bases = laneStack(lane.bars);
      const running = lane.bars.filter((bar) => bar.planned !== true);
      return {
        name: lane.name,
        head: heads[at] ?? lane.name,
        capacity: (now === undefined ? lane.capacity : laneCapacity(lane, now)) ?? null,
        load: now === undefined ? null : laneLoad(running, now),
        over: laneOver(lane),
        bars: lane.bars.map((bar, index) => ({ state: laneBarState(bar, now) ?? null, base: bases[index] ?? 0 })),
      };
    }),
    text: lanesText(lanes),
    ...lanesTable(lanes),
    picture: size === undefined ? null : lanesPicture(lanes, size),
    faults,
  };
}

/**
 * The procedure `charts.workLanes`: lanes of work with a capacity, sizes and planned bars, with the values of the functions of the lanes.
 * `charts.lanes` takes the rows of the shape `lanes`, and a row of that shape has no size and no plan.
 */
export const chartsWorkLanes: AnyProcedure = createProcedure()
  .path(["charts", "workLanes"])
  .input(workLanesInputSchema)
  .output(workLanesOutputSchema)
  .meta({ description: "Give the lanes of work on resources with a capacity: the load now, the spans above the capacity, the place of each bar, the text, the table, the picture for a size, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: WorkLanesInput): Promise<WorkLanesOutput> =>
      observed(
        {
          path: ["charts", "workLanes"],
          input: { "visuals.charts.lanes": input.lanes.lanes.length },
          output: (result: WorkLanesOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.over": result.lanes.reduce((count, lane) => count + lane.over.length, 0), "visuals.charts.faults": result.faults.length }),
        },
        () => workLanesOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.fan`. Data with a fault gives only the faults of `checkFan`. */
function fanOutput({ fan, size, zero, floor, whole }: FanInput): FanOutput {
  const faults = checkFan(fan);
  if (faults.length > 0) return { texts: [], head: [], rows: [], picture: null, faults };
  // The two functions of the texts read the full fan, so each step uses the same two.
  const format = fanFormat(fan);
  const texts = fan.steps.flatMap((_, index) => {
    const readout = fanReadout(fan, index);
    return readout === undefined ? [] : [fanText(fan, readout, format)];
  });
  return { texts, ...fanTable(fan, format), picture: size === undefined ? null : fanPicture(fan, size, { zero, floor, whole }), faults };
}

/** The procedure `charts.fan`: the texts and the table of a fan of quantiles, its picture for a size, and its faults. */
export const chartsFan: AnyProcedure = createProcedure()
  .path(["charts", "fan"])
  .input(fanInputSchema)
  .output(fanOutputSchema)
  .meta({ description: "Give a fan of quantiles: one text and one row of a table for each step, the picture for a size, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: FanInput): Promise<FanOutput> =>
      observed(
        {
          path: ["charts", "fan"],
          input: { "visuals.charts.points": input.fan.steps.length },
          output: (result: FanOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => fanOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.dots`. Data with a fault gives only the faults of `checkDots`. */
function dotsOutput({ dots, width, label, values, floor }: DotsInput): DotsOutput {
  const faults = checkDots(dots);
  if (faults.length > 0) return { text: "", head: [], rows: [], picture: null, html: null, faults };
  const options = { values, floor };
  const format = dotsFormat(dots, options);
  const html = label === undefined ? null : dotsStill(dots, { ...options, label, width });
  return { text: dotsText(dots, format), ...dotsTable(dots, format), picture: width === undefined ? null : dotsPicture(dots, width, options), html, faults };
}

/** The procedure `charts.dots`: the text and the table of runs in rows on one axis, and the faults. A width gives the picture, and a label gives the HTML text. */
export const chartsDots: AnyProcedure = createProcedure()
  .path(["charts", "dots"])
  .input(dotsInputSchema)
  .output(dotsOutputSchema)
  .meta({ description: "Give runs in rows on one axis: the text, one row of a table for each run, the picture for a width, the HTML text for a name, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: DotsInput): Promise<DotsOutput> =>
      observed(
        {
          path: ["charts", "dots"],
          input: { "visuals.charts.points": input.dots.dots.length },
          output: (result: DotsOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => dotsOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.queue`. Data with a fault gives only the faults of `checkQueue`. */
function queueOutput({ queue, size }: QueueInput): QueueOutput {
  const faults = checkQueue(queue);
  if (faults.length > 0) return { text: "", head: [], rows: [], picture: null, faults };
  return { text: queueText(queue), ...queueTable(queue), picture: size === undefined ? null : queuePicture(queue, size), faults };
}

/** The procedure `charts.queue`: the text and the table of a queue in the order of service, its picture for a size, and its faults. */
export const chartsQueue: AnyProcedure = createProcedure()
  .path(["charts", "queue"])
  .input(queueInputSchema)
  .output(queueOutputSchema)
  .meta({ description: "Give a queue in the order of service: its text, one row of a table for each item, the picture for a size, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: QueueInput): Promise<QueueOutput> =>
      observed(
        {
          path: ["charts", "queue"],
          input: { "visuals.charts.items": input.queue.items.length },
          output: (result: QueueOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => queueOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.rhythm`. Data with a fault gives only the faults of `checkRhythms`. */
function rhythmOutput({ rhythms, width, window }: RhythmInput): RhythmOutput {
  const faults = checkRhythms(rhythms);
  if (faults.length > 0) return { text: "", beats: [], picture: null, faults };
  const { from, to } = window ?? RHYTHM_LOOP;
  const shown = rhythmWindow((from + to) / 2, to - from);
  return { text: rhythmText(rhythms), beats: rhythmBeats(rhythms), picture: width === undefined ? null : rhythmPicture(rhythms, width, shown), faults };
}

/** The procedure `charts.rhythm`: the beats of the rhythms of one loop with their exact times, the text, the picture for a width, and the faults. */
export const chartsRhythm: AnyProcedure = createProcedure()
  .path(["charts", "rhythm"])
  .input(rhythmInputSchema)
  .output(rhythmOutputSchema)
  .meta({ description: "Give the beats of the rhythms of one loop in order: the exact time of each as a fraction, the rhythms that share it, the text, the picture for a width and a part of the loop, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: RhythmInput): Promise<RhythmOutput> =>
      observed(
        {
          path: ["charts", "rhythm"],
          input: { "visuals.charts.parts": input.rhythms.parts.length },
          output: (result: RhythmOutput) => ({ "visuals.charts.rows": result.beats.length, "visuals.charts.faults": result.faults.length }),
        },
        () => rhythmOutput(input),
      ),
  )
  .build();

/** The size of the picture of `charts.heat`. The output has no geometry, so the width does not change a value of the output. */
const NO_SIZE = { width: 0, height: 0 };

/**
 * This function gives the output of `charts.heat` from the picture of `heatPicture`, with no geometry.
 * Data with a fault gives only the faults and the omissions.
 */
function heatOutput(input: HeatInput): HeatOutput {
  const options = { steps: input.steps, whole: input.whole };
  const faults = checkHeat(input.data);
  const omitted = heatOmissions(options);
  if (faults.length > 0) return { rows: [], columns: [], steps: [], legend: [], cells: [], omitted, faults };
  const set = heatSet(input.data);
  const picture = heatPicture(input.data, set, NO_SIZE, options);
  const cells = picture.cells.map(({ row, column, value, step, level, text }) => ({ row, column, value: value ?? null, step: step ?? null, level: level ?? null, text }));
  return { rows: set.rows, columns: set.columns, steps: picture.scale.steps, legend: picture.legend, cells, omitted, faults };
}

/** The procedure `charts.heat`: the color scale, the legend and the cells of a heat map of the shape `matrix`, with `heatPicture` and `checkHeat`. */
export const chartsHeat: AnyProcedure = createProcedure()
  .path(["charts", "heat"])
  .input(heatInputSchema)
  .output(heatOutputSchema)
  .meta({ description: "Give the steps of the color scale, the legend and one cell for each pair of a row and a column of a heat map, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: HeatInput): Promise<HeatOutput> =>
      observed(
        {
          path: ["charts", "heat"],
          input: { "visuals.charts.items": input.data.cells.length },
          output: (result: HeatOutput) => ({ "visuals.charts.cells": result.cells.length, "visuals.charts.steps": result.steps.length, "visuals.charts.faults": result.faults.length }),
        },
        () => heatOutput(input),
      ),
  )
  .build();

/** The procedure `charts.rollout`: the table of the policies over the sampled futures, with the values of `rolloutRows`. */
export const chartsRollout: AnyProcedure = createProcedure()
  .path(["charts", "rollout"])
  .input(rolloutInputSchema)
  .output(rolloutOutputSchema)
  .meta({ description: "Give the mean cost, the quantiles and the opportunity cost of each policy over sampled futures, at a cost weight", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: RolloutInput): Promise<RolloutOutput> =>
      observed(
        {
          path: ["charts", "rollout"],
          input: { "visuals.charts.policies": input.rollout.policies.length },
          output: (result: RolloutOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => {
          const faults = checkRollout(input.rollout, input.weight);
          return { rows: faults.length > 0 ? [] : rolloutRows(input.rollout, input.weight), faults };
        },
      ),
  )
  .build();

/** The procedure `charts.dag`: the critical path of a task graph for each count of workers, with `criticalPath` and `dagKnee`. */
export const chartsDag: AnyProcedure = createProcedure()
  .path(["charts", "dag"])
  .input(dagInputSchema)
  .output(dagOutputSchema)
  .meta({ description: "Give the critical path of a task graph for each count of workers, and the count after which more workers save little", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: DagInput): Promise<DagOutput> =>
      observed(
        {
          path: ["charts", "dag"],
          input: { "visuals.charts.tasks": input.dag.tasks.length },
          output: (result: DagOutput) => ({ "visuals.charts.paths": result.paths.length, "visuals.charts.faults": result.faults.length }),
        },
        () => {
          const faults = checkDag(input.dag);
          if (faults.length > 0) return { paths: [], knee: null, faults };
          const { tasks, finish } = input.dag;
          return { paths: finish.map((result) => ({ workers: result.workers, path: criticalPath(tasks, result.critical) })), knee: dagKnee(finish) ?? null, faults };
        },
      ),
  )
  .build();

/** The procedure `charts.dagSpread`: the result and the spread of the finish of the runs with one count of workers, with `dagFinishOf` and `dagSpread`. */
export const chartsDagSpread: AnyProcedure = createProcedure()
  .path(["charts", "dagSpread"])
  .input(dagSpreadInputSchema)
  .output(dagSpreadOutputSchema)
  .meta({ description: "Give the quantiles, the critical shares and the spread of the finish of the runs of a task graph with one count of workers", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: DagSpreadInput): Promise<DagSpreadOutput> =>
      observed(
        {
          path: ["charts", "dagSpread"],
          input: { "visuals.charts.runs": input.runs.length },
          output: (result: DagSpreadOutput) => ({ "visuals.charts.bins": result.spread?.bins.length ?? 0 }),
        },
        () => {
          const finish = dagFinishOf(input.workers, input.runs);
          return { finish, spread: dagSpread(finish.ends ?? [], input.bins) ?? null };
        },
      ),
  )
  .build();

/** The procedure `charts.flow`: the columns of the nodes, their heights and the bands of a flow, with `flowModel`. Data with a fault gives the faults of `checkFlow` and no model. */
export const chartsFlow: AnyProcedure = createProcedure()
  .path(["charts", "flow"])
  .input(flowInputSchema)
  .output(flowOutputSchema)
  .meta({ description: "Give the columns of the nodes, their heights and the bands of a flow of amounts from sources to targets, or the faults of its data", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: FlowInput): Promise<FlowOutput> =>
      observed(
        {
          path: ["charts", "flow"],
          input: { "visuals.charts.links": input.data.links.length },
          output: (result: FlowOutput) => ({ "visuals.charts.nodes": result.model?.nodes.length ?? 0, "visuals.charts.crossings": result.model?.crossings ?? 0, "visuals.charts.faults": result.faults.length }),
        },
        () => {
          const made = flowModel(input.data, { size: input.size, nodeWidth: input.nodeWidth, gap: input.gap, sweeps: input.sweeps });
          return made.tag === "ok" ? { model: made.value, faults: [] } : { model: null, faults: made.error };
        },
      ),
  )
  .build();

/** The procedure `charts.held`: the picture of each held bar of a table on one track length, with `heldScale` and `heldPicture`. */
export const chartsHeld: AnyProcedure = createProcedure()
  .path(["charts", "held"])
  .input(heldInputSchema)
  .output(heldOutputSchema)
  .meta({ description: "Give the picture and the text of each held bar of a table: the held amount, the need, the gap and the best case on one track", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: HeldInput): Promise<HeldOutput> =>
      observed(
        {
          path: ["charts", "held"],
          input: { "visuals.charts.bars": input.bars.length },
          output: (result: HeldOutput) => ({ "visuals.charts.short": result.pictures.filter((picture) => picture.state === "short").length, "visuals.charts.faults": result.faults }),
        },
        () => {
          const scale = input.scale ?? heldScale(input.bars);
          const pictures = input.bars.map((bar) => heldPicture(bar, scale));
          return { scale, pictures, faults: pictures.filter((picture) => picture.state === "fault").length };
        },
      ),
  )
  .build();

/** The procedure `charts.fit`: the word and the tone that the view of each fit chip shows, with `fitChipOf`. */
export const chartsFit: AnyProcedure = createProcedure()
  .path(["charts", "fit"])
  .input(fitInputSchema)
  .output(fitOutputSchema)
  .meta({ description: "Give the word and the tone of the status palette of each fit chip, and the faults of a chip with no word or a wrong tone", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: FitInput): Promise<FitOutput> =>
      observed(
        {
          path: ["charts", "fit"],
          input: { "visuals.charts.chips": input.chips.length },
          output: (result: FitOutput) => ({ "visuals.charts.faults": result.faults.length }),
        },
        () => {
          const chips: FitChip[] = [];
          const faults: FitFault[] = [];
          input.chips.forEach((chip, index) => {
            // The input tone is any text: `fitChipOf` gives a fault and the tone `unknown` for a tone that the palette does not have.
            const shown = fitChipOf({ word: chip.word, tone: chip.tone as FitTone });
            chips.push(shown.chip);
            for (const fault of shown.faults) faults.push({ index, part: fault.part, message: fault.message });
          });
          return { chips, faults };
        },
      ),
  )
  .build();

/** This function gives the output of `charts.window` with `rowsInWindow`. */
function windowOutput({ shape, data, window, times = shapeTimes(shape) }: WindowInput): WindowOutput {
  if (times === undefined) return { data, kept: 0, total: 0, faults: [{ code: "times", part: "shape", message: `the shape ${shape} has no fields of the time: give them in times` }] };
  const rows = data[times.part];
  if (!Array.isArray(rows)) return { data, kept: 0, total: 0, faults: [{ code: "part", part: `data.${times.part}`, message: `the data has no array ${times.part}` }] };
  const next = rowsInWindow(data, window ?? undefined, times);
  return { data: next, kept: (next[times.part] as readonly unknown[]).length, total: rows.length, faults: [] };
}

/** The procedure `charts.window`: the rows of a shape in a window of time, with `rowsInWindow`. A page gives the output to each viewer that follows a timeline. */
export const chartsWindow: AnyProcedure = createProcedure()
  .path(["charts", "window"])
  .input(windowInputSchema)
  .output(windowOutputSchema)
  .meta({ description: "Give the data of a shape with only the rows in a window of time, the count of these rows, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: WindowInput): Promise<WindowOutput> =>
      observed(
        {
          path: ["charts", "window"],
          input: {},
          output: (result: WindowOutput) => ({ "visuals.charts.rows": result.total, "visuals.charts.kept": result.kept, "visuals.charts.faults": result.faults.length }),
        },
        () => windowOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.terrain`. Data with a fault gives only the faults of `checkTerrain`. */
function terrainOutput({ terrain: data, colors, view }: TerrainInput): TerrainOutput {
  const faults = checkTerrain(data);
  if (faults.length > 0) return { text: "", head: [], rows: [], ridges: [], picture: null, faults };
  const terrain = terrainOf(data);
  const ridges = terrain.ridges.map(({ id, label, level, values, over }) => ({ id, label, level, values, over }));
  return { text: terrainText(terrain), ...terrainTable(terrain), ridges, picture: colors === undefined ? null : drawTerrain(terrain, colors, view), faults };
}

/** The procedure `charts.terrain`: one ridge for each row against its limit, as a text and a table, and the faults. A set of colors gives the picture as SVG. */
export const chartsTerrain: AnyProcedure = createProcedure()
  .path(["charts", "terrain"])
  .input(terrainInputSchema)
  .output(terrainOutputSchema)
  .meta({ description: "Give a terrain of values, for example the memory of each job over time against its limit: the text and the level of each ridge, a table with one row for each ridge, the picture as SVG for a set of colors, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: TerrainInput): Promise<TerrainOutput> =>
      observed(
        {
          path: ["charts", "terrain"],
          input: { "visuals.charts.points": input.terrain.cells.length },
          output: (result: TerrainOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => terrainOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.waves`. Data with a fault gives only the faults of `checkWaves`. */
function wavesOutput({ waves, size }: WavesInput): WavesOutput {
  const faults = checkWaves(waves);
  if (faults.length > 0) return { text: "", head: [], rows: [], order: [], pictures: null, faults };
  const span = wavesSpan(waves);
  const pictures = size === undefined ? null : waves.signals.map((signal) => wavePicture(signal, size, span));
  return { text: wavesText(waves), ...wavesTable(waves), order: wavesOrder(waves.signals), pictures, faults };
}

/** The procedure `charts.waves`: the state of live signals against their limits, as a text and a table, and the faults. A size gives the picture of each signal. */
export const chartsWaves: AnyProcedure = createProcedure()
  .path(["charts", "waves"])
  .input(wavesInputSchema)
  .output(wavesOutputSchema)
  .meta({ description: "Give live signals against their limits: the text, one row of a table for each signal, the sequence with the worst signal first, the picture of each signal for a size, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: WavesInput): Promise<WavesOutput> =>
      observed(
        {
          path: ["charts", "waves"],
          input: { "visuals.charts.points": input.waves.signals.reduce((sum, signal) => sum + signal.points.length, 0) },
          output: (result: WavesOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => wavesOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.workGraph`. Data with a fault gives only the faults of the graph chart. */
function workGraphOutput({ data, direction, colors, view }: WorkGraphInput): WorkGraphOutput {
  const { graph, faults } = workGraphOf(data, { direction });
  if (graph === undefined) return { text: "", head: [], rows: [], tasks: [], picture: null, faults };
  const tasks = graph.blocks.map(({ id, label, needs, waiting }) => ({ id, label, needs, waiting: waiting.map((at) => graph.blocks[at]!.id) }));
  return { text: workText(graph), ...workTable(graph), tasks, picture: colors === undefined ? null : drawWorkGraph(graph, colors, view), faults };
}

/** The procedure `charts.workGraph`: the tasks that wait for each task of a graph, directly or through a different task. A set of colors gives the picture as SVG. */
export const chartsWorkGraph: AnyProcedure = createProcedure()
  .path(["charts", "workGraph"])
  .input(workGraphInputSchema)
  .output(workGraphOutputSchema)
  .meta({ description: "Give a work graph, where the target of an edge waits for its source: the tasks that wait for each task directly or through a different task, a text and a table with the task that the most tasks wait for first, the picture as SVG for a set of colors, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: WorkGraphInput): Promise<WorkGraphOutput> =>
      observed(
        {
          path: ["charts", "workGraph"],
          input: { "visuals.charts.points": input.data.nodes.length + input.data.edges.length },
          output: (result: WorkGraphOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => workGraphOutput(input),
      ),
  )
  .build();

/** This function gives the output of `charts.edgeTower`. An edge with a fault gives its fault, and the other edges keep their towers. */
function edgeTowerOutput({ data, open, colors }: EdgeTowerInput): EdgeTowerOutput {
  const { scene, faults } = towerSceneOf(data);
  if (scene === undefined) return { text: "", head: [], rows: [], runs: [], picture: null, faults };
  const runs = scene.runs.map(({ id, from, to, edges }) => ({
    id,
    from: scene.places[from]!.label,
    to: scene.places[to]!.label,
    edges: edges.map((edge) => ({ id: edge.id, label: edge.label, source: edge.source, target: edge.target, floor: edge.window.floor, column: edge.window.column })),
  }));
  return { text: towerText(scene), ...towerTable(scene), runs, picture: colors === undefined ? null : drawTowers(scene, colors, new Set(open)), faults };
}

/** The procedure `charts.edgeTower`: the edges between the same two places as one run, with one window for each edge. A set of colors gives the picture as SVG. */
export const chartsEdgeTower: AnyProcedure = createProcedure()
  .path(["charts", "edgeTower"])
  .input(edgeTowerInputSchema)
  .output(edgeTowerOutputSchema)
  .meta({ description: "Give the edges between the same two places of a graph as one tower with one window for each edge: the runs with the floor and the place of each window, a text and a table with the two ends of each edge, the picture as SVG for a set of colors, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: EdgeTowerInput): Promise<EdgeTowerOutput> =>
      observed(
        {
          path: ["charts", "edgeTower"],
          input: { "visuals.charts.points": input.data.nodes.length + input.data.edges.length },
          output: (result: EdgeTowerOutput) => ({ "visuals.charts.rows": result.rows.length, "visuals.charts.faults": result.faults.length }),
        },
        () => edgeTowerOutput(input),
      ),
  )
  .build();

/** The procedures of the package, in the order of their paths. */
export const chartsProcedures: readonly AnyProcedure[] = [chartsDag, chartsDagSpread, chartsDots, chartsEdgeTower, chartsFan, chartsFit, chartsFlow, chartsHeat, chartsHeld, chartsLanes, chartsLine, chartsQueue, chartsRhythm, chartsRollout, chartsTable, chartsTerrain, chartsWaves, chartsWindow, chartsWorkGraph, chartsWorkLanes];

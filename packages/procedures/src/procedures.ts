/**
 * The procedures of the charts: `charts.table`, `charts.line`, `charts.lanes`, `charts.rollout`, `charts.dag`, `charts.dagSpread` and `charts.flow`. Each procedure gives the value of the plain function of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkDag, criticalPath, dagFinishOf, dagKnee, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { flowModel } from "@mark1russell7/visuals/charts/flow";
import { checkRollout, rolloutRows } from "@mark1russell7/visuals/charts/rollout";
import { checkLanes, lanesOfSpans, lanesTable } from "@mark1russell7/visuals/charts/lanes";
import { checkLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { tableOf, type ShapeTable } from "@mark1russell7/visuals/charts/table";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { flowInputSchema, flowOutputSchema, type FlowInput, type FlowOutput, dagInputSchema, dagOutputSchema, dagSpreadInputSchema, dagSpreadOutputSchema, type DagSpreadInput, type DagSpreadOutput, lanesInputSchema, lanesOutputSchema, type LanesInput, type LanesOutput, lineInputSchema, lineOutputSchema, rolloutInputSchema, rolloutOutputSchema, tableInputSchema, tableOutputSchema, type DagInput, type DagOutput, type LineInput, type LineOutput, type RolloutInput, type RolloutOutput, type TableInput } from "./schemas.ts";
import { observed } from "./telemetry.ts";

/** This function gives the count of the rows of each part of a table. */
const rowCount = (table: ShapeTable): number => table.parts.reduce((count, part) => count + part.rows.length, 0);

/** The procedure `charts.table`: the data of a shape as columns and rows, with the value of `tableOf`. */
export const chartsTable: AnyProcedure = createProcedure()
  .path(["charts", "table"])
  .input(tableInputSchema)
  .output(tableOutputSchema)
  .meta({ description: "Give the data of a shape as tables: the columns with their kinds, one row for each mark, and the faults", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: TableInput): Promise<ShapeTable> =>
      observed(
        {
          path: ["charts", "table"],
          input: {},
          output: (table: ShapeTable) => ({ "visuals.charts.parts": table.parts.length, "visuals.charts.rows": rowCount(table), "visuals.charts.faults": table.faults.length }),
        },
        () => tableOf(input.shape, input.data),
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
          const choice = { difference: input.difference, references: input.references };
          return { ...lineTable(lineSet(input.data, choice)), faults: checkLine(input.data, choice) };
        },
      ),
  )
  .build();

/**
 * The procedure `charts.lanes`: the lanes of the data of the shape `lanes`, with the map of `lanesOfSpans`.
 * Each row of the data has one bar, in the lane that the row names. The output also has the rows of `lanesTable` and the faults of `checkLanes`.
 */
export const chartsLanes: AnyProcedure = createProcedure()
  .path(["charts", "lanes"])
  .input(lanesInputSchema)
  .output(lanesOutputSchema)
  .meta({ description: "Give the lanes of spans of time: one bar for each row in the lane of the row, the table of the bars in UTC, and the faults", output: "json", effects: PURE_EFFECTS })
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
          if (faults.length > 0) return { lanes: [], head: table.head, rows: [], faults };
          let at = 0;
          const bars = lanes.lanes.map((lane) => ({ name: lane.name, bars: lane.bars.map((bar) => ({ row: rows[at++] ?? -1, name: bar.name, start: bar.start, end: bar.end })) }));
          return { lanes: bars, ...table, faults };
        },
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

/** The procedures of the package, in the order of their paths. */
export const chartsProcedures: readonly AnyProcedure[] = [chartsDag, chartsDagSpread, chartsFlow, chartsLanes, chartsLine, chartsRollout, chartsTable];

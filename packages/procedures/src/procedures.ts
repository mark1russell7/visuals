/**
 * The procedures of the charts: `charts.table`, `charts.line`, `charts.heat`, `charts.rollout`, `charts.dag` and `charts.dagSpread`. Each procedure gives the value of the plain function of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkDag, criticalPath, dagFinishOf, dagKnee, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { checkHeat, heatOmissions, heatPicture, heatSet } from "@mark1russell7/visuals/charts/heat";
import { checkRollout, rolloutRows } from "@mark1russell7/visuals/charts/rollout";
import { checkLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { tableOf, type ShapeTable } from "@mark1russell7/visuals/charts/table";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { dagInputSchema, dagOutputSchema, dagSpreadInputSchema, dagSpreadOutputSchema, type DagSpreadInput, type DagSpreadOutput, heatInputSchema, heatOutputSchema, type HeatInput, type HeatOutput, lineInputSchema, lineOutputSchema, rolloutInputSchema, rolloutOutputSchema, tableInputSchema, tableOutputSchema, type DagInput, type DagOutput, type LineInput, type LineOutput, type RolloutInput, type RolloutOutput, type TableInput } from "./schemas.ts";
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

/** The procedures of the package, in the order of their paths. */
export const chartsProcedures: readonly AnyProcedure[] = [chartsDag, chartsDagSpread, chartsHeat, chartsLine, chartsRollout, chartsTable];

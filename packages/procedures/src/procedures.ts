/**
 * The procedures of the charts: `charts.table`, `charts.line`, `charts.rollout`, `charts.dag`, `charts.dagSpread`, `charts.held` and `charts.fit`. Each procedure gives the value of the plain function of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkDag, criticalPath, dagFinishOf, dagKnee, dagSpread } from "@mark1russell7/visuals/charts/dag";
import { checkRollout, rolloutRows } from "@mark1russell7/visuals/charts/rollout";
import { checkLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { tableOf, type ShapeTable } from "@mark1russell7/visuals/charts/table";
import { heldPicture, heldScale } from "@mark1russell7/visuals/charts/held";
import { fitChipOf, type FitChip, type FitTone } from "@mark1russell7/visuals/charts/chips";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { fitInputSchema, fitOutputSchema, heldInputSchema, heldOutputSchema, type FitFault, type FitInput, type FitOutput, type HeldInput, type HeldOutput, dagInputSchema, dagOutputSchema, dagSpreadInputSchema, dagSpreadOutputSchema, type DagSpreadInput, type DagSpreadOutput, lineInputSchema, lineOutputSchema, rolloutInputSchema, rolloutOutputSchema, tableInputSchema, tableOutputSchema, type DagInput, type DagOutput, type LineInput, type LineOutput, type RolloutInput, type RolloutOutput, type TableInput } from "./schemas.ts";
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

/** The procedures of the package, in the order of their paths. */
export const chartsProcedures: readonly AnyProcedure[] = [chartsDag, chartsDagSpread, chartsFit, chartsHeld, chartsLine, chartsRollout, chartsTable];

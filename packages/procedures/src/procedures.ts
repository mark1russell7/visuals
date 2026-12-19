/**
 * The procedures of the charts: `charts.table` and `charts.line`. Each procedure gives the value of the plain function of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { tableOf, type ShapeTable } from "@mark1russell7/visuals/charts/table";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { lineInputSchema, lineOutputSchema, tableInputSchema, tableOutputSchema, type LineInput, type LineOutput, type TableInput } from "./schemas.ts";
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

/** The procedures of the package, in the order of their paths. */
export const chartsProcedures: readonly AnyProcedure[] = [chartsLine, chartsTable];

/**
 * The schemas of the inputs and the outputs of the procedures. Each schema has the type of the plain function of `@mark1russell7/visuals`.
 * Thus a field of the plain function with a different type is an error of the compiler.
 */
import type { LineData, LineFault, LineTable } from "@mark1russell7/visuals/charts/line";
import type { ChartReference } from "@mark1russell7/visuals/charts/core";
import type { ShapeCell, ShapeTable, ShapeTableColumn, ShapeTableFault, ShapeTablePart } from "@mark1russell7/visuals/charts/table";
import * as z from "zod";

/** The input of `charts.table`: the id of a shape and its data. */
export interface TableInput {
  /** The id of the shape of the data, for example `graph` or `time-series`. */
  readonly shape: string;
  /** The data of the shape. A value of a wrong form gives a fault in the table, not a refusal. */
  readonly data?: unknown;
}

/** The schema of the input of `charts.table`. */
export const tableInputSchema: z.ZodType<TableInput> = z.object({ shape: z.string(), data: z.unknown() }).strict();

const cellSchema: z.ZodType<ShapeCell> = z.union([z.string(), z.number(), z.boolean(), z.object({ lat: z.number(), lon: z.number() }), z.null()]);

const columnSchema: z.ZodType<ShapeTableColumn> = z.object({
  field: z.string(),
  name: z.string(),
  kind: z.enum(["number", "text", "key", "time", "point", "value"]),
});

const partSchema: z.ZodType<ShapeTablePart> = z.object({
  name: z.string(),
  title: z.string(),
  columns: z.array(columnSchema),
  rows: z.array(z.array(cellSchema)),
});

const tableFaultSchema: z.ZodType<ShapeTableFault> = z.object({ code: z.enum(["shape", "data", "part", "row"]), part: z.string(), message: z.string() });

/** The schema of the output of `charts.table`: the value of `tableOf`. */
export const tableOutputSchema: z.ZodType<ShapeTable> = z.object({
  shape: z.string(),
  title: z.string(),
  parts: z.array(partSchema),
  faults: z.array(tableFaultSchema),
});

/** The input of `charts.line`: the points of the chart, and optionally the difference curve and the reference lines. */
export interface LineInput {
  readonly data: LineData;
  /** The names of the two series of the difference curve. */
  readonly difference?: readonly [string, string] | undefined;
  /** The reference lines, for example a target and a limit. */
  readonly references?: readonly ChartReference[] | undefined;
}

const pointSchema = z.object({
  time: z.number(),
  value: z.number(),
  series: z.string().nullish(),
  lo: z.number().nullish(),
  hi: z.number().nullish(),
});

/** The schema of the input of `charts.line`. */
export const lineInputSchema: z.ZodType<LineInput> = z
  .object({
    data: z.object({ points: z.array(pointSchema) }),
    difference: z.tuple([z.string(), z.string()]).optional(),
    references: z.array(z.object({ name: z.string(), value: z.number(), alert: z.boolean().optional() })).optional(),
  })
  .strict();

/** The output of `charts.line`: the head and the rows of `lineTable`, and the faults of `checkLine`. */
export interface LineOutput extends LineTable {
  readonly faults: readonly LineFault[];
}

/** The schema of the output of `charts.line`. */
export const lineOutputSchema: z.ZodType<LineOutput> = z.object({
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  faults: z.array(z.object({ code: z.enum(["number", "time", "band", "series", "difference"]), part: z.string(), message: z.string() })),
});

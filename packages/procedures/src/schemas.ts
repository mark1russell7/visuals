/**
 * The schemas of the inputs and the outputs of the procedures. Each schema has the type of the plain function of `@mark1russell7/visuals`.
 * Thus a field of the plain function with a different type is an error of the compiler.
 */
import type { LineData, LineFault, LineTable } from "@mark1russell7/visuals/charts/line";
import type { ChartReference } from "@mark1russell7/visuals/charts/core";
import type { Dag, DagFault, DagFinish, DagRun, DagSpread } from "@mark1russell7/visuals/charts/dag";
import type { Rollout, RolloutFault, RolloutRow } from "@mark1russell7/visuals/charts/rollout";
import type { ShapeCell, ShapeTable, ShapeTableColumn, ShapeTableFault, ShapeTableKind, ShapeTablePart } from "@mark1russell7/visuals/charts/table";
import { HELD_FAULT_CODES, type HeldBar, type HeldFault, type HeldPicture } from "@mark1russell7/visuals/charts/held";
import { FIT_TONES, type FitChip } from "@mark1russell7/visuals/charts/chips";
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

const cellSchema: z.ZodType<ShapeCell> = z.union([z.string(), z.number(), z.boolean(), z.object({ lat: z.number(), lon: z.number() }), z.object({ href: z.string(), text: z.string() }), z.null()]);

/** Each kind of a column of a table. A kind of `ShapeTableKind` that this record does not have is an error of the compiler, so the output schema keeps each kind. */
const TABLE_KINDS: Readonly<Record<ShapeTableKind, true>> = { number: true, text: true, key: true, time: true, point: true, link: true, value: true };

const columnSchema: z.ZodType<ShapeTableColumn> = z.object({
  field: z.string(),
  name: z.string(),
  kind: z.enum(Object.keys(TABLE_KINDS) as [ShapeTableKind, ...ShapeTableKind[]]),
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

/** The input of `charts.rollout`: the policies over the sampled futures, and the cost weight of the delay. */
export interface RolloutInput {
  readonly rollout: Rollout;
  readonly weight: number;
}

/** The schema of the input of `charts.rollout`. */
export const rolloutInputSchema: z.ZodType<RolloutInput> = z
  .object({
    rollout: z.object({ policies: z.array(z.object({ id: z.string(), name: z.string(), delay: z.array(z.number()), wait: z.array(z.number()) })) }),
    weight: z.number(),
  })
  .strict();

/** The output of `charts.rollout`: the rows of `rolloutRows`, and the faults of `checkRollout`. Data with a fault has no row. */
export interface RolloutOutput {
  readonly rows: readonly RolloutRow[];
  readonly faults: readonly RolloutFault[];
}

const rolloutRowSchema: z.ZodType<RolloutRow> = z.object({
  id: z.string(),
  name: z.string(),
  delay: z.number(),
  wait: z.number(),
  cost: z.number(),
  p10: z.number(),
  p50: z.number(),
  p90: z.number(),
  regret: z.number(),
  wins: z.number(),
  best: z.boolean(),
});

/** The schema of the output of `charts.rollout`. */
export const rolloutOutputSchema: z.ZodType<RolloutOutput> = z.object({
  rows: z.array(rolloutRowSchema),
  faults: z.array(z.object({ code: z.enum(["duplicate", "name", "length", "number", "weight"]), part: z.string(), message: z.string() })),
});

/** The input of `charts.dag`: a task graph and the results of its runs. */
export interface DagInput {
  readonly dag: Dag;
}

/** The schema of the input of `charts.dag`. */
export const dagInputSchema: z.ZodType<DagInput> = z
  .object({
    dag: z.object({
      tasks: z.array(z.object({ id: z.string(), name: z.string(), deps: z.array(z.string()).optional() })),
      finish: z.array(z.object({ workers: z.number(), p10: z.number(), p50: z.number(), p90: z.number(), critical: z.record(z.string(), z.number()), ends: z.array(z.number()).optional() })),
    }),
  })
  .strict();

/** The output of `charts.dag`: the critical path for each count of workers, the count after which more workers save little, and the faults. */
export interface DagOutput {
  readonly paths: readonly { readonly workers: number; readonly path: readonly string[] }[];
  /** The value of `dagKnee`, or `null` for no such count. */
  readonly knee: number | null;
  readonly faults: readonly DagFault[];
}

/** The schema of the output of `charts.dag`. */
export const dagOutputSchema: z.ZodType<DagOutput> = z.object({
  paths: z.array(z.object({ workers: z.number(), path: z.array(z.string()) })),
  knee: z.number().nullable(),
  faults: z.array(z.object({ code: z.enum(["duplicate", "name", "dependency", "cycle", "workers", "quantiles", "share", "ends"]), part: z.string(), message: z.string() })),
});

/** The input of `charts.dagSpread`: the runs of a Monte Carlo over a task graph with one count of workers. */
export interface DagSpreadInput {
  readonly workers: number;
  readonly runs: readonly DagRun[];
  /** The count of the bins of the spread. The default is `DAG_SPREAD_BINS`. */
  readonly bins?: number | undefined;
}

/** The schema of the input of `charts.dagSpread`. A run with no finish has the end `null`. It counts in the shares, but not in the spread. */
export const dagSpreadInputSchema: z.ZodType<DagSpreadInput> = z
  .object({
    workers: z.number().int().positive(),
    runs: z.array(z.object({ end: z.number().nullable(), critical: z.array(z.string()).optional() })),
    bins: z.number().int().positive().max(1000).optional(),
  })
  .strict();

/** The output of `charts.dagSpread`: the result for the view of a task graph, and the spread of the finish, or `null` for no finite finish. */
export interface DagSpreadOutput {
  readonly finish: DagFinish;
  readonly spread: DagSpread | null;
}

const bandSchema = z.enum(["half", "most", "tail"]);

/** The schema of the output of `charts.dagSpread`. */
export const dagSpreadOutputSchema: z.ZodType<DagSpreadOutput> = z.object({
  finish: z.object({ workers: z.number(), p10: z.number(), p50: z.number(), p90: z.number(), critical: z.record(z.string(), z.number()), ends: z.array(z.number()).optional() }),
  spread: z
    .object({
      runs: z.number(),
      p10: z.number(),
      p50: z.number(),
      p90: z.number(),
      bins: z.array(z.object({ from: z.number(), to: z.number(), count: z.number(), band: bandSchema })),
      bands: z.array(z.object({ band: bandSchema, from: z.number(), to: z.number(), count: z.number() })),
    })
    .nullable(),
});

/** The input of `charts.held`: the held bars of a table, and optionally one length of the track for each bar. */
export interface HeldInput {
  /** The values of each bar. A value with a fault gives a fault in the output, not a refusal. */
  readonly bars: readonly HeldBar[];
  /** The end of the track of each bar. With no value, the end is `heldScale` of the bars, so the rows of a table share one track length. */
  readonly scale?: number | undefined;
}

/** The schema of the input of `charts.held`. A value is any number, so a negative value gives a fault, not a refusal. */
export const heldInputSchema: z.ZodType<HeldInput> = z
  .object({
    bars: z.array(z.object({ held: z.number(), need: z.number(), upTo: z.number().optional() }).strict()).max(10_000),
    scale: z.number().optional(),
  })
  .strict();

/** The output of `charts.held`: the end of the track and the picture of each bar, in the order of the input. */
export interface HeldOutput {
  /** The end of the track of each bar. */
  readonly scale: number;
  /** The value of `heldPicture` for each bar, with the scale. */
  readonly pictures: readonly HeldPicture[];
  /** The count of the bars with a fault. */
  readonly faults: number;
}

const heldFaultSchema: z.ZodType<HeldFault> = z.object({ code: z.enum(HELD_FAULT_CODES), part: z.string(), message: z.string() });

/** The schema of the output of `charts.held`. */
export const heldOutputSchema: z.ZodType<HeldOutput> = z.object({
  scale: z.number(),
  pictures: z.array(
    z.object({
      state: z.enum(["short", "met", "fault"]),
      held: z.number(),
      upTo: z.number(),
      need: z.number(),
      gap: z.union([z.object({ from: z.number(), to: z.number() }), z.undefined()]),
      short: z.number(),
      spare: z.number(),
      text: z.string(),
      faults: z.array(heldFaultSchema),
    }),
  ),
  faults: z.number(),
});

/** The input of `charts.fit`: the fit chips of a table, each with a word and a tone. */
export interface FitInput {
  /** The chips. A tone that the status palette does not have, or an empty word, gives a fault in the output, not a refusal. */
  readonly chips: readonly { readonly word: string; readonly tone: string }[];
}

/** The schema of the input of `charts.fit`. */
export const fitInputSchema: z.ZodType<FitInput> = z
  .object({ chips: z.array(z.object({ word: z.string(), tone: z.string() }).strict()).max(10_000) })
  .strict();

/** One fault of a chip: the index of the chip, the part with the fault and the fault in plain words. */
export interface FitFault {
  readonly index: number;
  readonly part: string;
  readonly message: string;
}

/** The output of `charts.fit`: the chip that the view shows for each input chip, and the faults. */
export interface FitOutput {
  /** The value of `fitChipOf` for each chip, in the order of the input. Each chip has a word and a tone of the status palette. */
  readonly chips: readonly FitChip[];
  readonly faults: readonly FitFault[];
}

/** The schema of the output of `charts.fit`. */
export const fitOutputSchema: z.ZodType<FitOutput> = z.object({
  chips: z.array(z.object({ word: z.string().min(1), tone: z.enum(FIT_TONES) })),
  faults: z.array(z.object({ index: z.number().int().nonnegative(), part: z.string(), message: z.string() })),
});

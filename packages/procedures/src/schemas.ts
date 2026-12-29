/**
 * The schemas of the inputs and the outputs of the procedures. Each schema has the type of the plain function of `@mark1russell7/visuals`.
 * Thus a field of the plain function with a different type is an error of the compiler.
 */
import type { AxisTitles, LineData, LineFault, LineTable } from "@mark1russell7/visuals/charts/line";
import type { ChartReference } from "@mark1russell7/visuals/charts/core";
import type { Dag, DagFault, DagFinish, DagRun, DagSpread } from "@mark1russell7/visuals/charts/dag";
import { TERRAIN_FAULT_CODES, type TerrainColors, type TerrainData, type TerrainFault, type TerrainRidge, type TerrainStill, type TerrainTable, type TerrainView } from "@mark1russell7/visuals/terrain";
import { GRAPH_FAULT_CODES, type GraphData, type GraphDirection, type GraphFault, type GraphKey, type WorkGraphColors, type WorkGraphStill, type WorkGraphView, type WorkTable } from "@mark1russell7/visuals/work-graph";
import { TOWER_FAULT_CODES, type TowerColors, type TowerData, type TowerFault, type TowerStill, type TowerTable } from "@mark1russell7/visuals/edge-tower";
import { WAVES_FAULT_CODES, WAVE_LEVELS, type WaveBox, type WavePicture, type Waves, type WavesFault, type WavesTable } from "@mark1russell7/visuals/charts/waves";
import { DOTS_FAULT_CODES, type Dots, type DotsAxisOptions, type DotsFault, type DotsPicture, type DotsTable } from "@mark1russell7/visuals/charts/dots";
import { FAN_FAULT_CODES, type Fan, type FanFault, type FanPicture, type FanTable } from "@mark1russell7/visuals/charts/fan";
import { LANES_FAULT_CODES, type LaneBarState, type LaneSpan, type Lanes, type LanesFault, type LanesPicture, type LanesTable, type SpanLanesOptions, type SpanRows } from "@mark1russell7/visuals/charts/lanes";
import { RHYTHM_FAULT_CODES, type RhythmBeat, type RhythmFault, type RhythmPicture, type RhythmWindow, type Rhythms } from "@mark1russell7/visuals/charts/rhythm";
import { QUEUE_FAULT_CODES, type Queue, type QueueFault, type QueuePicture, type QueueTable } from "@mark1russell7/visuals/charts/queue";
import { FLOW_FAULT_CODES, type FlowData, type FlowFault, type FlowModel } from "@mark1russell7/visuals/charts/flow";
import type { ChartOmission, HeatData, HeatFault, HeatLegendEntry, HeatStep } from "@mark1russell7/visuals/charts/heat";
import type { Rollout, RolloutFault, RolloutRow } from "@mark1russell7/visuals/charts/rollout";
import type { ShapeCell, ShapeTable, ShapeTableColumn, ShapeTableFault, ShapeTableKind, ShapeTableOrder, ShapeTablePart } from "@mark1russell7/visuals/charts/table";
import type { RowTimes, TimeRange } from "@mark1russell7/visuals/charts/timeline";
import { HELD_FAULT_CODES, type HeldBar, type HeldFault, type HeldPicture } from "@mark1russell7/visuals/charts/held";
import { FIT_TONES, type FitChip } from "@mark1russell7/visuals/charts/chips";
import { LEVELS } from "@mark1russell7/visuals/marks";
import * as z from "zod";
import { colorSchema } from "./capacity-schemas.ts";
import { hexSchema } from "./colors-schemas.ts";

/** The input of `charts.table`: the id of a shape and its data, and optionally the sort and the filter of the rows. */
export interface TableInput extends ShapeTableOrder {
  /** The id of the shape of the data, for example `graph` or `time-series`. */
  readonly shape: string;
  /** The data of the shape. A value of a wrong form gives a fault in the table, not a refusal. */
  readonly data?: unknown;
}

/** The schema of the input of `charts.table`. */
export const tableInputSchema: z.ZodType<TableInput> = z
  .object({ shape: z.string(), data: z.unknown(), sort: z.object({ field: z.string(), descending: z.boolean().optional() }).strict().optional(), filter: z.string().optional() })
  .strict();

const cellSchema: z.ZodType<ShapeCell> = z.union([z.string(), z.number(), z.boolean(), z.object({ lat: z.number(), lon: z.number() }), z.object({ href: z.string(), text: z.string() }), z.null()]);

/** Each kind of a column of a table. A kind of `ShapeTableKind` that this record does not have is an error of the compiler, so the output schema keeps each kind. */
const TABLE_KINDS: Readonly<Record<ShapeTableKind, true>> = { number: true, text: true, key: true, time: true, point: true, link: true, json: true, value: true };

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
  /** The names of the series, in the sequence of their colors. */
  readonly series?: readonly string[] | undefined;
  /** The names of the series with no color of their own. They do not count toward the limit of the series. */
  readonly muted?: readonly string[] | undefined;
  /** The names of the series with steps, or `true` for each series. The value of a point holds until the next point. */
  readonly stepped?: boolean | readonly string[] | undefined;
  /** The titles of the axes, with their units. They are the heads of the table. */
  readonly titles?: AxisTitles | undefined;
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
    references: z.array(z.object({ name: z.string(), value: z.number(), alert: z.boolean().optional(), tone: z.enum(["good", "warning", "serious", "critical"]).optional() })).optional(),
    series: z.array(z.string()).optional(),
    muted: z.array(z.string()).optional(),
    stepped: z.union([z.boolean(), z.array(z.string())]).optional(),
    titles: z.object({ x: z.string().optional(), y: z.string().optional() }).strict().optional(),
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

/** The size of the picture of a chart, in CSS pixels. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
}

const sizeSchema: z.ZodType<PictureSize> = z.object({ width: z.number().positive().max(100_000), height: z.number().positive().max(100_000) }).strict();

const pointAtSchema = z.object({ x: z.number(), y: z.number() });
const rectSchema = z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() });
const axisSchema = z.object({ min: z.number(), max: z.number(), step: z.number(), ticks: z.array(z.number()) });
const tickSchema = z.object({ value: z.number(), at: z.number(), text: z.string(), align: z.enum(["start", "middle", "end"]) });

/** The input of `charts.lanes`: the data of the shape `lanes`, and optionally the present, the first and last times and the size of the picture. */
export interface LanesInput extends SpanLanesOptions {
  readonly data: SpanRows;
  /** The size of the picture. With no size, the output has no picture. */
  readonly size?: PictureSize | undefined;
}

/** The schema of the input of `charts.lanes`. Each time is the count of milliseconds after 1970-01-01, 00:00 UTC. */
export const lanesInputSchema: z.ZodType<LanesInput> = z
  .object({
    data: z.object({ spans: z.array(z.object({ lane: z.string(), start: z.number(), end: z.number(), label: z.string().nullish(), series: z.string().nullish() })) }),
    now: z.number().optional(),
    from: z.number().optional(),
    to: z.number().optional(),
    series: z.array(z.string()).optional(),
    size: sizeSchema.optional(),
  })
  .strict();

/** One bar of the output of `charts.lanes`: the row of the span that it shows, its name, its times and its series. */
export interface LanesOutputBar {
  /** The index of the row of the span in `data.spans`. */
  readonly row: number;
  readonly name: string;
  readonly start: number;
  readonly end: number;
  /** The index of the series of the span in `series` of the output, or `null` for data with no series. */
  readonly series: number | null;
}

/**
 * The output of `charts.lanes`. It has the lanes with one bar for each row, and the text and the table of the lanes in UTC.
 * It also has the picture and the faults.
 * Data with a fault has no lane, no row, no text and no picture.
 */
export interface LanesOutput extends LanesTable {
  readonly lanes: readonly { readonly name: string; readonly bars: readonly LanesOutputBar[] }[];
  /** The names of the series, in the sequence of their colors. Data with no series has no name here. */
  readonly series: readonly string[];
  /** The lanes as one text, for a person who does not see the chart. */
  readonly text: string;
  /** The value of `lanesPicture` for the size of the input, or `null` with no size. */
  readonly picture: LanesPicture | null;
  readonly faults: readonly LanesFault[];
}

const lanesPictureSchema: z.ZodType<LanesPicture> = z.object({
  size: z.object({ width: z.number(), height: z.number() }),
  x: axisSchema,
  xTicks: z.array(tickSchema),
  now: z.union([tickSchema, z.undefined()]),
  markers: z.array(tickSchema),
  lanes: z.array(z.object({ plot: rectSchema, y: axisSchema, yTicks: z.array(tickSchema), capacity: z.union([z.number(), z.undefined()]), limit: z.array(pointAtSchema), over: z.array(rectSchema) })),
  bars: z.array(z.object({ index: z.number(), lane: z.number(), state: z.union([z.enum(["done", "running", "planned"]), z.undefined()]), group: z.number(), box: rectSchema, used: z.union([rectSchema, z.undefined()]), ghost: z.number() })),
});

/** The schema of the output of `charts.lanes`. */
export const lanesOutputSchema: z.ZodType<LanesOutput> = z.object({
  lanes: z.array(z.object({ name: z.string(), bars: z.array(z.object({ row: z.number(), name: z.string(), start: z.number(), end: z.number(), series: z.number().nullable() })) })),
  series: z.array(z.string()),
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  picture: lanesPictureSchema.nullable(),
  faults: z.array(z.object({ code: z.enum(LANES_FAULT_CODES), part: z.string(), message: z.string() })),
});

/**
 * The input of `charts.workLanes`: the lanes of a chart as JSON, and optionally the size of the picture.
 * A lane can have a capacity and its changes. A bar can have an id, a size, a used part and a group, and it can be planned.
 */
export interface WorkLanesInput {
  readonly lanes: Lanes;
  /** The size of the picture. With no size, the output has no picture. */
  readonly size?: PictureSize | undefined;
}

const lanesDataSchema: z.ZodType<Lanes> = z
  .object({
    lanes: z.array(
      z
        .object({
          name: z.string(),
          capacity: z.number().optional(),
          capacitySteps: z.array(z.object({ time: z.number(), capacity: z.number() }).strict()).optional(),
          bars: z.array(
            z
              .object({
                id: z.string().optional(),
                name: z.string(),
                start: z.number(),
                end: z.number(),
                size: z.number().optional(),
                used: z.number().optional(),
                planned: z.boolean().optional(),
                group: z.number().optional(),
              })
              .strict(),
          ),
        })
        .strict(),
    ),
    groups: z.array(z.string()).optional(),
    now: z.number().optional(),
    markers: z.array(z.object({ name: z.string(), time: z.number() }).strict()).optional(),
    from: z.number().optional(),
    to: z.number().optional(),
    utc: z.boolean().optional(),
    whole: z.boolean().optional(),
  })
  .strict();

/** The schema of the input of `charts.workLanes`. A field that a lane or a bar does not have gives a refusal, so no value goes away without a word. */
export const workLanesInputSchema: z.ZodType<WorkLanesInput> = z.object({ lanes: lanesDataSchema, size: sizeSchema.optional() }).strict();

/** One lane of the output of `charts.workLanes`. */
export interface WorkLanesOutputLane {
  readonly name: string;
  /** The value of `lanesHeads`: the name, and with `now` the load at the present and the capacity. */
  readonly head: string;
  /** The capacity at the present, or `null` for a lane with no capacity then. Data with no `now` gives the capacity before the first change. */
  readonly capacity: number | null;
  /** The sum of the sizes of the bars that run at the present, or `null` for data with no `now`. A planned bar does not count. */
  readonly load: number | null;
  /** The spans of time with more load than the capacity, with the planned bars: the value of `laneOver`. */
  readonly over: readonly LaneSpan[];
  /** The state and the base of each bar, in the sequence of the input. A bar with no state has `null`. */
  readonly bars: readonly { readonly state: LaneBarState | null; readonly base: number }[];
}

/**
 * The output of `charts.workLanes`. It has the load, the spans above the capacity and the places of the bars of each lane.
 * It also has the text, the table, the picture and the faults.
 * Data with a fault has no lane, no row, no text and no picture.
 */
export interface WorkLanesOutput extends LanesTable {
  readonly lanes: readonly WorkLanesOutputLane[];
  /** The lanes as one text, for a person who does not see the chart. */
  readonly text: string;
  /** The value of `lanesPicture` for the size of the input, or `null` with no size. */
  readonly picture: LanesPicture | null;
  readonly faults: readonly LanesFault[];
}

/** The schema of the output of `charts.workLanes`. */
export const workLanesOutputSchema: z.ZodType<WorkLanesOutput> = z.object({
  lanes: z.array(
    z.object({
      name: z.string(),
      head: z.string(),
      capacity: z.number().nullable(),
      load: z.number().nullable(),
      over: z.array(z.object({ from: z.number(), to: z.number() })),
      bars: z.array(z.object({ state: z.enum(["done", "running", "planned"]).nullable(), base: z.number() })),
    }),
  ),
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  picture: lanesPictureSchema.nullable(),
  faults: z.array(z.object({ code: z.enum(LANES_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.fan`: a fan, and optionally the size of the picture and the rules of the axis of its values. */
export interface FanInput {
  readonly fan: Fan;
  /** The size of the picture. With no size, the output has no picture. */
  readonly size?: PictureSize | undefined;
  /** With `true`, the axis of the values of the picture has the value 0. */
  readonly zero?: boolean | undefined;
  /** The least value of the axis of the values of the picture, for example 0 for a count. */
  readonly floor?: number | undefined;
  /** With `true`, each tick of the values of the picture is a whole number. */
  readonly whole?: boolean | undefined;
}

/** The schema of the input of `charts.fan`. Quantiles that are not in order give a fault in the output, not a refusal. */
export const fanInputSchema: z.ZodType<FanInput> = z
  .object({
    fan: z
      .object({
        levels: z.array(z.number()),
        steps: z.array(z.object({ x: z.number(), values: z.array(z.number()) })),
        lines: z.array(z.object({ name: z.string(), points: z.array(pointAtSchema) })).optional(),
      })
      .strict(),
    size: sizeSchema.optional(),
    zero: z.boolean().optional(),
    floor: z.number().optional(),
    whole: z.boolean().optional(),
  })
  .strict();

/** The output of `charts.fan`. It has one text and one row of the table for each step. Data with a fault has only its faults. */
export interface FanOutput extends FanTable {
  /** The value of `fanText` for each step, in the order of the steps. It is for a person who does not see the chart. */
  readonly texts: readonly string[];
  /** The value of `fanPicture` for the size of the input, or `null` with no size. */
  readonly picture: FanPicture | null;
  readonly faults: readonly FanFault[];
}

const fanPictureSchema: z.ZodType<FanPicture> = z.object({
  size: z.object({ width: z.number(), height: z.number() }),
  plot: rectSchema,
  x: axisSchema,
  y: axisSchema,
  xTicks: z.array(tickSchema),
  yTicks: z.array(tickSchema),
  bands: z.array(z.string()),
  middle: z.string(),
  lines: z.array(z.string()),
  steps: z.array(z.number()),
  zero: z.union([z.number(), z.undefined()]),
});

/** The schema of the output of `charts.fan`. */
export const fanOutputSchema: z.ZodType<FanOutput> = z.object({
  texts: z.array(z.string()),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  picture: fanPictureSchema.nullable(),
  faults: z.array(z.object({ code: z.enum(FAN_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.dots`: rows of runs on one axis, and optionally the width of the picture and the limits of the axis. */
export interface DotsInput extends DotsAxisOptions {
  readonly dots: Dots;
  /** The width of the picture, in CSS pixels. Its height comes from the rows. With no width, the output has no picture. */
  readonly width?: number | undefined;
  /** The name of the chart. With it, the output has the chart as HTML text for a page that a server makes. */
  readonly label?: string | undefined;
}

/** The schema of the input of `charts.dots`. A dot with no row gives a fault in the output, not a refusal. */
export const dotsInputSchema: z.ZodType<DotsInput> = z
  .object({
    dots: z
      .object({
        rows: z
          .array(
            z.object({
              name: z.string().optional(),
              note: z.string().optional(),
              median: z.number().optional(),
              band: z.object({ low: z.number(), high: z.number() }).optional(),
              mark: z.number().optional(),
              tracks: z.number().optional(),
            }),
          )
          .optional(),
        dots: z.array(z.object({ value: z.number(), row: z.number().optional(), label: z.string().optional(), track: z.number().optional(), open: z.boolean().optional(), out: z.boolean().optional(), href: z.string().optional() })),
      })
      .strict(),
    width: z.number().positive().max(100_000).optional(),
    label: z.string().min(1).optional(),
    values: z.object({ min: z.number().optional(), max: z.number().optional() }).strict().optional(),
    floor: z.number().optional(),
  })
  .strict();

/** The output of `charts.dots`. It has one text, and one row of the table for each dot. Data with a fault has only its faults. */
export interface DotsOutput extends DotsTable {
  /** The value of `dotsText`: the count, the range and the parameters of each row, for a person who does not see the chart. */
  readonly text: string;
  /** The value of `dotsPicture` for the width of the input, or `null` with no width. */
  readonly picture: DotsPicture | null;
  /** The value of `dotsStill`: the chart as HTML text, or `null` with no `label`. The style sheet `charts.css` draws it. */
  readonly html: string | null;
  readonly faults: readonly DotsFault[];
}

const dotsPictureSchema: z.ZodType<DotsPicture> = z.object({
  width: z.number(),
  height: z.number(),
  plot: rectSchema,
  axis: axisSchema,
  ticks: z.array(tickSchema),
  rows: z.array(
    z.object({
      box: rectSchema,
      median: z.union([z.number(), z.undefined()]),
      band: z.union([z.object({ from: z.number(), to: z.number() }), z.undefined()]),
      mark: z.union([z.number(), z.undefined()]),
    }),
  ),
  dots: z.array(pointAtSchema),
});

/** The schema of the output of `charts.dots`. */
export const dotsOutputSchema: z.ZodType<DotsOutput> = z.object({
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  picture: dotsPictureSchema.nullable(),
  html: z.string().nullable(),
  faults: z.array(z.object({ code: z.enum(DOTS_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.queue`: a queue in the order of service, and optionally the size of the picture. */
export interface QueueInput {
  readonly queue: Queue;
  /** The size of the picture. With no size, the output has no picture. */
  readonly size?: PictureSize | undefined;
}

/** The schema of the input of `charts.queue`. A negative wait or an empty name gives a fault in the output, not a refusal. */
export const queueInputSchema: z.ZodType<QueueInput> = z
  .object({
    queue: z
      .object({
        items: z.array(
          z.object({
            name: z.string(),
            wait: z.number(),
            size: z.number().optional(),
            aging: z.number().optional(),
            group: z.number().optional(),
            level: z.number().optional(),
          }),
        ),
        groups: z.array(z.string()).optional(),
        levels: z.array(z.string()).optional(),
        aging: z.number().optional(),
        scale: z.number().optional(),
      })
      .strict(),
    size: sizeSchema.optional(),
  })
  .strict();

/** The output of `charts.queue`. It has one text, and one row of the table for each item. Data with a fault has only its faults. */
export interface QueueOutput extends QueueTable {
  /** The value of `queueText`: the queue as one text, for a person who does not see the chart. */
  readonly text: string;
  /** The value of `queuePicture` for the size of the input, or `null` with no size. */
  readonly picture: QueuePicture | null;
  readonly faults: readonly QueueFault[];
}

const queuePictureSchema: z.ZodType<QueuePicture> = z.object({
  size: z.object({ width: z.number(), height: z.number() }),
  chips: z.array(z.object({ index: z.number(), group: z.number(), box: rectSchema, track: rectSchema, age: rectSchema, aged: z.boolean() })),
  heads: z.array(z.object({ level: z.number(), count: z.number(), at: pointAtSchema })),
  more: z.union([z.object({ count: z.number(), at: pointAtSchema }), z.undefined()]),
});

/** The schema of the output of `charts.queue`. */
export const queueOutputSchema: z.ZodType<QueueOutput> = z.object({
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  picture: queuePictureSchema.nullable(),
  faults: z.array(z.object({ code: z.enum(QUEUE_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.rhythm`: the rhythms of one loop, and optionally the width of the picture and the part of the loop in it. */
export interface RhythmInput {
  readonly rhythms: Rhythms;
  /** The width of the picture, in CSS pixels. With no width, the output has no picture. */
  readonly width?: number | undefined;
  /** The part of the loop in the picture. The default is the full loop. A smaller part shows more subdivisions. */
  readonly window?: RhythmWindow | undefined;
}

/** The schema of the input of `charts.rhythm`. A wrong count of beats or an empty name gives a fault in the output, not a refusal. */
export const rhythmInputSchema: z.ZodType<RhythmInput> = z
  .object({
    rhythms: z.object({ parts: z.array(z.object({ name: z.string(), beats: z.number() })), loop: z.number().optional() }).strict(),
    width: z.number().positive().max(10_000).optional(),
    window: z.object({ from: z.number(), to: z.number() }).strict().optional(),
  })
  .strict();

/** The output of `charts.rhythm`. Data with a fault has only its faults. */
export interface RhythmOutput {
  /** The value of `rhythmText`: the rhythms as one text, for a person who does not see the chart. */
  readonly text: string;
  /** The value of `rhythmBeats`: each beat in the order of its time, with the indexes of the rhythms that have it. */
  readonly beats: readonly RhythmBeat[];
  /** The value of `rhythmPicture` for the width of the input, or `null` with no width. */
  readonly picture: RhythmPicture | null;
  readonly faults: readonly RhythmFault[];
}

const rhythmTime = { exact: z.string(), at: z.number(), seconds: z.string().optional(), time: z.number().optional() };
const rhythmBeatSchema: z.ZodType<RhythmBeat> = z.object({ ...rhythmTime, parts: z.array(z.number()) });
const rhythmMarkSchema = z.object({ ...rhythmTime, part: z.number(), beat: z.number(), inside: z.string(), level: z.number(), same: z.array(z.number()) });
const rhythmPictureSchema: z.ZodType<RhythmPicture> = z.object({
  width: z.number(),
  height: z.number(),
  plot: rectSchema,
  window: z.object({ from: z.number(), to: z.number() }),
  lanes: z.array(z.object({ part: z.number(), top: z.number(), y: z.number(), level: z.number(), marks: z.array(z.object({ mark: rhythmMarkSchema, x: z.number(), label: z.string().optional() })) })),
  shared: z.array(z.object({ beat: rhythmBeatSchema, x: z.number() })),
  ticks: z.array(z.object({ value: z.number(), at: z.number(), text: z.string(), align: z.enum(["start", "middle", "end"]) })),
});

/** The schema of the output of `charts.rhythm`. */
export const rhythmOutputSchema: z.ZodType<RhythmOutput> = z.object({
  text: z.string(),
  beats: z.array(rhythmBeatSchema),
  picture: rhythmPictureSchema.nullable(),
  faults: z.array(z.object({ code: z.enum(RHYTHM_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The most links of one call of `charts.flow`. The passes against crossings take a time that grows with the square of the count of the bands. */
export const FLOW_MAX_LINKS = 2000;

/** The input of `charts.flow`: the links of a flow, and optionally the size of the picture and the options of the model. */
export interface FlowInput {
  readonly data: FlowData;
  /** The size of the picture, in CSS pixels. The default is 640 by 320. */
  readonly size?: PictureSize | undefined;
  /** The width of a node. The default is `FLOW_NODE_WIDTH`. */
  readonly nodeWidth?: number | undefined;
  /** The space between two nodes of one column. The default is `FLOW_GAP`. */
  readonly gap?: number | undefined;
  /** The count of the passes against crossings. The default is 4. */
  readonly sweeps?: number | undefined;
}

/** The schema of the input of `charts.flow`. A negative amount or an empty name gives a fault in the output, not a refusal. */
export const flowInputSchema: z.ZodType<FlowInput> = z
  .object({
    data: z.object({ links: z.array(z.object({ source: z.string(), target: z.string(), amount: z.number() })).max(FLOW_MAX_LINKS) }),
    size: sizeSchema.optional(),
    nodeWidth: z.number().nonnegative().max(1000).optional(),
    gap: z.number().nonnegative().max(1000).optional(),
    sweeps: z.number().int().nonnegative().max(16).optional(),
  })
  .strict();

/** The output of `charts.flow`: the model of `flowModel`, or `null` for data with a fault, and the faults of `checkFlow`. */
export interface FlowOutput {
  readonly model: FlowModel | null;
  readonly faults: readonly FlowFault[];
}

const flowModelSchema: z.ZodType<FlowModel> = z.object({
  size: z.object({ width: z.number(), height: z.number() }),
  nodes: z.array(z.object({ name: z.string(), column: z.number(), in: z.number(), out: z.number(), value: z.number(), box: rectSchema })),
  columns: z.array(z.array(z.number())),
  bands: z.array(z.object({ index: z.number(), source: z.number(), target: z.number(), amount: z.number(), width: z.number(), x0: z.number(), x1: z.number(), y0: z.number(), y1: z.number() })),
  scale: z.number(),
  crossings: z.number(),
});

/** The schema of the output of `charts.flow`. */
export const flowOutputSchema: z.ZodType<FlowOutput> = z.object({
  model: flowModelSchema.nullable(),
  faults: z.array(z.object({ code: z.enum(FLOW_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.heat`: the items of the shape `matrix`, and the options of the color scale. */
export interface HeatInput {
  readonly data: HeatData;
  /** The count of the steps of the color scale. The scale has this count or one more. The default is `HEAT_STEPS`. */
  readonly steps?: number | undefined;
  /** With `true`, the end of each step is a whole number. */
  readonly whole?: boolean | undefined;
}

/** The schema of the input of `charts.heat`. A count of steps out of `HEAT_STEP_RANGE` gives an omission in the output, not a refusal. */
export const heatInputSchema: z.ZodType<HeatInput> = z
  .object({
    data: z.object({ cells: z.array(z.object({ row: z.string(), column: z.string(), value: z.number() })) }),
    steps: z.number().optional(),
    whole: z.boolean().optional(),
  })
  .strict();

/** One cell of the output of `charts.heat`. A pair with no item has the value, the step and the color `null`. */
export interface HeatOutputCell {
  /** The index of the row in `rows`. */
  readonly row: number;
  /** The index of the column in `columns`. */
  readonly column: number;
  readonly value: number | null;
  /** The index of the step of the value in `steps`. */
  readonly step: number | null;
  /** The color of the step, from 1 (the lightest) to `HEAT_LEVELS` (the strongest). */
  readonly level: number | null;
  /** The text of the value, or the text of a pair with no value. */
  readonly text: string;
}

/**
 * The output of `charts.heat`: the names of the rows and columns, the steps of the color scale and the legend.
 * It also has one cell for each pair.
 * Data with a fault has no row, no column, no step and no cell.
 */
export interface HeatOutput {
  readonly rows: readonly string[];
  readonly columns: readonly string[];
  readonly steps: readonly HeatStep[];
  readonly legend: readonly HeatLegendEntry[];
  /** The cells, by row and then by column. */
  readonly cells: readonly HeatOutputCell[];
  /** The parts of the options that the chart does not use, with the reason. */
  readonly omitted: readonly ChartOmission[];
  readonly faults: readonly HeatFault[];
}

/** The schema of the output of `charts.heat`. */
export const heatOutputSchema: z.ZodType<HeatOutput> = z.object({
  rows: z.array(z.string()),
  columns: z.array(z.string()),
  steps: z.array(z.object({ index: z.number(), level: z.number(), from: z.number(), to: z.number() })),
  legend: z.array(z.object({ step: z.number(), level: z.number(), text: z.string() })),
  cells: z.array(z.object({ row: z.number(), column: z.number(), value: z.number().nullable(), step: z.number().nullable(), level: z.number().nullable(), text: z.string() })),
  omitted: z.array(z.object({ part: z.string(), message: z.string() })),
  faults: z.array(z.object({ code: z.enum(["number", "name", "pair"]), part: z.string(), message: z.string() })),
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

/** The input of `charts.window`: the data of a shape and a window of time. */
export interface WindowInput {
  /** The id of the shape of the data, for example `lanes`. The shapes of `SHAPE_TIMES` have their own fields of the time. */
  readonly shape: string;
  /** The data of the shape: a record with an array of rows. */
  readonly data: Readonly<Record<string, unknown>>;
  /** The window in milliseconds after 1970-01-01, 00:00 UTC, or `null` for all the rows. */
  readonly window: TimeRange | null;
  /** The fields of the time, for a shape that has no time of its own. */
  readonly times?: RowTimes | undefined;
}

/** The schema of the input of `charts.window`. */
export const windowInputSchema: z.ZodType<WindowInput> = z
  .object({
    shape: z.string(),
    data: z.record(z.string(), z.unknown()),
    window: z.object({ from: z.number(), to: z.number() }).strict().nullable(),
    times: z.object({ part: z.string(), start: z.string(), end: z.string().optional() }).strict().optional(),
  })
  .strict();

/** A fault of `charts.window`: the shape has no fields of the time, or the data has no array of these rows. */
export interface WindowFault {
  readonly code: "times" | "part";
  readonly part: string;
  readonly message: string;
}

/** The output of `charts.window`: the data with only the rows in the window, and the counts of its rows. Data with a fault keeps each row. */
export interface WindowOutput {
  readonly data: Readonly<Record<string, unknown>>;
  /** The count of the rows in the window. */
  readonly kept: number;
  /** The count of the rows of the input. */
  readonly total: number;
  readonly faults: readonly WindowFault[];
}

/** The schema of the output of `charts.window`. */
export const windowOutputSchema: z.ZodType<WindowOutput> = z.object({
  data: z.record(z.string(), z.unknown()),
  kept: z.number(),
  total: z.number(),
  faults: z.array(z.object({ code: z.enum(["times", "part"]), part: z.string(), message: z.string() })),
});

/** The input of `charts.waves`: live signals with their limits, and optionally the size of the picture of one signal. */
export interface WavesInput {
  readonly waves: Waves;
  /** The size of the picture of one signal, in CSS pixels. With no size, the output has no picture. */
  readonly size?: WaveBox | undefined;
}

/** The schema of the input of `charts.waves`. Times that do not increase give a fault in the output, not a refusal. */
export const wavesInputSchema: z.ZodType<WavesInput> = z
  .object({
    waves: z
      .object({
        signals: z.array(
          z
            .object({
              name: z.string(),
              unit: z.string().optional(),
              points: z.array(z.object({ time: z.number(), value: z.number() })),
              limit: z.object({ near: z.number(), over: z.number() }).strict().optional(),
              zero: z.boolean().optional(),
              top: z.number().optional(),
            })
            .strict(),
        ),
        span: z.object({ from: z.number(), to: z.number() }).strict().optional(),
      })
      .strict(),
    size: z.object({ width: z.number().positive().max(100_000), height: z.number().positive().max(100_000), pad: z.number().min(0).optional() }).strict().optional(),
  })
  .strict();

/** The output of `charts.waves`. It has one row of the table for each signal. Data with a fault has only its faults. */
export interface WavesOutput extends WavesTable {
  /** The value of `wavesText`: the count of the signals at each bad level, and the text of each signal. */
  readonly text: string;
  /** The value of `wavesOrder`: the indexes of the signals, with the worst level first. */
  readonly order: readonly number[];
  /** The value of `wavePicture` of each signal on one span of time, or `null` with no size. */
  readonly pictures: readonly WavePicture[] | null;
  readonly faults: readonly WavesFault[];
}

const waveBandSchema = z.union([z.object({ y: z.number(), height: z.number() }), z.undefined()]);

/** The schema of the output of `charts.waves`. */
export const wavesOutputSchema: z.ZodType<WavesOutput> = z.object({
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  order: z.array(z.number()),
  pictures: z
    .array(
      z.object({
        edge: z.string(),
        area: z.string(),
        bands: z.object({ near: waveBandSchema, over: waveBandSchema }),
        dots: z.array(pointAtSchema),
        low: z.number(),
        high: z.number(),
        level: z.enum(WAVE_LEVELS),
      }),
    )
    .nullable(),
  faults: z.array(z.object({ code: z.enum(WAVES_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.terrain`: the rows, the columns and the values of a terrain, and optionally the colors and the view of its picture. */
export interface TerrainInput {
  readonly terrain: TerrainData;
  /** The colors of the picture. With no colors, the output has no picture. */
  readonly colors?: TerrainColors | undefined;
  /** The view of the picture: from the side, or from above as a heat map. The default is from the side. */
  readonly view?: TerrainView | undefined;
}

const terrainKey = z.union([z.string(), z.number()]);

/** The largest number of the cells of a terrain in one call. */
export const TERRAIN_MAX_CELLS = 10_000;

/** The schema of the input of `charts.terrain`. A repeated cell or a negative value gives a fault in the output, not a refusal. */
export const terrainInputSchema: z.ZodType<TerrainInput> = z
  .object({
    terrain: z
      .object({
        rows: z.array(z.object({ id: terrainKey, label: z.string(), limit: z.number().optional() }).strict()),
        columns: z.array(z.object({ id: terrainKey, label: z.string() }).strict()),
        cells: z.array(z.object({ row: terrainKey, column: terrainKey, value: z.number() }).strict()).max(TERRAIN_MAX_CELLS),
        unit: z.string().optional(),
      })
      .strict(),
    colors: z.object({ steps: z.tuple([colorSchema], colorSchema), near: colorSchema, over: colorSchema, plate: colorSchema, limit: colorSchema }).strict().optional(),
    view: z.enum(["tilt", "flat"]).optional(),
  })
  .strict();

/** The output of `charts.terrain`. It has one row of the table for each ridge. Data with a fault has only its faults. */
export interface TerrainOutput extends TerrainTable {
  /** The value of `terrainText`: one line for each ridge, with its largest value and its state against its limit. */
  readonly text: string;
  /** The ridges from the back to the front, each with its level and the count of its values over the limit. */
  readonly ridges: readonly Pick<TerrainRidge, "id" | "label" | "level" | "values" | "over">[];
  /** The value of `drawTerrain`: the picture as SVG and its box, or `null` with no colors. */
  readonly picture: TerrainStill | null;
  readonly faults: readonly TerrainFault[];
}

/** The schema of the output of `charts.terrain`. */
export const terrainOutputSchema: z.ZodType<TerrainOutput> = z.object({
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  ridges: z.array(z.object({ id: terrainKey, label: z.string(), level: z.enum(LEVELS), values: z.number(), over: z.number() })),
  picture: z.object({ svg: z.string(), viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]) }).nullable(),
  faults: z.array(z.object({ code: z.enum(TERRAIN_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.workGraph`: the data of the shape `graph`, and optionally the direction, the colors and the view of its picture. */
export interface WorkGraphInput {
  /** The tasks and their links. The target of an edge waits for its source. */
  readonly data: GraphData;
  /** The direction of the links. The default is to the right. */
  readonly direction?: GraphDirection | undefined;
  /** The colors of the picture. With no colors, the output has no picture. */
  readonly colors?: WorkGraphColors | undefined;
  /** The view of the picture: from the side, or from above. The default is from the side. */
  readonly view?: WorkGraphView | undefined;
}

const taskKey = z.union([z.string(), z.number()]);

/** The largest number of the edges of a work graph in one call. */
export const WORK_GRAPH_MAX_EDGES = 2000;

/** The schema of the input of `charts.workGraph`. A repeated id or an edge with no node gives a fault in the output, not a refusal. */
export const workGraphInputSchema: z.ZodType<WorkGraphInput> = z
  .object({
    data: z
      .object({
        nodes: z.array(z.object({ id: taskKey, label: z.string().nullish(), state: z.string().nullish(), tone: z.enum(FIT_TONES).nullish() }).strict()),
        edges: z.array(z.object({ source: taskKey, target: taskKey, weight: z.number().nullish() }).strict()).max(WORK_GRAPH_MAX_EDGES),
      })
      .strict(),
    direction: z.enum(["down", "right"]).optional(),
    colors: z.object({ block: colorSchema, route: colorSchema, text: colorSchema }).strict().optional(),
    view: z.enum(["tilt", "flat"]).optional(),
  })
  .strict();

/** A task of the output of `charts.workGraph`. */
export interface WorkGraphTask {
  readonly id: GraphKey;
  readonly label: string;
  /** The count of the tasks that the task needs directly. */
  readonly needs: number;
  /** The ids of the tasks that wait for the task, directly or through a different task. */
  readonly waiting: readonly GraphKey[];
}

/** The output of `charts.workGraph`. The table has one row for each task. Data with a fault has only its faults. */
export interface WorkGraphOutput extends WorkTable {
  /** The value of `workText`: one line for each task, with the task that the most tasks wait for first. */
  readonly text: string;
  /** The tasks in the sequence of the data. */
  readonly tasks: readonly WorkGraphTask[];
  /** The value of `drawWorkGraph`: the picture as SVG and its box, or `null` with no colors. */
  readonly picture: WorkGraphStill | null;
  readonly faults: readonly GraphFault[];
}

/** The schema of the output of `charts.workGraph`. */
export const workGraphOutputSchema: z.ZodType<WorkGraphOutput> = z.object({
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  tasks: z.array(z.object({ id: taskKey, label: z.string(), needs: z.number(), waiting: z.array(taskKey) })),
  picture: z.object({ svg: z.string(), viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]) }).nullable(),
  faults: z.array(z.object({ code: z.enum(GRAPH_FAULT_CODES), part: z.string(), message: z.string() })),
});

/** The input of `charts.edgeTower`: the nodes and the edges of a graph, and optionally the open runs and the colors of the picture. */
export interface EdgeTowerInput {
  /** The nodes with their groups, and the edges with their two ends. The edges between two groups are one run. */
  readonly data: TowerData;
  /** The ids of the open runs in the picture. With no ids, each tower is closed. */
  readonly open?: readonly string[] | undefined;
  /** The colors of the picture as hexadecimal colors. With no colors, the output has no picture. */
  readonly colors?: TowerColors | undefined;
}

/** The largest number of the edges of all the towers in one call. */
export const EDGE_TOWER_MAX_EDGES = 2000;

/** The schema of the input of `charts.edgeTower`. A repeated id or an edge with no node gives a fault in the output, not a refusal. */
export const edgeTowerInputSchema: z.ZodType<EdgeTowerInput> = z
  .object({
    data: z
      .object({
        nodes: z.array(z.object({ id: taskKey, label: z.string().nullish(), group: z.string().nullish() }).strict()).max(EDGE_TOWER_MAX_EDGES),
        edges: z.array(z.object({ id: taskKey, source: taskKey, target: taskKey, label: z.string().nullish(), color: z.string().nullish() }).strict()).max(EDGE_TOWER_MAX_EDGES),
      })
      .strict(),
    open: z.array(z.string()).max(EDGE_TOWER_MAX_EDGES).optional(),
    colors: z.object({ glass: hexSchema, frame: hexSchema, place: hexSchema, run: hexSchema, text: hexSchema }).strict().optional(),
  })
  .strict();

/** An edge of a run in the output of `charts.edgeTower`. */
export interface EdgeTowerEdge {
  readonly id: GraphKey;
  readonly label: string;
  /** The names of the two ends of the edge. */
  readonly source: string;
  readonly target: string;
  /** The floor of the window. The floor 0 is at the top. */
  readonly floor: number;
  /** The place of the window on its floor. The window 0 is at the front. */
  readonly column: number;
}

/** A run in the output of `charts.edgeTower`: the edges between two places. */
export interface EdgeTowerRun {
  readonly id: string;
  /** The names of the two places. */
  readonly from: string;
  readonly to: string;
  /** The edges in the sequence of the windows. */
  readonly edges: readonly EdgeTowerEdge[];
}

/** The output of `charts.edgeTower`. The table has one row for each edge. An edge with a fault is not in the output, and the other edges are. */
export interface EdgeTowerOutput extends TowerTable {
  /** The value of `towerText`: one line for each run and one line for each edge. */
  readonly text: string;
  readonly runs: readonly EdgeTowerRun[];
  /** The value of `drawTowers`: the picture as SVG and its box, or `null` with no colors. */
  readonly picture: TowerStill | null;
  readonly faults: readonly TowerFault[];
}

/** The schema of the output of `charts.edgeTower`. */
export const edgeTowerOutputSchema: z.ZodType<EdgeTowerOutput> = z.object({
  text: z.string(),
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  runs: z.array(z.object({ id: z.string(), from: z.string(), to: z.string(), edges: z.array(z.object({ id: taskKey, label: z.string(), source: z.string(), target: z.string(), floor: z.number(), column: z.number() })) })),
  picture: z.object({ svg: z.string(), viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]) }).nullable(),
  faults: z.array(z.object({ code: z.enum(TOWER_FAULT_CODES), part: z.string(), message: z.string() })),
});

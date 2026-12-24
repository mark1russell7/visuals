/** The schemas of the procedure of the beats of a graph. Each schema has the type of the plain functions of `@mark1russell7/visuals/graph/rhythm`. */
import type { PictureRhythms, RhythmGraph, RhythmTime } from "@mark1russell7/visuals/graph/rhythm";
import * as z from "zod";

/** The largest number of the boxes and of the routes in one call. */
export const GRAPH_MAX = 10_000;

/** The input of `graph.rhythm`: the boxes, the routes, the count of the beats of each box, and the time of one loop. */
export type GraphRhythmInput = RhythmGraph;

/** The schema of the input of `graph.rhythm`. */
export const graphRhythmInputSchema: z.ZodType<GraphRhythmInput> = z
  .object({
    boxes: z.array(z.string()).max(GRAPH_MAX),
    routes: z.array(z.object({ id: z.string(), source: z.string(), target: z.string() }).strict()).max(GRAPH_MAX),
    beats: z.record(z.string(), z.number()),
    loop: z.number().optional(),
  })
  .strict();

const timeSchema: z.ZodType<RhythmTime> = z.object({ exact: z.string(), at: z.number(), seconds: z.string().optional(), time: z.number().optional() }).strict();

/** The output of `graph.rhythm`: the exact times of each box, the times that the ends of each route share, one text, and the faults. */
export interface GraphRhythmOutput extends PictureRhythms {
  readonly text: string;
  readonly faults: readonly { readonly part: string; readonly message: string }[];
}

/** The schema of the output of `graph.rhythm`. */
export const graphRhythmOutputSchema: z.ZodType<GraphRhythmOutput> = z
  .object({
    boxes: z.array(z.object({ id: z.string(), beats: z.number(), times: z.array(timeSchema) }).strict()),
    routes: z.array(z.object({ id: z.string(), source: z.string(), target: z.string(), shared: z.array(timeSchema) }).strict()),
    text: z.string(),
    faults: z.array(z.object({ part: z.string(), message: z.string() }).strict()),
  })
  .strict();

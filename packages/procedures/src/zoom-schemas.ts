/** The schemas of the procedure of the zoom levels. Each schema has the type of the plain functions of `@mark1russell7/visuals`. */
import type { NestNode, NestPlace } from "@mark1russell7/visuals/capacity";
import type { ZoomThresholds } from "@mark1russell7/visuals/zoom";
import * as z from "zod";

/** The largest number of the boxes of one parent, and of the open boxes, in one call. */
export const ZOOM_MAX = 10_000;

const length = z.number().nonnegative();

const nodeSchema: z.ZodType<NestNode> = z
  .object({
    record: z.string(),
    size: length.nullable(),
    part: length.max(1).optional(),
    get children() {
      return z.array(nodeSchema).max(ZOOM_MAX).optional();
    },
  })
  .strict();

const placeSchema: z.ZodType<NestPlace> = z.object({ x: z.number(), y: z.number().optional(), z: z.number(), w: length, d: length, h: length }).strict();

/** The input of `zoom.boxes`: a nest, its place, the zoom and the boxes that are open before the call. */
export interface ZoomBoxesInput {
  readonly root: NestNode;
  readonly place: NestPlace;
  /** The number of CSS pixels for one unit of the place. */
  readonly zoom: number;
  readonly open?: readonly string[] | undefined;
  readonly thresholds?: ZoomThresholds | undefined;
}

/** The schema of the input of `zoom.boxes`. */
export const zoomBoxesInputSchema: z.ZodType<ZoomBoxesInput> = z
  .object({
    root: nodeSchema,
    place: placeSchema,
    zoom: length,
    open: z.array(z.string()).max(ZOOM_MAX).optional(),
    thresholds: z.object({ open: length, close: length }).strict().optional(),
  })
  .strict();

/** A box that a flat picture shows at a zoom. */
export interface ZoomBox {
  readonly record: string;
  readonly parent: string | null;
  readonly depth: number;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  /** This value is true if the picture shows the parts of the box. */
  readonly open: boolean;
}

/** The output of `zoom.boxes`: the boxes of the picture, each box before the boxes in it. */
export interface ZoomBoxesOutput {
  readonly boxes: readonly ZoomBox[];
}

/** The schema of the output of `zoom.boxes`. */
export const zoomBoxesOutputSchema: z.ZodType<ZoomBoxesOutput> = z
  .object({ boxes: z.array(z.object({ record: z.string(), parent: z.string().nullable(), depth: z.number(), x: z.number(), z: z.number(), w: z.number(), d: z.number(), open: z.boolean() }).strict()) })
  .strict();

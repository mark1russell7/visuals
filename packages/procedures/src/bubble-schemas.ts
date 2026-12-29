/** The schemas of the procedure of the bubbles. Each schema has the types of the plain functions of `@mark1russell7/visuals/bubble`. */
import { readTrail, type BubbleFaultCode, type BubbleRef } from "@mark1russell7/visuals/bubble";
import * as z from "zod";

/** The largest number of the scenes and of the bubbles of one scene in one call. */
export const BUBBLE_MAX = 10_000;

/** The largest number of the levels of a path in one call. The output has the path of each open level, so a longer path gives too much text. */
export const TRAIL_MAX = 100;

const refSchema: z.ZodType<BubbleRef> = z.object({ kind: z.string(), id: z.string() }).strict();

/** One bubble of a scene as data: its name, its text and the reference of its scene. */
export interface BubbleEntry {
  readonly record: string;
  readonly label: string;
  readonly content: BubbleRef;
}

/** One scene of a host as data: its reference and its bubbles. */
export interface BubbleSceneEntry extends BubbleRef {
  readonly bubbles?: readonly BubbleEntry[] | undefined;
}

/** The input of `bubble.trail`: the scenes, the first scene, the path before the call and one step. */
export interface BubbleTrailInput {
  readonly root: BubbleRef;
  readonly scenes: readonly BubbleSceneEntry[];
  /** The text of the trail before the call, for example `/orders/check`. The default is the first scene. */
  readonly path?: string | undefined;
  /** The count of the levels to go back. This step comes before `open`. */
  readonly back?: number | undefined;
  /** The name of the bubble to open. */
  readonly open?: string | undefined;
}

/** The schema of the input of `bubble.trail`. */
export const bubbleTrailInputSchema: z.ZodType<BubbleTrailInput> = z
  .object({
    root: refSchema,
    scenes: z.array(z.object({ kind: z.string(), id: z.string(), bubbles: z.array(z.object({ record: z.string(), label: z.string(), content: refSchema }).strict()).max(BUBBLE_MAX).optional() }).strict()).max(BUBBLE_MAX),
    path: z
      .string()
      .refine((text) => (readTrail(text)?.length ?? Infinity) <= TRAIL_MAX, { message: `The path is not the text of a trail with ${String(TRAIL_MAX)} levels or fewer` })
      .optional(),
    back: z.number().int().nonnegative().optional(),
    open: z.string().optional(),
  })
  .strict()
  .refine(({ path = "", back = 0, open }) => open === undefined || Math.max((readTrail(path)?.length ?? 0) - back, 0) < TRAIL_MAX, { message: `The trail has more than ${String(TRAIL_MAX)} levels after the step` });

/** One bubble with the path that opens it. */
export interface BubblePlace {
  readonly record: string;
  readonly label: string;
  readonly path: string;
}

/** The output of `bubble.trail`: where a person is after the step. */
export interface BubbleTrailOutput {
  /** The text of the longest part of the trail that the scenes have. */
  readonly path: string;
  /** The reference of the open scene. */
  readonly scene: BubbleRef;
  /** The open bubbles, from the outside to the inside. */
  readonly open: readonly BubblePlace[];
  /** The bubbles of the open scene. */
  readonly bubbles: readonly BubblePlace[];
  /** The fault of the first level that has no scene, or null. */
  readonly fault: { readonly code: BubbleFaultCode; readonly message: string } | null;
}

const placeSchema = z.object({ record: z.string(), label: z.string(), path: z.string() }).strict();

/** The schema of the output of `bubble.trail`. */
export const bubbleTrailOutputSchema: z.ZodType<BubbleTrailOutput> = z
  .object({
    path: z.string(),
    scene: refSchema,
    open: z.array(placeSchema),
    bubbles: z.array(placeSchema),
    fault: z.object({ code: z.enum(["unknown-kind", "no-scene", "failed", "unknown-bubble"]), message: z.string() }).strict().nullable(),
  })
  .strict();

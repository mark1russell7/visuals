/** The schemas of the procedure of the camera. Each schema has the type of the plain functions of `@mark1russell7/visuals/graph`. */
import type { PictureView, ZoomLimits } from "@mark1russell7/visuals/graph";
import * as z from "zod";

/** The largest number of the steps in one call. */
export const CAMERA_MAX_STEPS = 10_000;

/** A point of the screen, in CSS pixels. */
export interface CameraPoint {
  readonly x: number;
  readonly y: number;
}

/** One step of a camera: a move, a zoom at a screen point, or a pinch of two pointers. */
export type CameraStep =
  | { readonly kind: "pan"; readonly dx: number; readonly dy: number }
  | { readonly kind: "zoom"; readonly at: CameraPoint; readonly factor: number }
  | { readonly kind: "pinch"; readonly before: readonly [CameraPoint, CameraPoint]; readonly after: readonly [CameraPoint, CameraPoint] };

/** The input of `camera.move`: the view before the steps, the steps and the limits of the camera. */
export interface CameraMoveInput {
  /** The view before the steps. The default shows each point of the picture at its own position. */
  readonly view?: PictureView | undefined;
  readonly steps: readonly CameraStep[];
  readonly limits?: ZoomLimits | undefined;
  /** The largest pan on each axis, in CSS pixels. */
  readonly most?: number | undefined;
}

const positive = z.number().positive();
const pointSchema = z.object({ x: z.number(), y: z.number() }).strict();
const pairSchema = z.tuple([pointSchema, pointSchema]);
const viewSchema = z.object({ x: z.number(), y: z.number(), k: positive }).strict();

const stepSchema: z.ZodType<CameraStep> = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pan"), dx: z.number(), dy: z.number() }).strict(),
  z.object({ kind: z.literal("zoom"), at: pointSchema, factor: positive }).strict(),
  z.object({ kind: z.literal("pinch"), before: pairSchema, after: pairSchema }).strict(),
]);

/** The schema of the input of `camera.move`. */
export const cameraMoveInputSchema: z.ZodType<CameraMoveInput> = z
  .object({
    view: viewSchema.optional(),
    steps: z.array(stepSchema).max(CAMERA_MAX_STEPS),
    limits: z
      .object({ min: positive, max: positive })
      .strict()
      .refine(({ min, max }) => min <= max, { message: "The least zoom is not more than the largest zoom" })
      .optional(),
    most: z.number().nonnegative().optional(),
  })
  .strict();

/** The output of `camera.move`: the view after the steps, and its value of the CSS property `transform`. */
export interface CameraMoveOutput {
  readonly view: PictureView;
  readonly transform: string;
  /** The count of the steps that changed the view. A zoom at a limit changes nothing. */
  readonly changed: number;
}

/** The schema of the output of `camera.move`. */
export const cameraMoveOutputSchema: z.ZodType<CameraMoveOutput> = z.object({ view: viewSchema, transform: z.string(), changed: z.number().int().nonnegative() }).strict();

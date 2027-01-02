/** The schemas of the procedures of the camera. Each schema has the type of the plain functions of `@mark1russell7/visuals/graph`. */
import type { FillOptions, PictureView, ZoomLimits } from "@mark1russell7/visuals/graph";
import * as z from "zod";

/** The largest number of the steps in one call. */
export const CAMERA_MAX_STEPS = 10_000;

/** The largest number of the cards in one call. */
export const CAMERA_MAX_CARDS = 10_000;

/** A rectangle of the picture, or of the screen in CSS pixels. */
export interface CameraRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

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

const limitsSchema = z
  .object({ min: positive, max: positive })
  .strict()
  .refine(({ min, max }) => min <= max, { message: "The least zoom is not more than the largest zoom" });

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
    limits: limitsSchema.optional(),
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

/** The input of `camera.fill`: the rectangle that stays whole, the cards that fill the area, the area of the screen and the options of `fillArea`. */
export interface CameraFillInput extends FillOptions {
  /** The rectangle of the picture that stays whole, for example the newest card. */
  readonly keep: CameraRect;
  readonly cards: readonly CameraRect[];
  /** The area of the screen, in CSS pixels. */
  readonly area: CameraRect;
}

const rectSchema = z.object({ x: z.number(), y: z.number(), w: z.number().nonnegative(), h: z.number().nonnegative() }).strict();

/** The schema of the input of `camera.fill`. */
export const cameraFillInputSchema: z.ZodType<CameraFillInput> = z
  .object({
    keep: rectSchema,
    cards: z.array(rectSchema).max(CAMERA_MAX_CARDS),
    area: z.object({ x: z.number(), y: z.number(), w: positive, h: positive }).strict(),
    least: positive,
    most: positive.optional(),
    padding: z.number().nonnegative().optional(),
    full: z.number().min(0).max(1).optional(),
    limits: limitsSchema.optional(),
  })
  .strict();

/** The output of `camera.fill`: the view, its value of the CSS property `transform`, and the measures of the area. */
export interface CameraFillOutput {
  readonly view: PictureView;
  readonly transform: string;
  /** The part of the area that the cards fill, from 0 to 1: the smaller one of the width and the height. */
  readonly filled: number;
  /** The number of cards that the area shows whole. */
  readonly whole: number;
}

/** The schema of the output of `camera.fill`. */
export const cameraFillOutputSchema: z.ZodType<CameraFillOutput> = z.object({ view: viewSchema, transform: z.string(), filled: z.number(), whole: z.number().int().nonnegative() }).strict();

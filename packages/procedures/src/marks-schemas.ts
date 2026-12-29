/** The schemas of the procedure of the cube form of marks. Each schema has the types of the plain functions of `@mark1russell7/visuals/marks`. */
import { CUBES_MOST, type Cube, type CubeOptions, type LinkMark, type PointMark, type RunMark } from "@mark1russell7/visuals/marks";
import * as z from "zod";

/** The largest number of the marks, of the points of a run and of the cubes of an edge in one call. */
export const MARKS_MAX = 10_000;

/** The largest number of cubes that one call can ask for. An edge counts with the largest number of its cubes. */
export const CUBES_MAX = 500_000;

const point = z.object({ x: z.number(), y: z.number(), z: z.number() }).strict();
const frame = z.object({ at: point, out: point }).strict();
const base = { record: z.string(), kind: z.string(), level: z.enum(["unknown", "ok", "near", "over"]), label: z.string() };
const end = z.object({ record: z.string(), at: point }).strict();

/** A mark that has a cube form: a point, a run or a link. */
export type CubeMark = PointMark | RunMark | LinkMark;

const markSchema: z.ZodType<CubeMark> = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("point"), frame, size: z.number().optional() }).strict(),
  z.object({ ...base, type: z.literal("run"), path: z.array(frame).min(2).max(MARKS_MAX), width: z.number() }).strict(),
  z.object({ ...base, type: z.literal("link"), from: end, to: end }).strict(),
]);

/** The input of `marks.cubes`: the marks and the options of `cubeForms`. */
export interface MarksCubesInput extends CubeOptions {
  readonly marks: readonly CubeMark[];
}

const length = z.number().positive();

/** The schema of the input of `marks.cubes`. */
export const marksCubesInputSchema: z.ZodType<MarksCubesInput> = z
  .object({ marks: z.array(markSchema).max(MARKS_MAX), size: length.optional(), edge: length.optional(), gap: z.number().nonnegative().optional(), most: z.number().int().min(1).max(MARKS_MAX).optional() })
  .strict()
  .refine(({ marks, most = CUBES_MOST }) => marks.reduce((count, { type }) => count + (type === "point" ? 1 : most), 0) <= CUBES_MAX, { message: `The marks can have more than ${String(CUBES_MAX)} cubes. Give fewer marks or a smaller \`most\`.` });

/** The cubes of one mark, and the place of its label. */
export interface MarkCubes {
  readonly record: string;
  readonly label: string;
  readonly anchor: Cube["center"];
  readonly cubes: readonly Cube[];
}

/** The output of `marks.cubes`: the value of `cubeForms`, with the record and the label in place of the mark. */
export interface MarksCubesOutput {
  readonly forms: readonly MarkCubes[];
}

/** The schema of the output of `marks.cubes`. */
export const marksCubesOutputSchema: z.ZodType<MarksCubesOutput> = z
  .object({ forms: z.array(z.object({ record: z.string(), label: z.string(), anchor: point, cubes: z.array(z.object({ center: point, side: z.number(), up: point, along: point }).strict()) }).strict()) })
  .strict();

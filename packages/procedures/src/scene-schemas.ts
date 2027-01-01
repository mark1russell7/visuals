/** The schemas of the procedure of two scenes. Each schema has the type of `compareScenes` of `@mark1russell7/visuals`. */
import type { SceneChange } from "@mark1russell7/visuals";
import * as z from "zod";

/** The largest number of the parts of one scene in one call. */
export const SCENE_MAX_PARTS = 10_000;

/** The largest number of the points of one part. */
export const SCENE_MAX_POINTS = 1000;

/** The largest size of a coordinate. With this limit, the distance between two points is always a finite number. */
export const SCENE_MAX_COORDINATE = 1e12;

/** A point of a scene, in the unit of the scene. */
export interface ScenePoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A part of a scene as data. */
export interface ScenePart {
  /** The name of the record of the part. The parts of one record have one name. */
  readonly record: string;
  /** The points of the part, for example two opposite corners of a box. The sequence of the points has a meaning. */
  readonly points: readonly ScenePoint[];
  /** The look of the part as a text, for example its color and its kind. */
  readonly look?: string | undefined;
}

/** The input of `scene.compare`: the parts of two scenes in one unit. */
export interface SceneCompareInput {
  readonly before: readonly ScenePart[];
  readonly after: readonly ScenePart[];
  /** The largest distance between two points that are the same point. The default is `SAME_POINT`. */
  readonly tolerance?: number | undefined;
}

/** The difference of one record. */
export interface SceneRecordDifference {
  readonly record: string;
  readonly change: SceneChange;
  /** The distance that the record moved, in the unit of the scenes. It is 0 for each other change. */
  readonly distance: number;
  /** The count of the parts of the record in the first scene. */
  readonly before: number;
  /** The count of the parts of the record in the second scene. */
  readonly after: number;
}

/** The output of `scene.compare`. */
export interface SceneCompareOutput {
  /** One difference for each record: first the records of the first scene, then the added records. */
  readonly differences: readonly SceneRecordDifference[];
  /** The count of the records for each kind of change. */
  readonly counts: Readonly<Record<SceneChange, number>>;
}

const coordinate = z.number().min(-SCENE_MAX_COORDINATE).max(SCENE_MAX_COORDINATE);
const partSchema = z
  .object({
    record: z.string(),
    points: z.array(z.object({ x: coordinate, y: coordinate, z: coordinate }).strict()).max(SCENE_MAX_POINTS),
    look: z.string().optional(),
  })
  .strict();
const sceneSchema = z.array(partSchema).max(SCENE_MAX_PARTS);
const count = z.number().int().nonnegative();

/** The schema of the input of `scene.compare`. */
export const sceneCompareInputSchema: z.ZodType<SceneCompareInput> = z.object({ before: sceneSchema, after: sceneSchema, tolerance: z.number().nonnegative().optional() }).strict();

/** The schema of the output of `scene.compare`. */
export const sceneCompareOutputSchema: z.ZodType<SceneCompareOutput> = z
  .object({
    differences: z.array(z.object({ record: z.string(), change: z.enum(["added", "removed", "moved", "changed", "same"]), distance: z.number().nonnegative(), before: count, after: count }).strict()),
    counts: z.object({ added: count, removed: count, moved: count, changed: count, same: count }).strict(),
  })
  .strict();

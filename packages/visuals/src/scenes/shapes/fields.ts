/**
 * The types of a data shape of a scene, and the parts that the shapes share.
 * Each shape has its own module, so the entry of a scene loads its own shape and no other shape.
 */
import { LEVELS } from "../../marks/levels.ts";

/** A field of the rows of a part of a scene. */
export interface SceneField {
  /** The name of the field in each row. */
  readonly name: string;
  /** The kind of the value. A `key` is a text or a finite number, and a `time` is an ISO 8601 text or a number in milliseconds. */
  readonly kind: "number" | "text" | "key" | "time" | "point";
  /** What a viewer does with the field. */
  readonly role: "measure" | "dimension" | "time" | "id" | "ref" | "position" | "label";
  /** One sentence about the field. */
  readonly description: string;
  /** A row can leave out an optional field. */
  readonly optional?: boolean;
  /** The smallest value of a number. */
  readonly min?: number;
  /** The largest value of a number. Only `checkScene` reads it. */
  readonly max?: number;
  /** With `true`, the number is a whole number. Only `checkScene` reads it. */
  readonly whole?: boolean;
  /** The texts that the field can have. Only `checkScene` reads it. */
  readonly oneOf?: readonly string[];
  /** The part whose `id` field the value names. With `acyclic`, the chain of the values ends at a row with no value. */
  readonly refers?: { readonly part: string; readonly acyclic?: boolean };
}

/** A part of the data of a scene: one array of rows. */
export interface ScenePart {
  /** The key of the array in the data. */
  readonly name: string;
  readonly fields: readonly SceneField[];
  /** The data can leave out an optional part. */
  readonly optional?: boolean;
  /** One sentence about the part. */
  readonly description: string;
}

/** A shape of the data of a scene. */
export interface SceneShape {
  /** The id of the shape, for example `scene-globe`. */
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly parts: readonly ScenePart[];
}

/** The other rules of a field. */
type More = Omit<Partial<SceneField>, "name" | "kind" | "role" | "description">;

/** This function gives a field of a row. */
export const field = (name: string, kind: SceneField["kind"], role: SceneField["role"], description: string, more: More = {}): SceneField => ({ name, kind, role, description, ...more });
/** This function gives the field of the id of a row. */
export const id = (what: string): SceneField => field("id", "key", "id", `The id of the ${what}. An event of the scene has it.`);
/** This function gives the field of the name of a row. */
export const label = (what: string): SceneField => field("label", "text", "label", `The name of the ${what} for a person.`);
/** This function gives a field that names a row of a part. */
export const ref = (name: string, part: string, description: string, more: More = {}): SceneField => field(name, "key", "ref", description, { refers: { part }, ...more });
/** This function gives a field with a number. */
export const number = (name: string, description: string, more: More = {}): SceneField => field(name, "number", "measure", description, more);
/** The field of the level of a mark. */
export const level: SceneField = field("level", "text", "dimension", "The level: unknown, ok, near or over. The default is unknown.", { optional: true, oneOf: LEVELS });
/** The three fields of a place in space. */
export const place: readonly SceneField[] = [
  number("x", "The place on the axis x, to the right."),
  number("y", "The place on the axis y, up."),
  number("z", "The place on the axis z, to the front."),
];
/** The field of the turn of a mark. */
export const turn: SceneField = number("turn", "The turn around the axis y, in degrees. The default is 0.", { optional: true });
/** The field of the unit of a value. */
export const unit: SceneField = field("unit", "text", "label", "The unit of the value.", { optional: true });

/** The largest count of cells on one axis of a field or of a grid. A larger count is a fault, so one bad row cannot fill the memory. */
export const MOST_CELLS = 512;

/** The largest count of the marks of one anchor of the orbits. */
export const MOST_ORBITS = 200;

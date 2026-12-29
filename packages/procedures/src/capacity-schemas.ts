/** The schemas of the procedures of the capacity marks. Each schema has the type of the plain function of `@mark1russell7/visuals`. */
import { CAPACITY_FAULT_CODES, CAPACITY_STATES, PART_GLYPHS, type CapacityColors, type CapacityFault, type CapacityMark, type CapacityPicture, type CapacityText, type PartChip, type PartChipColors, type PartChipMark, type PartGlyph } from "@mark1russell7/visuals/capacity";
import { LEVELS, PART_STATES } from "@mark1russell7/visuals/marks";
import * as z from "zod";

/** The largest number of the marks in one call of `capacity.check` or `capacity.text`. */
export const CAPACITY_MAX_MARKS = 10_000;

/** The largest number of the marks in one call of `capacity.picture`, because each picture is a text of some kilobytes. */
export const CAPACITY_MAX_PICTURES = 500;

/** The largest number of the cells of a grid and of the items of a belt. */
const MAX_PARTS = 10_000;

const point = z.object({ x: z.number(), y: z.number(), z: z.number() }).strict();
const frame = z.object({ at: point, out: point }).strict();
const end = z.object({ record: z.string(), at: point }).strict();
const base = { record: z.string(), kind: z.string(), level: z.enum(LEVELS), label: z.string() };

/** The schema of a mark of capacity. A size that is not correct gives a fault of `checkCapacity`, not a refusal. */
export const capacityMarkSchema: z.ZodType<CapacityMark> = z.discriminatedUnion("type", [
  z
    .object({ ...base, type: z.literal("block"), frame, across: point, width: z.number(), depth: z.number(), height: z.number(), capacity: z.number(), used: z.number(), held: z.number(), unit: z.string() })
    .strict(),
  z.object({ ...base, type: z.literal("slots"), frame, across: point, cell: z.number(), columns: z.number(), slots: z.array(z.enum(CAPACITY_STATES)).max(MAX_PARTS) }).strict(),
  z.object({ ...base, type: z.literal("dial"), frame, across: point, radius: z.number(), value: z.number(), limit: z.number().optional() }).strict(),
  z
    .object({
      ...base,
      type: z.literal("belt"),
      path: z.array(frame).max(MAX_PARTS),
      width: z.number(),
      speed: z.number(),
      items: z.array(z.object({ id: z.string(), enter: z.number() }).strict()).max(MAX_PARTS),
    })
    .strict(),
  z.object({ ...base, type: z.literal("beam"), from: end, to: end, width: z.number(), rate: z.number() }).strict(),
]);

/** The input of `capacity.check`: the marks of a capacity. */
export interface CapacityCheckInput {
  readonly marks: readonly CapacityMark[];
}

/** The schema of the input of `capacity.check`. */
export const capacityCheckInputSchema: z.ZodType<CapacityCheckInput> = z.object({ marks: z.array(capacityMarkSchema).max(CAPACITY_MAX_MARKS) }).strict();

/** The output of `capacity.check`: the value of `checkCapacity`. */
export interface CapacityCheckOutput {
  readonly faults: readonly CapacityFault[];
}

const faults = z.array(z.object({ code: z.enum(CAPACITY_FAULT_CODES), index: z.number(), record: z.string(), part: z.string(), message: z.string() }));

/** The schema of the output of `capacity.check`. */
export const capacityCheckOutputSchema: z.ZodType<CapacityCheckOutput> = z.object({ faults });

/** The input of `capacity.text`: the marks, and the time of the text. */
export interface CapacityTextInput extends CapacityCheckInput {
  /** The time in seconds, for the items of a belt. The default is 0. */
  readonly time?: number | undefined;
}

/** The schema of the input of `capacity.text`. */
export const capacityTextInputSchema: z.ZodType<CapacityTextInput> = z.object({ marks: z.array(capacityMarkSchema).max(CAPACITY_MAX_MARKS), time: z.number().optional() }).strict();

/** The text of one mark, with the index and the record name of the mark. */
export interface CapacityMarkText extends CapacityText {
  readonly index: number;
  readonly record: string;
}

/** The output of `capacity.text`: the value of `capacityText` for each mark with no fault, and the faults of the other marks. */
export interface CapacityTextOutput extends CapacityCheckOutput {
  readonly texts: readonly CapacityMarkText[];
}

const textFields = { level: z.string(), state: z.string(), line: z.string() };

/** The schema of the output of `capacity.text`. */
export const capacityTextOutputSchema: z.ZodType<CapacityTextOutput> = z.object({ texts: z.array(z.object({ index: z.number(), record: z.string(), ...textFields })), faults });

/** The input of `capacity.picture`: the marks, the colors, and the time and the size of the pictures. */
export interface CapacityPictureInput extends CapacityTextInput {
  readonly colors: CapacityColors;
  /** The width of each picture, in CSS pixels. The default is the default of `drawCapacity`. */
  readonly width?: number | undefined;
  /** The width of the widest beam of the list, so that two beams have one scale. */
  readonly widest?: number | undefined;
}

/** A color of a picture. A character that ends a rule of CSS gives a refusal, so no picture has a text that is not safe. */
export const colorSchema: z.ZodType<string> = z.string().regex(/^[^<>{};&"'\\]+$/u);

/** The schema of the input of `capacity.picture`. */
export const capacityPictureInputSchema: z.ZodType<CapacityPictureInput> = z
  .object({
    marks: z.array(capacityMarkSchema).max(CAPACITY_MAX_PICTURES),
    colors: z.object({ levels: z.object({ unknown: colorSchema, ok: colorSchema, near: colorSchema, over: colorSchema }).strict(), held: colorSchema, free: colorSchema, track: colorSchema, accent: colorSchema }).strict(),
    time: z.number().optional(),
    width: z.number().optional(),
    widest: z.number().optional(),
  })
  .strict();

/** The flat picture of one mark, with the index and the record name of the mark. */
export interface CapacityMarkPicture extends CapacityPicture {
  readonly index: number;
  readonly record: string;
}

/** The output of `capacity.picture`: the value of `drawCapacity` for each mark with no fault, and the faults of the other marks. */
export interface CapacityPictureOutput extends CapacityCheckOutput {
  readonly pictures: readonly CapacityMarkPicture[];
}

/** The schema of the output of `capacity.picture`. */
export const capacityPictureOutputSchema: z.ZodType<CapacityPictureOutput> = z.object({
  pictures: z.array(z.object({ index: z.number(), record: z.string(), svg: z.string(), viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]), text: z.object(textFields) })),
  faults,
});

/** One part of the input of `capacity.partChip`, with its glyph. */
export interface CapacityPartChipPart extends PartChipMark {
  readonly glyph: PartGlyph;
}

/** The input of `capacity.partChip`: the parts, the colors, and the size of each box. */
export interface CapacityPartChipInput {
  readonly parts: readonly CapacityPartChipPart[];
  readonly colors: PartChipColors;
  /** The width of each box. The default is the default of `drawPartChip`. */
  readonly width?: number | undefined;
  /** The height of each box. The default is the default of `drawPartChip`. */
  readonly height?: number | undefined;
}

/** The schema of the input of `capacity.partChip`. */
export const capacityPartChipInputSchema: z.ZodType<CapacityPartChipInput> = z
  .object({
    parts: z.array(z.object({ record: z.string(), level: z.enum(LEVELS), label: z.string(), state: z.enum(PART_STATES), glyph: z.enum(Object.keys(PART_GLYPHS) as [PartGlyph, ...PartGlyph[]]) }).strict()).max(CAPACITY_MAX_PICTURES),
    colors: z.object({ levels: z.object({ unknown: colorSchema, ok: colorSchema, near: colorSchema, over: colorSchema }).strict(), accent: colorSchema }).strict(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
  })
  .strict();

/** The output of `capacity.partChip`: the value of `drawPartChip` for each part, with the record name of the part. */
export interface CapacityPartChipOutput {
  readonly chips: readonly (PartChip & { readonly record: string })[];
}

/** The schema of the output of `capacity.partChip`. */
export const capacityPartChipOutputSchema: z.ZodType<CapacityPartChipOutput> = z.object({ chips: z.array(z.object({ record: z.string(), svg: z.string(), line: z.string() })) });

/** The schemas of the procedures of the colors of a page. Each schema has the type of the plain functions of `@mark1russell7/visuals/colors`. */
import type { Scheme } from "@mark1russell7/visuals/colors";
import * as z from "zod";

/** The largest number of the values in one call. */
export const COLORS_MAX = 1000;
/** The largest number of characters of a sheet, and of a value. */
export const COLORS_MAX_SHEET = 1_000_000;
const MAX_VALUE = 1000;

/** The input of `colors.sheet`: the text of a style sheet, the values to read, and more properties that win over the sheet. */
export interface ColorsSheetInput {
  readonly css: string;
  readonly values: readonly string[];
  readonly names?: Readonly<Record<string, string>> | undefined;
}

/** The schema of the input of `colors.sheet`. */
export const colorsSheetInputSchema: z.ZodType<ColorsSheetInput> = z
  .object({ css: z.string().max(COLORS_MAX_SHEET), values: z.array(z.string().max(MAX_VALUE)).max(COLORS_MAX), names: z.record(z.string().max(MAX_VALUE), z.string().max(MAX_VALUE)).optional() })
  .strict();

/** The output of `colors.sheet`: the color of each value in the two schemes, and each value that the sheet does not have in a scheme. */
export interface ColorsSheetOutput {
  readonly colors: readonly { readonly value: string; readonly light: string; readonly dark: string }[];
  readonly missing: readonly { readonly value: string; readonly scheme: Scheme }[];
}

/** The schema of the output of `colors.sheet`. */
export const colorsSheetOutputSchema: z.ZodType<ColorsSheetOutput> = z
  .object({ colors: z.array(z.object({ value: z.string(), light: z.string(), dark: z.string() }).strict()), missing: z.array(z.object({ value: z.string(), scheme: z.enum(["light", "dark"]) }).strict()) })
  .strict();

/** The schema of a hexadecimal color with 3 or 6 digits. */
export const hexSchema: z.ZodType<string> = z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);

/** The input of `colors.mix`: two hexadecimal colors, the part of the second color from 0 to 1, and the strength of the light. */
export interface ColorsMixInput {
  readonly from: string;
  readonly to: string;
  readonly part: number;
  readonly strength?: number | undefined;
}

/** The schema of the input of `colors.mix`. */
export const colorsMixInputSchema: z.ZodType<ColorsMixInput> = z.object({ from: hexSchema, to: hexSchema, part: z.number().min(0).max(1), strength: z.number().min(0).optional() }).strict();

/** The output of `colors.mix`: the mixed color as 6 hexadecimal digits. */
export interface ColorsMixOutput {
  readonly color: string;
}

/** The schema of the output of `colors.mix`. */
export const colorsMixOutputSchema: z.ZodType<ColorsMixOutput> = z.object({ color: hexSchema }).strict();

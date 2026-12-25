/**
 * The procedures of the colors of a page: `colors.sheet` and `colors.mix`. They give the values of the plain functions of `@mark1russell7/visuals/colors`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { mixed, NO_COLOR, sheetReader, type Scheme } from "@mark1russell7/visuals/colors";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { colorsMixInputSchema, colorsMixOutputSchema, colorsSheetInputSchema, colorsSheetOutputSchema, type ColorsMixInput, type ColorsMixOutput, type ColorsSheetInput, type ColorsSheetOutput } from "./colors-schemas.ts";
import { observed } from "./telemetry.ts";

const SCHEMES: readonly Scheme[] = ["light", "dark"];

/** The procedure `colors.sheet`: the light and the dark color of each value of a style sheet, and each value that the sheet does not have. */
export const colorsSheet: AnyProcedure = createProcedure()
  .path(["colors", "sheet"])
  .input(colorsSheetInputSchema)
  .output(colorsSheetOutputSchema)
  .meta({ description: "Give the light color and the dark color of each value of a style sheet, for example var(--ink), and the values that the sheet does not have", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: ColorsSheetInput): Promise<ColorsSheetOutput> =>
      observed(
        {
          path: ["colors", "sheet"],
          input: { "visuals.colors.sheet.length": input.css.length, "visuals.colors.values": input.values.length },
          output: ({ missing }: ColorsSheetOutput) => ({ "visuals.colors.missing": missing.length }),
        },
        () => {
          const [light, dark] = [sheetReader(input.css, "light", input.names), sheetReader(input.css, "dark", input.names)];
          const read = input.values.map((value) => ({ value, light: light(value), dark: dark(value) }));
          return {
            colors: read.map((each) => ({ value: each.value, light: each.light ?? NO_COLOR, dark: each.dark ?? NO_COLOR })),
            missing: read.flatMap((each) => SCHEMES.filter((scheme) => each[scheme] === undefined).map((scheme) => ({ value: each.value, scheme }))),
          };
        },
      ),
  )
  .build();

/** The procedure `colors.mix`: the mix of two colors in linear light, as three.js mixes them. */
export const colorsMix: AnyProcedure = createProcedure()
  .path(["colors", "mix"])
  .input(colorsMixInputSchema)
  .output(colorsMixOutputSchema)
  .meta({ description: "Mix two hexadecimal colors in linear light, as three.js does: the part 0 is the first color, and the part 1 is the second color", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: ColorsMixInput): Promise<ColorsMixOutput> =>
      observed({ path: ["colors", "mix"], input: { "visuals.colors.values": 2 }, output: () => ({}) }, () => ({ color: mixed(input.from, input.to, input.part, input.strength) })),
  )
  .build();

/** The procedures of the colors of a page, in the order of their paths. */
export const colorsProcedures: readonly AnyProcedure[] = [colorsMix, colorsSheet];

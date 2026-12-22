/**
 * The procedures of the capacity marks: `capacity.check`, `capacity.picture` and `capacity.text`. Each procedure gives the values of the plain function of `@mark1russell7/visuals/capacity`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { capacityText, checkCapacity, drawCapacity, type CapacityFault, type CapacityMark } from "@mark1russell7/visuals/capacity";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import {
  capacityCheckInputSchema,
  capacityCheckOutputSchema,
  capacityPictureInputSchema,
  capacityPictureOutputSchema,
  capacityTextInputSchema,
  capacityTextOutputSchema,
  type CapacityCheckInput,
  type CapacityCheckOutput,
  type CapacityPictureInput,
  type CapacityPictureOutput,
  type CapacityTextInput,
  type CapacityTextOutput,
} from "./capacity-schemas.ts";
import { observed } from "./telemetry.ts";

/** This function gives the faults of the marks, and one value of `each` for each mark with no fault. */
function soundMarks<T>(marks: readonly CapacityMark[], each: (mark: CapacityMark) => T): { readonly values: readonly (T & { readonly index: number; readonly record: string })[]; readonly faults: readonly CapacityFault[] } {
  const faults = checkCapacity(marks);
  const wrong = new Set(faults.map((fault) => fault.index));
  return { values: marks.flatMap((mark, index) => (wrong.has(index) ? [] : [{ index, record: mark.record, ...each(mark) }])), faults };
}

/** The procedure `capacity.check`: the faults of a list of capacity marks, with `checkCapacity`. */
export const capacityCheck: AnyProcedure = createProcedure()
  .path(["capacity", "check"])
  .input(capacityCheckInputSchema)
  .output(capacityCheckOutputSchema)
  .meta({ description: "Give the faults of a list of capacity marks (blocks, grids of slots, dials, belts and beams), each with its mark, its part and plain words", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: CapacityCheckInput): Promise<CapacityCheckOutput> =>
      observed(
        {
          path: ["capacity", "check"],
          input: { "visuals.capacity.marks": input.marks.length },
          output: (result: CapacityCheckOutput) => ({ "visuals.capacity.faults": result.faults.length }),
        },
        () => ({ faults: checkCapacity(input.marks) }),
      ),
  )
  .build();

/** The procedure `capacity.text`: the level, the values and one line of text of each capacity mark, with `capacityText`. */
export const capacityTexts: AnyProcedure = createProcedure()
  .path(["capacity", "text"])
  .input(capacityTextInputSchema)
  .output(capacityTextOutputSchema)
  .meta({ description: "Give the level, the values and one line of text of each capacity mark at a time, and the faults of the marks", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: CapacityTextInput): Promise<CapacityTextOutput> =>
      observed(
        {
          path: ["capacity", "text"],
          input: { "visuals.capacity.marks": input.marks.length },
          output: (result: CapacityTextOutput) => ({ "visuals.capacity.texts": result.texts.length, "visuals.capacity.faults": result.faults.length }),
        },
        () => {
          const { values, faults } = soundMarks(input.marks, (mark) => capacityText(mark, { time: input.time }));
          return { texts: values, faults };
        },
      ),
  )
  .build();

/** The procedure `capacity.picture`: the flat picture of each capacity mark as SVG, with `drawCapacity`. */
export const capacityPicture: AnyProcedure = createProcedure()
  .path(["capacity", "picture"])
  .input(capacityPictureInputSchema)
  .output(capacityPictureOutputSchema)
  .meta({ description: "Give the flat picture of each capacity mark as SVG in the colors of the caller at a time, with its text, and the faults of the marks", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: CapacityPictureInput): Promise<CapacityPictureOutput> =>
      observed(
        {
          path: ["capacity", "picture"],
          input: { "visuals.capacity.marks": input.marks.length },
          output: (result: CapacityPictureOutput) => ({ "visuals.capacity.pictures": result.pictures.length, "visuals.capacity.faults": result.faults.length }),
        },
        () => {
          const { time, width, widest } = input;
          const { values, faults } = soundMarks(input.marks, (mark) => drawCapacity(mark, input.colors, { time, width, widest }));
          return { pictures: values, faults };
        },
      ),
  )
  .build();

/** The procedures of the capacity marks, in the order of their paths. */
export const capacityProcedures: readonly AnyProcedure[] = [capacityCheck, capacityPicture, capacityTexts];

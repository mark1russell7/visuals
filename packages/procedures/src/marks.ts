/**
 * The procedure of the marks: `marks.cubes`. It gives the values of the plain functions of `@mark1russell7/visuals/marks`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { cubeForms } from "@mark1russell7/visuals/marks";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { marksCubesInputSchema, marksCubesOutputSchema, type MarksCubesInput, type MarksCubesOutput } from "./marks-schemas.ts";
import { observed } from "./telemetry.ts";

/** The procedure `marks.cubes`: the cubes of the nodes and of the edges of a graph, with `cubeForms`. */
export const marksCubes: AnyProcedure = createProcedure()
  .path(["marks", "cubes"])
  .input(marksCubesInputSchema)
  .output(marksCubesOutputSchema)
  .meta({ description: "Give the cube of each node and the row of cubes of each edge, with the place of each label", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: MarksCubesInput): Promise<MarksCubesOutput> =>
      observed(
        {
          path: ["marks", "cubes"],
          input: { "visuals.marks.count": input.marks.length },
          output: (result: MarksCubesOutput) => ({ "visuals.marks.cubes": result.forms.reduce((count, { cubes }) => count + cubes.length, 0) }),
        },
        () => ({ forms: cubeForms(input.marks, input).map(({ mark: { record, label }, anchor, cubes }) => ({ record, label, anchor, cubes })) }),
      ),
  )
  .build();

/** The procedures of the marks, in the order of their paths. */
export const marksProcedures: readonly AnyProcedure[] = [marksCubes];

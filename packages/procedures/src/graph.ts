/**
 * The procedure of the beats of a graph: `graph.rhythm`. It gives the values of the plain functions of `@mark1russell7/visuals/graph/rhythm`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkPictureRhythms, pictureRhythms, pictureRhythmText } from "@mark1russell7/visuals/graph/rhythm";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { graphRhythmInputSchema, graphRhythmOutputSchema, type GraphRhythmInput, type GraphRhythmOutput } from "./graph-schemas.ts";
import { observed } from "./telemetry.ts";

/** The procedure `graph.rhythm`: the exact times of the beats of each box, and the times that the two ends of each route share. */
export const graphRhythm: AnyProcedure = createProcedure()
  .path(["graph", "rhythm"])
  .input(graphRhythmInputSchema)
  .output(graphRhythmOutputSchema)
  .meta({ description: "Give the exact times of the beats of each box of a graph, and the times at which the two ends of each route beat together", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: GraphRhythmInput): Promise<GraphRhythmOutput> =>
      observed(
        {
          path: ["graph", "rhythm"],
          input: { "visuals.graph.boxes": input.boxes.length, "visuals.graph.routes": input.routes.length },
          output: ({ boxes, routes, faults }: GraphRhythmOutput) => ({
            "visuals.graph.beats": boxes.reduce((sum, { beats }) => sum + beats, 0),
            "visuals.graph.shared": routes.reduce((sum, { shared }) => sum + shared.length, 0),
            "visuals.graph.faults": faults.length,
          }),
        },
        () => {
          const rhythms = pictureRhythms(input);
          return { ...rhythms, text: pictureRhythmText(rhythms), faults: checkPictureRhythms(input) };
        },
      ),
  )
  .build();

/** The procedures of a graph, in the order of their paths. */
export const graphProcedures: readonly AnyProcedure[] = [graphRhythm];

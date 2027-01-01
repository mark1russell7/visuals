/**
 * The procedure of two scenes: `scene.compare`. It gives the values of `compareScenes` of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { compareScenes, type SceneChange } from "@mark1russell7/visuals";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { sceneCompareInputSchema, sceneCompareOutputSchema, type SceneCompareInput, type SceneCompareOutput, type ScenePart } from "./scene-schemas.ts";
import { observed } from "./telemetry.ts";

/** The procedure `scene.compare`: the records that are new, gone, moved or changed between two scenes, with `compareScenes`. */
export const sceneCompare: AnyProcedure = createProcedure()
  .path(["scene", "compare"])
  .input(sceneCompareInputSchema)
  .output(sceneCompareOutputSchema)
  .meta({ description: "Compare two scenes of parts with points: the records that are new, gone, moved or changed, and the distance of each move", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: SceneCompareInput): Promise<SceneCompareOutput> =>
      observed(
        {
          path: ["scene", "compare"],
          input: { "visuals.scene.before_parts": input.before.length, "visuals.scene.after_parts": input.after.length },
          output: ({ differences, counts }: SceneCompareOutput) => ({ "visuals.scene.records": differences.length, "visuals.scene.different_records": differences.length - counts.same }),
        },
        () => {
          const counts: Record<SceneChange, number> = { added: 0, removed: 0, moved: 0, changed: 0, same: 0 };
          const differences = compareScenes<ScenePart>(input.before, input.after, {
            record: (part) => part.record,
            points: (part) => part.points,
            look: (part) => part.look ?? "",
            tolerance: input.tolerance,
          }).map(({ record, change, distance, before, after }) => {
            counts[change] += 1;
            return { record, change, distance, before: before.length, after: after.length };
          });
          return { differences, counts };
        },
      ),
  )
  .build();

/** The procedures of two scenes, in the order of their paths. */
export const sceneProcedures: readonly AnyProcedure[] = [sceneCompare];

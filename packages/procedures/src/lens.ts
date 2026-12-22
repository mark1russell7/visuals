/**
 * The procedures of the lenses: `lens.coverage` and `lens.states`. Each procedure gives the values of the plain functions of `@mark1russell7/visuals/lens`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { LANE_LEVELS, laneAt, laneText, lensCoverage, secondsOf, type LensCoverage } from "@mark1russell7/visuals/lens";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { lensCoverageInputSchema, lensCoverageOutputSchema, lensStatesInputSchema, lensStatesOutputSchema, type LensCoverageInput, type LensStatesInput, type LensStatesOutput } from "./lens-schemas.ts";
import { observed } from "./telemetry.ts";

/** The procedure `lens.coverage`: the parts of a system that no lens shows, with `lensCoverage`. */
export const lensCoverageProcedure: AnyProcedure = createProcedure()
  .path(["lens", "coverage"])
  .input(lensCoverageInputSchema)
  .output(lensCoverageOutputSchema)
  .meta({ description: "Count the parts of a system that have a lens, for each level, and name each part with no lens", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: LensCoverageInput): Promise<LensCoverage> =>
      observed(
        {
          path: ["lens", "coverage"],
          input: { "visuals.lens.parts": input.catalog.parts.length, "visuals.lens.lenses": input.lenses.length },
          output: (result: LensCoverage) => ({ "visuals.lens.shown": result.shown, "visuals.lens.faults": result.faults.length }),
        },
        () => lensCoverage(input.catalog, input.lenses),
      ),
  )
  .build();

/** The procedure `lens.states`: the state and the text of each lane at a time, with `laneAt` and `laneText`. */
export const lensStates: AnyProcedure = createProcedure()
  .path(["lens", "states"])
  .input(lensStatesInputSchema)
  .output(lensStatesOutputSchema)
  .meta({ description: "Give the state of each lane of a story at a time: if it waits, possibly knows, knows or does not learn of the fault", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: LensStatesInput): Promise<LensStatesOutput> =>
      observed(
        {
          path: ["lens", "states"],
          input: { "visuals.lens.lanes": input.lanes.length },
          output: (result: LensStatesOutput) => ({ "visuals.lens.known": result.states.filter(({ level }) => level === "ok").length }),
        },
        () => {
          const at = secondsOf(input.time);
          return {
            states: input.lanes.map((lane) => {
              const now = laneAt(lane, at);
              return { id: lane.id, ...now, level: LANE_LEVELS[now.state], text: laneText(lane, at) };
            }),
          };
        },
      ),
  )
  .build();

/** The procedures of the lenses, in the order of their paths. */
export const lensProcedures: readonly AnyProcedure[] = [lensCoverageProcedure, lensStates];

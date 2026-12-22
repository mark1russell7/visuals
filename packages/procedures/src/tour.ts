/**
 * The procedure of a guided tour: `tour.check`. It gives the values of the plain function of `@mark1russell7/visuals/tour`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { checkTour } from "@mark1russell7/visuals/tour";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { observed } from "./telemetry.ts";
import { tourCheckInputSchema, tourCheckOutputSchema, type TourCheckInput, type TourCheckOutput } from "./tour-schemas.ts";

/** The procedure `tour.check`: the faults of the stops of a guided tour, with `checkTour`. */
export const tourCheck: AnyProcedure = createProcedure()
  .path(["tour", "check"])
  .input(tourCheckInputSchema)
  .output(tourCheckOutputSchema)
  .meta({ description: "Give the faults of the stops of a guided tour, each with its part and plain words", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: TourCheckInput): Promise<TourCheckOutput> =>
      observed(
        { path: ["tour", "check"], input: { "visuals.tour.stops": input.stops.length }, output: (result: TourCheckOutput) => ({ "visuals.tour.faults": result.faults.length }) },
        () => ({ faults: checkTour(input.stops) }),
      ),
  )
  .build();

/** The procedures of a guided tour, in the order of their paths. */
export const tourProcedures: readonly AnyProcedure[] = [tourCheck];

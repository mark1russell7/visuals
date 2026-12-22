/** The schemas of the procedure of a guided tour. Each schema has the type of the plain functions of `@mark1russell7/visuals`. */
import type { TourFault, TourStop } from "@mark1russell7/visuals/tour";
import * as z from "zod";

/** The largest number of the stops in one call. */
export const TOUR_MAX = 1000;

/** The input of `tour.check`: the stops of a tour. */
export interface TourCheckInput {
  readonly stops: readonly TourStop[];
}

/** The schema of the input of `tour.check`. A stop keeps the fields of its page out of the check. */
export const tourCheckInputSchema: z.ZodType<TourCheckInput> = z.object({ stops: z.array(z.object({ id: z.string(), title: z.string(), text: z.string() })).max(TOUR_MAX) }).strict();

/** The output of `tour.check`: the faults of the stops. */
export interface TourCheckOutput {
  readonly faults: readonly TourFault[];
}

/** The schema of the output of `tour.check`. */
export const tourCheckOutputSchema: z.ZodType<TourCheckOutput> = z
  .object({ faults: z.array(z.object({ code: z.enum(["empty", "id", "duplicate", "title", "text"]), part: z.string(), message: z.string() }).strict()) })
  .strict();

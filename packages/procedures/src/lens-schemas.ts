/** The schemas of the procedures of the lenses. Each schema has the type of the plain function of `@mark1russell7/visuals/lens`. */
import type { Quantity } from "@mark1russell7/quantity";
import { quantitySchema } from "@mark1russell7/quantity/schema";
import { LANE_STATES, type Band, type Lane, type LaneAt, type LensCatalog, type LensCoverage } from "@mark1russell7/visuals/lens";
import { LEVELS, type Level } from "@mark1russell7/visuals/marks";
import * as z from "zod";

/** The largest number of the lanes, of the levels, of the parts and of the lenses in one call. */
export const LENS_MAX = 10_000;

/** The largest number of the events, of the facts and of the measured values of a lane, and of the lenses of a part. */
const MAX_PARTS = 1_000;

/** A time of a lane: a quantity with a unit of time. */
const time: z.ZodType<Quantity> = quantitySchema("time");
const band: z.ZodType<Band> = z.object({ low: time, high: time }).strict();

/** The schema of a lane of a lens. */
export const laneSchema: z.ZodType<Lane> = z
  .object({
    id: z.string(),
    verdict: z.enum(["detects", "recovers", "silent", "blind"]),
    band: band.nullable(),
    summary: z.string(),
    facts: z.array(z.object({ label: z.string(), value: z.string(), source: z.enum(["model", "diagnosis"]).optional() }).strict()).max(MAX_PARTS),
    marks: z.array(z.object({ t: time, label: z.string(), kind: z.enum(["send", "fire", "probe", "detect", "recover"]) }).strict()).max(MAX_PARTS),
    measured: z.array(z.object({ cell: z.string(), measured: z.string(), computed: z.string(), href: z.string(), at: time.nullable() }).strict()).max(MAX_PARTS),
    warning: z.string().nullable(),
  })
  .strict();

const level = z.object({ id: z.string(), label: z.string() }).strict();

/** The input of `lens.coverage`: a catalog of the parts of a system, and the names of the lenses. */
export interface LensCoverageInput {
  readonly catalog: LensCatalog;
  readonly lenses: readonly string[];
}

/** The schema of the input of `lens.coverage`. A second name or an unknown name gives a fault of the output, not a refusal. */
export const lensCoverageInputSchema: z.ZodType<LensCoverageInput> = z
  .object({
    catalog: z
      .object({
        levels: z.array(level).max(LENS_MAX),
        parts: z.array(z.object({ id: z.string(), label: z.string(), level: z.string(), lenses: z.array(z.string()).max(MAX_PARTS) }).strict()).max(LENS_MAX),
      })
      .strict(),
    lenses: z.array(z.string()).max(LENS_MAX),
  })
  .strict();

const count = { shown: z.number(), parts: z.number() };

/** The schema of the output of `lens.coverage`: the value of `lensCoverage`. */
export const lensCoverageOutputSchema: z.ZodType<LensCoverage> = z.object({
  ...count,
  levels: z.array(z.object({ id: z.string(), label: z.string(), ...count, gaps: z.array(z.object({ id: z.string(), label: z.string() })) })),
  spare: z.array(z.string()),
  faults: z.array(z.object({ code: z.enum(["twice", "unknown"]), part: z.string(), message: z.string() })),
});

/** The input of `lens.states`: the lanes of a story and one time. */
export interface LensStatesInput {
  readonly lanes: readonly Lane[];
  /** The time, from the start of the story. */
  readonly time: Quantity;
}

/** The schema of the input of `lens.states`. */
export const lensStatesInputSchema: z.ZodType<LensStatesInput> = z.object({ lanes: z.array(laneSchema).max(LENS_MAX), time }).strict();

/** The state of one lane at the time, with its level and its text. */
export interface LensState extends LaneAt {
  readonly id: string;
  readonly level: Level;
  readonly text: string;
}

/** The output of `lens.states`: the state of each lane, in the order of the lanes. */
export interface LensStatesOutput {
  readonly states: readonly LensState[];
}

/** The schema of the output of `lens.states`. */
export const lensStatesOutputSchema: z.ZodType<LensStatesOutput> = z.object({
  states: z.array(z.object({ id: z.string(), state: z.enum(LANE_STATES), level: z.enum(LEVELS), toBand: z.number(), inBand: z.number(), text: z.string() })),
});

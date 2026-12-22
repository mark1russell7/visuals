/** The schemas of the procedures of the tokens. Each schema has the type of the plain function of `@mark1russell7/visuals`. */
import { LEVELS, type TokenFault, type TokenFaultCode, type TokenMark, type TokenPlace } from "@mark1russell7/visuals/marks";
import * as z from "zod";

/** The largest number of the tokens in one call. */
export const TOKENS_MAX = 10_000;

/** The largest number of the hops of a token, and of the points of a hop. */
const MAX_PARTS = 1_000;

const point = z.object({ x: z.number(), y: z.number(), z: z.number() }).strict();

/** The schema of a token. A time or a path that is not correct gives a fault of `checkTokens`, not a refusal. */
export const tokenMarkSchema: z.ZodType<TokenMark> = z
  .object({
    type: z.literal("token"),
    record: z.string(),
    kind: z.string(),
    level: z.enum(LEVELS),
    label: z.string(),
    hops: z.array(z.object({ link: z.string(), points: z.array(point).max(MAX_PARTS), leave: z.number(), arrive: z.number() }).strict()).max(MAX_PARTS),
  })
  .strict();

/** The input of `tokens.check`: a list of tokens. */
export interface TokensCheckInput {
  readonly tokens: readonly TokenMark[];
}

/** The schema of the input of `tokens.check`. */
export const tokensCheckInputSchema: z.ZodType<TokensCheckInput> = z.object({ tokens: z.array(tokenMarkSchema).max(TOKENS_MAX) }).strict();

/** The output of `tokens.check`: the value of `checkTokens`. */
export interface TokensCheckOutput {
  readonly faults: readonly TokenFault[];
}

const CODES = ["name", "level", "number", "path", "order"] as const satisfies readonly TokenFaultCode[];
const faults = z.array(z.object({ code: z.enum(CODES), index: z.number(), record: z.string(), part: z.string(), message: z.string() }));

/** The schema of the output of `tokens.check`. */
export const tokensCheckOutputSchema: z.ZodType<TokensCheckOutput> = z.object({ faults });

/** The input of `tokens.place`: a list of tokens and one time. */
export interface TokensPlaceInput extends TokensCheckInput {
  /** The time, in the unit of the tokens. */
  readonly time: number;
}

/** The schema of the input of `tokens.place`. */
export const tokensPlaceInputSchema: z.ZodType<TokensPlaceInput> = z.object({ tokens: z.array(tokenMarkSchema).max(TOKENS_MAX), time: z.number() }).strict();

/** The state of one token at the time, with the index and the record name of the token. */
export interface TokenState {
  readonly index: number;
  readonly record: string;
  /** One line of text with the name, the place and the level of the token. */
  readonly line: string;
  /** The place of the token. A token that is not in the picture at the time has no place. */
  readonly place?: TokenPlace | undefined;
}

/** The output of `tokens.place`: the state of each token with no fault, and the faults of the other tokens. */
export interface TokensPlaceOutput extends TokensCheckOutput {
  readonly states: readonly TokenState[];
}

/** The schema of the output of `tokens.place`. */
export const tokensPlaceOutputSchema: z.ZodType<TokensPlaceOutput> = z.object({
  states: z.array(
    z.object({
      index: z.number(),
      record: z.string(),
      line: z.string(),
      place: z.object({ at: point, ahead: point, hop: z.number(), link: z.string(), part: z.number(), waits: z.boolean() }).optional(),
    }),
  ),
  faults,
});

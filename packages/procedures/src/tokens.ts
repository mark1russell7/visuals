/**
 * The procedures of the tokens: `tokens.check` and `tokens.place`. Each procedure gives the values of the plain functions of `@mark1russell7/visuals`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { tokenLine } from "@mark1russell7/visuals/capacity";
import { checkTokens, tokenPlace } from "@mark1russell7/visuals/marks";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { observed } from "./telemetry.ts";
import {
  tokensCheckInputSchema,
  tokensCheckOutputSchema,
  tokensPlaceInputSchema,
  tokensPlaceOutputSchema,
  type TokensCheckInput,
  type TokensCheckOutput,
  type TokensPlaceInput,
  type TokensPlaceOutput,
} from "./tokens-schemas.ts";

/** The procedure `tokens.check`: the faults of a list of tokens, with `checkTokens`. */
export const tokensCheck: AnyProcedure = createProcedure()
  .path(["tokens", "check"])
  .input(tokensCheckInputSchema)
  .output(tokensCheckOutputSchema)
  .meta({ description: "Give the faults of a list of tokens that move along links, each with its token, its part and plain words", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: TokensCheckInput): Promise<TokensCheckOutput> =>
      observed(
        {
          path: ["tokens", "check"],
          input: { "visuals.tokens.count": input.tokens.length },
          output: (result: TokensCheckOutput) => ({ "visuals.tokens.faults": result.faults.length }),
        },
        () => ({ faults: checkTokens(input.tokens) }),
      ),
  )
  .build();

/** The procedure `tokens.place`: the place and the line of text of each token at a time, with `tokenPlace` and `tokenLine`. */
export const tokensPlace: AnyProcedure = createProcedure()
  .path(["tokens", "place"])
  .input(tokensPlaceInputSchema)
  .output(tokensPlaceOutputSchema)
  .meta({ description: "Give the place and one line of text of each token at a time, and the faults of the tokens", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: TokensPlaceInput): Promise<TokensPlaceOutput> =>
      observed(
        {
          path: ["tokens", "place"],
          input: { "visuals.tokens.count": input.tokens.length },
          output: (result: TokensPlaceOutput) => ({ "visuals.tokens.places": result.states.filter((state) => state.place !== undefined).length, "visuals.tokens.faults": result.faults.length }),
        },
        () => {
          const faults = checkTokens(input.tokens);
          const wrong = new Set(faults.map((fault) => fault.index));
          const states = input.tokens.flatMap((token, index) => {
            if (wrong.has(index)) return [];
            const place = tokenPlace(token, input.time);
            return [{ index, record: token.record, line: tokenLine(token, input.time), ...(place === undefined ? {} : { place }) }];
          });
          return { states, faults };
        },
      ),
  )
  .build();

/** The procedures of the tokens, in the order of their paths. */
export const tokensProcedures: readonly AnyProcedure[] = [tokensCheck, tokensPlace];

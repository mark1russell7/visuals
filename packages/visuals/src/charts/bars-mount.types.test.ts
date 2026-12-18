import { describe, expectTypeOf, it } from "vitest";
import type { BarsEvent, BarsMountInput, BarsPicked, BarsSelected } from "./bars-mount.ts";

/** The function of the host that gets the events of a mounted bar chart. */
type Emit = NonNullable<BarsMountInput["emit"]>;

/** The payload of one event of a bar chart. */
type PayloadOf<Name extends string, Event extends readonly unknown[]> = Extract<Event, readonly [Name, unknown]>[1];

// `tsc -p tsconfig.test.json` checks these types. At run time, the checks do nothing.
describe("the types of the events of a mounted bar chart", () => {
  it("gives a select with names that are not null", () => {
    expectTypeOf<PayloadOf<"select", BarsEvent>["names"]>().toEqualTypeOf<readonly string[]>();
    expectTypeOf<PayloadOf<"select", BarsEvent>>().toEqualTypeOf<BarsSelected>();
  });

  it("gives a pick with names that are null when a person leaves the chart", () => {
    expectTypeOf<PayloadOf<"pick", BarsEvent>>().toEqualTypeOf<BarsPicked>();
    expectTypeOf<PayloadOf<"pick", BarsEvent>["names"]>().toEqualTypeOf<readonly string[] | null>();
  });

  it("gives the function emit of the host the payload of each event", () => {
    expectTypeOf<Parameters<Emit>>().toEqualTypeOf<BarsEvent>();
    expectTypeOf<PayloadOf<"select", Parameters<Emit>>["names"]>().toEqualTypeOf<readonly string[]>();
  });
});

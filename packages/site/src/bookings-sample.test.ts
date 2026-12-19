import { checkLanes, lanesOfSpans } from "@mark1russell7/visuals/charts/lanes";
import { describe, expect, it } from "vitest";
import { BOOKINGS } from "./bookings-sample.ts";

describe("the sample of the bookings", () => {
  it("gives lanes with no fault, with one lane for each room", () => {
    const { lanes } = lanesOfSpans(BOOKINGS);
    expect(checkLanes(lanes)).toEqual([]);
    expect(lanes.lanes.map((lane) => lane.name)).toEqual(["Main hall", "Small room", "Kitchen"]);
    expect(lanes.lanes.flatMap((lane) => lane.bars)).toHaveLength(BOOKINGS.spans.length);
  });
});

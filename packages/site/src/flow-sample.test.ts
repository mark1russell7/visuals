import { checkFlow, flowModel } from "@mark1russell7/visuals/charts/flow";
import { describe, expect, it } from "vitest";
import { FLOW_SAMPLES } from "./flow-sample.ts";

const sampleOf = (id: string) => FLOW_SAMPLES.find((sample) => sample.id === id)!;

describe("the samples of the flow chart", () => {
  it("have one name each, and a title", () => {
    expect(new Set(FLOW_SAMPLES.map((sample) => sample.id)).size).toBe(FLOW_SAMPLES.length);
    for (const sample of FLOW_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("start with a budget with no fault, where each source equals the sum of its uses", () => {
    const { data } = sampleOf("budget");
    expect(checkFlow(data)).toEqual([]);
    const made = flowModel(data);
    if (made.tag !== "ok") throw new Error("The budget has a fault.");
    const fund = made.value.nodes.find((node) => node.name === "General fund")!;
    expect(fund.in).toBe(fund.out);
    // The grant of the state goes across two columns to the schools.
    expect(made.value.columns).toHaveLength(4);
  });

  it("have a sample with a loop, which the chart shows as a fault", () => {
    expect(checkFlow(sampleOf("loop").data).map((fault) => fault.code)).toEqual(["cycle"]);
  });
});

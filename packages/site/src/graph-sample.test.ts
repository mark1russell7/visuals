import { checkGraph, graphPicture, graphPictureFaults } from "@mark1russell7/visuals/charts/graph";
import { graphRoutes } from "@mark1russell7/visuals/charts/graph-routes";
import { describe, expect, it } from "vitest";
import { GRAPH_SAMPLES } from "./graph-sample.ts";

describe("the samples of the graph view", () => {
  it("have one name each, and a title", () => {
    expect(new Set(GRAPH_SAMPLES.map((sample) => sample.id)).size).toBe(GRAPH_SAMPLES.length);
    for (const sample of GRAPH_SAMPLES) expect(sample.title.length).toBeGreaterThan(10);
  });

  it("draw with no fault of the picture, with the router of highways, except the sample of the fault", () => {
    for (const sample of GRAPH_SAMPLES) {
      const { picture, faults } = graphPicture(sample.input, { router: graphRoutes() });
      if (sample.id === "fault") {
        expect(faults.map((fault) => fault.code)).toEqual(["end"]);
        continue;
      }
      expect(checkGraph(sample.input)).toEqual([]);
      if (picture === undefined) throw new Error(`The sample ${sample.id} has no picture.`);
      expect(graphPictureFaults(picture, sample.input.data.nodes.length)).toEqual([]);
    }
  });
});

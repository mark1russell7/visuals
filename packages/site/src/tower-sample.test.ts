import { towerSceneOf } from "@mark1russell7/visuals/edge-tower";
import { describe, expect, it } from "vitest";
import { TOWER_SAMPLE } from "./tower-sample.ts";

describe("the sample of the towers", () => {
  it("has four towers and no fault", () => {
    const { scene, faults } = towerSceneOf(TOWER_SAMPLE);
    expect(faults).toEqual([]);
    expect(scene?.runs.map(({ id, edges }) => [id, edges.length])).toEqual([["Shop~Orders", 48], ["Shop~Store", 12], ["Orders~Store", 120], ["Orders~Mail", 6]]);
  });
});

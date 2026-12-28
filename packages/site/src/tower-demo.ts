import { whenNear } from "@mark1russell7/visuals/dom";
import { TOWER_SAMPLE } from "./tower-sample.ts";

/**
 * This function starts the 3D view of the graph section: the edges between the same two groups as one glass tower.
 * The view loads when a person comes near it, so the top of the page does not wait for it.
 */
export function startTowers(picture: HTMLElement): void {
  whenNear(picture, () => {
    void import("@mark1russell7/visuals/scenes/edge-tower").then(({ mountEdgeTower }) => {
      picture.replaceChildren();
      mountEdgeTower(picture, { rows: TOWER_SAMPLE, props: { label: "The calls between the parts of a small shop" } });
    });
  });
}

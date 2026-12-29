import { whenNear } from "@mark1russell7/visuals/dom";
import type { BubbleElements } from "./bubble-scenes.ts";

/** This function starts the bubble demo when a person comes near it, so the top of the page does not wait for it. */
export function startBubbles(elements: BubbleElements): void {
  whenNear(elements.picture, () => {
    void import("./bubble-scenes.ts").then(({ startBubbleStage }) => startBubbleStage(elements));
  });
}

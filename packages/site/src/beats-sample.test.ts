import { checkPicture } from "@mark1russell7/layout-contract";
import { checkPictureRhythms, pictureRhythms } from "@mark1russell7/visuals/graph/rhythm";
import { describe, expect, it } from "vitest";
import { BEAT_NODES, BEATS, beatName, BEATS_PICTURE } from "./beats-sample.ts";

const graph = { boxes: BEAT_NODES, routes: BEATS_PICTURE.routes, beats: BEATS };

describe("the sample of the beats of a graph", () => {
  it("has a good picture and good beats", () => {
    expect(checkPicture(BEATS_PICTURE)).toEqual([]);
    expect(checkPictureRhythms(graph)).toEqual([]);
    expect(BEAT_NODES.map(beatName)).toEqual(["Light", "Pump", "Fan"]);
  });

  it("shares the beats that the page tells", () => {
    expect(pictureRhythms(graph).routes.map(({ id, shared }) => [id, shared.map(({ exact }) => exact)])).toEqual([
      ["light-pump", ["0"]],
      ["pump-fan", ["0", "1/2"]],
      ["light-fan", ["0", "1/3", "2/3"]],
    ]);
  });
});

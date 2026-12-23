import { field, id, label, MOST_ORBITS, number, type SceneShape } from "./fields.ts";

/** The shape of the orbits: anchors with counts on the Earth, and comets around it. */
export const ORBITS_SHAPE: SceneShape = {
  id: "scene-orbits",
  title: "Counts around a globe",
  description: "Places on the Earth, each with a count of marks above it, and comets around the ball.",
  parts: [
    {
      name: "anchors",
      description: "One place with its count.",
      fields: [
        id("anchor"),
        label("anchor"),
        field("point", "point", "position", "The place, as WGS84 latitude and longitude in degrees."),
        number("count", "The count of the marks that move above the place.", { min: 0, max: MOST_ORBITS, whole: true }),
        number("landed", "The count of the cups that stand at the place. The default is 0.", { optional: true, min: 0, max: MOST_ORBITS, whole: true }),
      ],
    },
    {
      name: "comets",
      description: "One comet around the ball.",
      optional: true,
      fields: [id("comet"), label("comet"), number("tail", "The length of the tail, from 0 to 1.", { min: 0, max: 1 })],
    },
  ],
};

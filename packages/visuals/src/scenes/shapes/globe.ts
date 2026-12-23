import { field, id, label, level, number, ref, unit, type SceneShape } from "./fields.ts";

/** The shape of the globe and of the still globe: points and areas on the Earth. */
export const GLOBE_SHAPE: SceneShape = {
  id: "scene-globe",
  title: "Places and areas on a globe",
  description: "Points and areas on the Earth, each with a name and a level.",
  parts: [
    {
      name: "points",
      description: "One place.",
      fields: [
        id("point"),
        label("point"),
        level,
        field("point", "point", "position", "The place, as WGS84 latitude and longitude in degrees."),
        number("size", "The width of the dot, in CSS pixels.", { optional: true, min: 1, max: 100 }),
        number("value", "The value at the place.", { optional: true }),
        unit,
      ],
    },
    { name: "areas", description: "One area. The part corners has its edge. An area with no level has the color of land.", optional: true, fields: [id("area"), label("area"), level] },
    {
      name: "corners",
      description: "One corner of the edge of an area. The sequence of the rows is the sequence of the edge.",
      optional: true,
      fields: [
        ref("area", "areas", "The id of the area."),
        field("point", "point", "position", "The corner, as WGS84 latitude and longitude in degrees."),
        number("polygon", "The number of the polygon, for an area of more than one polygon. The default is 0.", { optional: true, min: 0, whole: true }),
        number("ring", "The number of the ring of the polygon. Ring 0 is the outer edge, and each other ring is a hole. The default is 0.", { optional: true, min: 0, whole: true }),
      ],
    },
  ],
};

/** The shape `places` of splay, as the globe reads it. A test compares it with the registry of splay. */
export const PLACES_SHAPE: SceneShape = {
  id: "places",
  title: "Places",
  description: "Points on the Earth, each with an optional value and name.",
  parts: [
    {
      name: "places",
      description: "One place.",
      fields: [
        field("point", "point", "position", "The place, as WGS84 latitude and longitude in degrees."),
        number("value", "The value at the place.", { optional: true }),
        field("label", "text", "label", "The name of the place.", { optional: true }),
      ],
    },
  ],
};

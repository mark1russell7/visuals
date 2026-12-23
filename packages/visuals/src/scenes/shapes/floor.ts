import { field, id, label, level, place, ref, unit, type SceneShape } from "./fields.ts";

/** The shape of the floor: marks with a panel of facts for each one. */
export const FLOOR_SHAPE: SceneShape = {
  id: "scene-floor",
  title: "Marks with panels",
  description: "Marks on a floor. Each mark opens a panel with its facts next to it.",
  parts: [
    { name: "marks", description: "One mark on the floor.", fields: [id("mark"), label("mark"), level, ...place] },
    {
      name: "facts",
      description: "One line of the panel of a mark.",
      optional: true,
      fields: [
        ref("mark", "marks", "The id of the mark."),
        label("fact"),
        field("value", "key", "measure", "The value: a number or a text."),
        unit,
        field("tone", "text", "dimension", "The tone of the value: ok, warn, bad or none. The default is none.", { optional: true, oneOf: ["ok", "warn", "bad", "none"] }),
      ],
    },
  ],
};

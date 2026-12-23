import { field, type SceneShape } from "./fields.ts";

/** The shape of the scrubber: the times at which a picture changes. */
export const MOMENTS_SHAPE: SceneShape = {
  id: "scene-moments",
  title: "Moments",
  description: "The times at which a picture changes, for a control of the time.",
  parts: [
    {
      name: "moments",
      description: "One time.",
      fields: [field("time", "time", "time", "The time."), field("label", "text", "label", "The text of the time on the axis.", { optional: true })],
    },
  ],
};

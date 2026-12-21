/** The parts that the component records of the scenes share, as plain data. */

/** The prop with the name of a scene. */
export const LABEL_PROP = { type: "string", minLength: 1, description: "The name of the scene for a person who does not see it." } as const;

/** The prop that shows or hides the names in the picture. */
export const NAMES_PROP = { type: "boolean", description: "With false, the picture has no names. The default is true." } as const;

/** The prop with the place in the middle of a globe. */
export const CENTER_PROP = {
  type: "object",
  additionalProperties: false,
  required: ["lat", "lon"],
  properties: { lat: { type: "number", minimum: -90, maximum: 90 }, lon: { type: "number", minimum: -180, maximum: 180 } },
  description: "The place in the middle of the picture, in degrees. The default is the middle of the records.",
} as const;

/** The event of a choice. */
export const PICK_ACTION = {
  event: "pick",
  payload: { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: ["string", "number", "null"] } } },
  says: "A person chose a record, or chose no record.",
} as const;

/** The dialect of the schema of the props. */
export const PROPS_DIALECT = "https://json-schema.org/draft/2020-12/schema";

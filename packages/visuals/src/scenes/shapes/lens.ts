import { field, id, label, number, ref, type SceneShape } from "./fields.ts";

/** The shape of a stack of lenses and of their lanes. Each time is in seconds from the start of the story. */
export const LENS_SHAPE: SceneShape = {
  id: "scene-lens",
  title: "The levels of a system and a fault",
  description: "The levels of each host, a lane for each lens, the wires between the hosts and the fault of the story.",
  parts: [
    { name: "levels", description: "One level of the system. The first level is at the bottom.", fields: [id("level"), label("level")] },
    { name: "hosts", description: "One host, for example a computer. Each host has each level.", fields: [id("host"), label("host")] },
    {
      name: "lanes",
      description: "What one level of one host does with the fault.",
      fields: [
        id("lane"),
        label("lane"),
        field("short", "text", "label", "The name on a narrow page.", { optional: true }),
        ref("host", "hosts", "The id of the host."),
        ref("level", "levels", "The id of the level."),
        field("verdict", "text", "dimension", "What the lane does: detects, recovers, silent or blind.", { oneOf: ["detects", "recovers", "silent", "blind"] }),
        number("from", "The first time of the answer, in seconds. A lane that detects or recovers has it.", { optional: true, min: 0 }),
        number("to", "The last time of the answer, in seconds. The default is the first time.", { optional: true, min: 0 }),
        field("summary", "text", "label", "One sentence that tells what the lane does.", { optional: true }),
      ],
    },
    {
      name: "events",
      description: "One event on a lane, for example a retry.",
      optional: true,
      fields: [
        ref("lane", "lanes", "The id of the lane."),
        number("at", "The time of the event, in seconds.", { min: 0 }),
        field("kind", "text", "dimension", "The kind of the event: send, fire, probe, detect or recover.", { oneOf: ["send", "fire", "probe", "detect", "recover"] }),
        field("label", "text", "label", "The name of the event."),
      ],
    },
    {
      name: "wires",
      description: "A link between two places.",
      optional: true,
      fields: [
        id("wire"),
        label("wire"),
        ref("from", "hosts", "The id of the host at the start."),
        ref("fromLevel", "levels", "The id of the level at the start."),
        ref("to", "hosts", "The id of the host at the end."),
        ref("toLevel", "levels", "The id of the level at the end."),
        field("state", "text", "dimension", "The state of the wire: whole or cut. The fault cuts a wire with the state cut. The default is whole.", { optional: true, oneOf: ["whole", "cut"] }),
      ],
    },
    {
      name: "faults",
      description: "The fault of the story. The picture has one fault.",
      optional: true,
      fields: [
        field("label", "text", "label", "The name of the fault."),
        number("start", "The start of the fault, in seconds. The default is 0.", { optional: true, min: 0 }),
        number("end", "The end of the fault, in seconds. A fault with no end stays.", { optional: true, min: 0 }),
      ],
    },
  ],
};

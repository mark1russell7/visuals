import { LABEL_PROP, NAMES_PROP, PICK_ACTION, PROPS_DIALECT } from "./record-parts.ts";

/** The rows of the preview: a wire between two computers goes out, and each level learns of it at its own time. Each value is made up. */
const STORY = {
  levels: [
    { id: "link", label: "Link" },
    { id: "tcp", label: "TCP" },
    { id: "program", label: "Program" },
  ],
  hosts: [
    { id: "client", label: "Client" },
    { id: "server", label: "Server" },
  ],
  lanes: [
    { id: "program", label: "Program", short: "Prog", host: "client", level: "program", verdict: "detects", from: 30, summary: "The limit of the program ends." },
    { id: "tcp", label: "TCP", host: "client", level: "tcp", verdict: "recovers", from: 6.3, to: 6.5, summary: "A retry goes through after the fault." },
    { id: "link", label: "Link", host: "client", level: "link", verdict: "detects", from: 0.002, to: 0.04, summary: "The card loses the signal." },
    { id: "idle", label: "Server", host: "server", level: "program", verdict: "silent", summary: "The server waits for data." },
  ],
  events: [
    { lane: "tcp", at: 0.2, kind: "send", label: "retry 1" },
    { lane: "tcp", at: 3, kind: "send", label: "retry 4" },
    { lane: "tcp", at: 6.3, kind: "recover", label: "the retry goes through" },
  ],
  wires: [{ id: "wire", label: "The wire", from: "client", fromLevel: "link", to: "server", toLevel: "link", state: "cut" }],
  faults: [{ label: "The wire is out", start: 0, end: 5 }],
} as const;

const ONE = {
  levels: [{ id: 1, label: "Disk" }],
  hosts: [{ id: "a", label: "Computer" }],
  lanes: [{ id: "disk", label: "Disk", host: "a", level: 1, verdict: "blind" }],
} as const;

/** The same rows with a verdict that is not a text, and with a host that is not there. */
const WRONG_VERDICT = { levels: [{ id: 1, label: "Disk" }], hosts: [{ id: "a", label: "Computer" }], lanes: [{ id: "disk", label: "Disk", host: "a", level: 1, verdict: 4 }] } as const;
const WRONG_HOST = { levels: [{ id: 1, label: "Disk" }], hosts: [{ id: "a", label: "Computer" }], lanes: [{ id: "disk", label: "Disk", host: "b", level: 1, verdict: "blind" }] } as const;

const TIME_PROP = { type: "number", minimum: 0, description: "The time of the picture, in seconds from the start of the story. The default is 0." } as const;

/**
 * The component record of the stack of lenses in space, for the entry `/catalog` of `@mark1russell7/splay`. It is plain data.
 * It accepts the shape `scene-lens`: the levels of each host, the lanes of the lenses, the wires and the fault.
 * The host serves the files of `build/` of this package below `/shared/visuals/`. A host with a different address changes `module.href`.
 */
export const LENS_SCENE_RECORD = {
  id: "scene.lens",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Levels of a system",
  hint: "The levels of each computer as planes. Each plane fills until its level knows of the fault.",
  icon: ["M12 3l9 4-9 4-9-4z","M3 12l9 4 9-4","M3 17l9 4 9-4"],
  layer: "scene",
  order: 170,
  accepts: [{ shape: "scene-lens" }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      time: TIME_PROP as typeof TIME_PROP,
      view: { enum: ["tilt", "front"], description: "The first view: from the side, or from the front. The default is tilt." },
      names: NAMES_PROP as typeof NAMES_PROP,
    },
  },
  actions: [PICK_ACTION as typeof PICK_ACTION],
  module: { href: "/shared/visuals/scenes/lens.js", export: "mountLens" },
  fits: [
    { words: ["fault", "levels", "stack", "network", "layers"], weight: 3 },
    { words: ["outage", "detect", "recover", "wire", "protocol"], weight: 2 },
  ],
  preview: { props: { label: "Two computers and a wire that goes out", time: 3 }, rows: STORY as typeof STORY },
  tests: {
    fit: [
      { props: {}, rows: ONE as typeof ONE },
      { props: { view: "front", names: false }, rows: STORY as typeof STORY },
    ],
    misfit: [
      { props: {}, rows: WRONG_VERDICT as typeof WRONG_VERDICT, field: "/rows/lanes/0/verdict" },
      { props: {}, rows: WRONG_HOST as typeof WRONG_HOST, field: "/rows/lanes/0/host" },
      { props: { time: -1 }, rows: ONE as typeof ONE, field: "/props/time" },
    ],
  },
} as const;

/**
 * The component record of the timeline of lanes. It accepts the same shape as `LENS_SCENE_RECORD`.
 * Its event `time` gives the time to a stack of lenses on the same page.
 * The page loads `styles/charts.css` for the colors. The mount gives its own style sheet to the page.
 */
export const LENS_LANES_RECORD = {
  id: "scene.lens-lanes",
  version: "1.0.0",
  kind: "diagram",
  places: ["page"],
  title: "Lanes of a fault",
  hint: "One lane for each level: when it learns of the fault, and when it recovers. A slider moves the time.",
  icon: ["M3 6h18","M3 12h18","M3 18h18","M7 4v4","M12 10v4","M17 16v4"],
  layer: "scene",
  order: 171,
  accepts: [{ shape: "scene-lens" }],
  props: {
    $schema: PROPS_DIALECT as typeof PROPS_DIALECT,
    type: "object",
    additionalProperties: false,
    properties: {
      label: LABEL_PROP as typeof LABEL_PROP,
      time: TIME_PROP as typeof TIME_PROP,
      scale: { enum: ["log", "linear"], description: "The scale of the axis. The default is log, which shows the whole story." },
    },
  },
  actions: [
    PICK_ACTION as typeof PICK_ACTION,
    {
      event: "time",
      payload: { type: "object", additionalProperties: false, required: ["at"], properties: { at: { type: "number" } } },
      says: "A person moved the cursor. The value is in seconds from the start of the story.",
    },
  ],
  module: { href: "/shared/visuals/scenes/lens-lanes.js", export: "mountLensLanes" },
  fits: [
    { words: ["fault", "lanes", "timeline", "detect", "recover"], weight: 3 },
    { words: ["outage", "retry", "timeout", "when"], weight: 2 },
  ],
  preview: { props: { label: "When each level learns of the fault", time: 3 }, rows: STORY as typeof STORY },
  tests: {
    fit: [
      { props: {}, rows: ONE as typeof ONE },
      { props: { scale: "linear" }, rows: STORY as typeof STORY },
    ],
    misfit: [
      { props: {}, rows: WRONG_VERDICT as typeof WRONG_VERDICT, field: "/rows/lanes/0/verdict" },
      { props: { scale: "square" }, rows: ONE as typeof ONE, field: "/props/scale" },
    ],
  },
} as const;

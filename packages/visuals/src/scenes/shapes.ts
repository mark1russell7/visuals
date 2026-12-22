/**
 * The data shapes of the scenes, as plain data. A shape names the parts of the data, and the fields of each row.
 * The types fit the shapes of `@mark1russell7/splay/shapes`, so a host adds `SCENE_SHAPES` to its registry of shapes.
 * The check of splay reads the common rules of a field. `checkScene` also reads the rules `max`, `whole` and `oneOf`.
 */
import { LEVELS } from "../marks/levels.ts";

/** A field of the rows of a part of a scene. */
export interface SceneField {
  /** The name of the field in each row. */
  readonly name: string;
  /** The kind of the value. A `key` is a text or a finite number, and a `time` is an ISO 8601 text or a number in milliseconds. */
  readonly kind: "number" | "text" | "key" | "time" | "point";
  /** What a viewer does with the field. */
  readonly role: "measure" | "dimension" | "time" | "id" | "ref" | "position" | "label";
  /** One sentence about the field. */
  readonly description: string;
  /** A row can leave out an optional field. */
  readonly optional?: boolean;
  /** The smallest value of a number. */
  readonly min?: number;
  /** The largest value of a number. Only `checkScene` reads it. */
  readonly max?: number;
  /** With `true`, the number is a whole number. Only `checkScene` reads it. */
  readonly whole?: boolean;
  /** The texts that the field can have. Only `checkScene` reads it. */
  readonly oneOf?: readonly string[];
  /** The part whose `id` field the value names. With `acyclic`, the chain of the values ends at a row with no value. */
  readonly refers?: { readonly part: string; readonly acyclic?: boolean };
}

/** A part of the data of a scene: one array of rows. */
export interface ScenePart {
  /** The key of the array in the data. */
  readonly name: string;
  readonly fields: readonly SceneField[];
  /** The data can leave out an optional part. */
  readonly optional?: boolean;
  /** One sentence about the part. */
  readonly description: string;
}

/** A shape of the data of a scene. */
export interface SceneShape {
  /** The id of the shape, for example `scene-globe`. */
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly parts: readonly ScenePart[];
}

type More = Omit<Partial<SceneField>, "name" | "kind" | "role" | "description">;

const field = (name: string, kind: SceneField["kind"], role: SceneField["role"], description: string, more: More = {}): SceneField => ({ name, kind, role, description, ...more });
const id = (what: string): SceneField => field("id", "key", "id", `The id of the ${what}. An event of the scene has it.`);
const label = (what: string): SceneField => field("label", "text", "label", `The name of the ${what} for a person.`);
const ref = (name: string, part: string, description: string, more: More = {}): SceneField => field(name, "key", "ref", description, { refers: { part }, ...more });
const number = (name: string, description: string, more: More = {}): SceneField => field(name, "number", "measure", description, more);
const level = field("level", "text", "dimension", "The level: unknown, ok, near or over. The default is unknown.", { optional: true, oneOf: LEVELS });
const place: readonly SceneField[] = [
  number("x", "The place on the axis x, to the right."),
  number("y", "The place on the axis y, up."),
  number("z", "The place on the axis z, to the front."),
];
const turn = number("turn", "The turn around the axis y, in degrees. The default is 0.", { optional: true });
const unit = field("unit", "text", "label", "The unit of the value.", { optional: true });

/** The largest count of cells on one axis of a field or of a grid. A larger count is a fault, so one bad row cannot fill the memory. */
export const MOST_CELLS = 512;

/** The largest count of the marks of one anchor of the orbits. */
export const MOST_ORBITS = 200;

/** The shape of the stage: marks in a space of three axes. */
export const MARKS_SHAPE: SceneShape = {
  id: "scene-marks",
  title: "Marks in space",
  description: "Points, runs, links and fields in one space with three axes.",
  parts: [
    {
      name: "points",
      description: "A sign at one place.",
      fields: [id("point"), label("point"), level, ...place, number("size", "The width of the sign, in the unit of the space. With no size, the sign has a constant size in the picture.", { optional: true, min: 0 })],
    },
    {
      name: "links",
      description: "A line of dashes between two points.",
      optional: true,
      fields: [id("link"), label("link"), level, ref("from", "points", "The id of the point at the start."), ref("to", "points", "The id of the point at the end.")],
    },
    {
      name: "runs",
      description: "A band along a path. The part steps has its path.",
      optional: true,
      fields: [id("run"), label("run"), level, number("width", "The width of the band, in the unit of the space.", { min: 0 })],
    },
    {
      name: "steps",
      description: "One corner of the path of a run. The sequence of the rows is the sequence of the path.",
      optional: true,
      fields: [ref("run", "runs", "The id of the run."), ...place],
    },
    {
      name: "fields",
      description: "A flat grid of values on a level floor. The part cells has its values.",
      optional: true,
      fields: [
        id("field"),
        label("field"),
        level,
        ...place,
        number("cell", "The side of a cell, in the unit of the space.", { min: 0 }),
        number("columns", "The count of the cells along the axis x.", { min: 1, max: MOST_CELLS, whole: true }),
        number("rows", "The count of the cells along the axis z.", { min: 1, max: MOST_CELLS, whole: true }),
        unit,
      ],
    },
    {
      name: "cells",
      description: "The value of one cell of a field. A cell with no row has no color.",
      optional: true,
      fields: [
        ref("field", "fields", "The id of the field."),
        number("column", "The column of the cell. The first column is 0.", { min: 0, max: MOST_CELLS - 1, whole: true }),
        number("row", "The row of the cell. The first row is 0.", { min: 0, max: MOST_CELLS - 1, whole: true }),
        number("value", "The value of the cell."),
      ],
    },
  ],
};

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

/** The shape of the slabs: nested boxes with a stack of items on a box. */
export const SLABS_SHAPE: SceneShape = {
  id: "scene-slabs",
  title: "Boxes with stacks",
  description: "Nested boxes on a board, with a stack of items on each box that has items.",
  parts: [
    {
      name: "boxes",
      description: "One box of the board. A box with a parent is one slab higher than its parent.",
      fields: [
        id("box"),
        label("box"),
        ref("parent", "boxes", "The id of the box around it.", { optional: true, refers: { part: "boxes", acyclic: true } }),
        number("x", "The left edge."),
        number("y", "The top edge, as seen from above."),
        number("w", "The width.", { min: 0 }),
        number("h", "The height, as seen from above.", { min: 0 }),
      ],
    },
    { name: "items", description: "One item of the stack of a box.", optional: true, fields: [ref("box", "boxes", "The id of the box."), label("item")] },
  ],
};

const across = number("width", "The width, in the unit of the space.", { min: 0 });

/** The shape of the capacity stage: how much of each thing is in use. */
export const CAPACITY_SHAPE: SceneShape = {
  id: "scene-capacity",
  title: "Capacity and its work",
  description: "Blocks, grids of places, dials, belts and beams that show how much of each thing is in use.",
  parts: [
    {
      name: "blocks",
      description: "A box with a fill, for example the memory of a computer. It stands on its place.",
      fields: [
        id("block"),
        label("block"),
        level,
        ...place,
        turn,
        across,
        number("depth", "The depth, in the unit of the space.", { min: 0 }),
        number("height", "The height, in the unit of the space.", { min: 0 }),
        number("capacity", "The amount of the full block.", { min: 0 }),
        number("used", "The amount in use.", { min: 0 }),
        number("held", "The amount that an owner holds and does not use. The default is 0.", { optional: true, min: 0 }),
        unit,
      ],
    },
    {
      name: "grids",
      description: "A grid of places for work. It stands up, and it looks to the front. Its first cell is at its place.",
      optional: true,
      fields: [
        id("grid"),
        label("grid"),
        level,
        ...place,
        turn,
        number("cell", "The side of a cell, in the unit of the space.", { min: 0 }),
        number("columns", "The count of the columns.", { min: 1, max: MOST_CELLS, whole: true }),
        number("total", "The count of the cells.", { min: 1, max: MOST_CELLS * 8, whole: true }),
        number("used", "The count of the cells in use.", { min: 0, max: MOST_CELLS * 8, whole: true }),
        number("held", "The count of the cells that an owner holds. The default is 0.", { optional: true, min: 0, max: MOST_CELLS * 8, whole: true }),
      ],
    },
    {
      name: "dials",
      description: "A gauge from 0 to 1. Its center is at its place, and it looks to the front.",
      optional: true,
      fields: [
        id("dial"),
        label("dial"),
        level,
        ...place,
        turn,
        number("radius", "The radius, in the unit of the space.", { min: 0 }),
        number("value", "The value, from 0 to 1.", { min: 0, max: 1 }),
        number("limit", "The limit, from 0 to 1.", { optional: true, min: 0, max: 1 }),
      ],
    },
    {
      name: "belts",
      description: "A queue: items that move along a path. The part steps has the path, and the part items has the items.",
      optional: true,
      fields: [id("belt"), label("belt"), level, across, number("speed", "The speed of each item, in units of the space for each second.", { min: 0.001 })],
    },
    {
      name: "steps",
      description: "One corner of the path of a belt. The sequence of the rows is the sequence of the path.",
      optional: true,
      fields: [ref("belt", "belts", "The id of the belt."), ...place],
    },
    {
      name: "items",
      description: "One item of a belt.",
      optional: true,
      fields: [ref("belt", "belts", "The id of the belt."), field("name", "key", "dimension", "The name of the item. Each item of one belt has its own name."), number("enter", "The time at which the item enters the belt, in seconds after the start. The belts start again after the last item leaves.", { min: 0, max: 3600 })],
    },
    {
      name: "beams",
      description: "A flow between two blocks. Pulses go from the first block to the second block.",
      optional: true,
      fields: [id("beam"), label("beam"), level, ref("from", "blocks", "The id of the block at the start."), ref("to", "blocks", "The id of the block at the end."), across, number("rate", "The count of the pulses that start in each second.", { min: 0, max: 100 })],
    },
  ],
};

/** The shape of a picture of a graph after its layout: boxes with places, and routes between them. */
export const PICTURE_SHAPE: SceneShape = {
  id: "scene-picture",
  title: "A graph with its layout",
  description: "Boxes with places and sizes, and routes between them.",
  parts: [
    {
      name: "boxes",
      description: "One node, as a box.",
      fields: [
        id("box"),
        label("box"),
        ref("parent", "boxes", "The id of the box around it.", { optional: true, refers: { part: "boxes", acyclic: true } }),
        number("x", "The left edge."),
        number("y", "The top edge."),
        number("w", "The width.", { min: 0 }),
        number("h", "The height.", { min: 0 }),
      ],
    },
    {
      name: "routes",
      description: "One edge. An edge with no corners is a straight line between the middles of its boxes.",
      optional: true,
      fields: [id("route"), field("label", "text", "label", "The text of the route.", { optional: true }), ref("source", "boxes", "The id of the box at the start."), ref("target", "boxes", "The id of the box at the end.")],
    },
    {
      name: "corners",
      description: "One corner of a route. The sequence of the rows is the sequence of the route, with its two ends.",
      optional: true,
      fields: [ref("route", "routes", "The id of the route."), number("x", "The place from the left."), number("y", "The place from the top.")],
    },
  ],
};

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

/** The shape `graph` of splay, as the picture of a graph reads it. A test compares it with the registry of splay. */
export const GRAPH_SHAPE: SceneShape = {
  id: "graph",
  title: "Graph",
  description: "Nodes and the edges between them.",
  parts: [
    { name: "nodes", description: "One node.", fields: [id("node"), field("label", "text", "label", "The name of the node.", { optional: true })] },
    {
      name: "edges",
      description: "One edge.",
      fields: [ref("source", "nodes", "The id of the node at the start."), ref("target", "nodes", "The id of the node at the end."), number("weight", "The weight of the edge.", { optional: true })],
    },
  ],
};

/**
 * The shapes of the scenes. A host adds them to the shapes of splay, for example `[...SHAPES, ...SCENE_SHAPES]`,
 * and gives the list to `validate`, `checkCatalog` and `rank` of `@mark1russell7/splay/catalog`.
 */
export const SCENE_SHAPES: readonly SceneShape[] = [MARKS_SHAPE, GLOBE_SHAPE, ORBITS_SHAPE, FLOOR_SHAPE, SLABS_SHAPE, CAPACITY_SHAPE, LENS_SHAPE, PICTURE_SHAPE, MOMENTS_SHAPE];

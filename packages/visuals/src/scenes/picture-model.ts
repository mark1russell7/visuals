/** The model of the picture of a graph: boxes with places, or the nodes and the edges of a graph that gets its layout here. */
import { pathOf, PICTURE_SCHEMA, type LayoutPicture, type Point, type PictureBox, type PictureLabel, type PictureRoute } from "@mark1russell7/layout-contract";
import { graphPicture, GRAPH_FONT_SIZE, GRAPH_NODE_LIMIT, type GraphKey } from "../charts/graph-model.ts";
import { itemOf, keyIn, numberIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneFault, SceneRead, SceneRow } from "./rows.ts";
import type { SceneShape } from "./shapes.ts";
import { recordName, type SceneItem, type SceneModel, type SceneProps } from "./shell.ts";

/** The props of the picture of a graph. */
export interface GraphSceneProps extends SceneProps {
  /** The direction of the edges of a graph with no layout. The default is `down`. */
  readonly direction?: "down" | "right" | undefined;
}

/** The model of the picture of a graph. */
export interface GraphModel {
  readonly picture: LayoutPicture;
}

const FONT = `${String(GRAPH_FONT_SIZE)}px system-ui, sans-serif`;
const LINE = GRAPH_FONT_SIZE * 1.3;
/** The width of a letter as a part of the size of the font, for the area of a text with no measure. */
const LETTER = 0.56;

/** This function makes the label of a box: in its middle, or at its top left corner for a box with children. */
function labelOf(id: string, text: string, box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, holds: boolean): PictureLabel {
  const w = Math.min(text.length * GRAPH_FONT_SIZE * LETTER, Math.max(box.w - 8, 4));
  const most = Math.max(1, Math.floor(w / (GRAPH_FONT_SIZE * LETTER)));
  const line = text.length > most ? `${text.slice(0, Math.max(1, most - 1))}…` : text;
  const at = holds ? { x: box.x + 6, y: box.y + 4 } : { x: box.x + (box.w - w) / 2, y: box.y + (box.h - LINE) / 2 };
  return { id: `label ${id}`, box: id, ...at, w, h: LINE, lines: [line], lineHeight: LINE, font: FONT, align: holds ? "left" : "center" };
}

const middleOf = (box: PictureBox): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

/** This function gives the point of the border of a box on the line from its middle to a different point. */
function borderOf(box: PictureBox, to: Point): Point {
  const from = middleOf(box);
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const part = Math.min(dx === 0 ? Infinity : box.w / 2 / Math.abs(dx), dy === 0 ? Infinity : box.h / 2 / Math.abs(dy), 1);
  return { x: from.x + dx * part, y: from.y + dy * part };
}

/** This function makes the picture of a graph that has its layout. */
function placed(parts: SceneRead["parts"]): SceneModel<GraphModel> {
  const { boxes: rows = [], routes = [], corners = [] } = parts;
  const name = (id: unknown): string => recordName("boxes", id);
  const holds = new Set(rows.flatMap((row) => (row.values["parent"] === undefined ? [] : [name(row.values["parent"])])));
  // A picture has each parent before its children.
  const depth = new Map<string, number>();
  const parentOf = new Map(rows.map((row) => [keyIn(row), row.values["parent"] as string | number | undefined]));
  for (const row of rows) {
    let count = 0;
    for (let at = parentOf.get(keyIn(row)); at !== undefined; at = parentOf.get(at)) count += 1;
    depth.set(name(keyIn(row)), count);
  }
  const boxes = rows
    .map((row): PictureBox => ({ id: name(keyIn(row)), ...(row.values["parent"] === undefined ? {} : { parent: name(row.values["parent"]) }), x: numberIn(row, "x"), y: numberIn(row, "y"), w: numberIn(row, "w"), h: numberIn(row, "h") }))
    .sort((a, b) => (depth.get(a.id) ?? 0) - (depth.get(b.id) ?? 0));
  const boxOf = new Map(boxes.map((box) => [box.id, box]));
  const cornersOf = rowsBy(corners, "route");
  const textOf = new Map(rows.map((row) => [name(keyIn(row)), textIn(row, "label")]));
  const faults: SceneFault[] = [];
  const items: SceneItem[] = rows.map((row) => itemOf("boxes", row));
  const lines = routes.flatMap((row): PictureRoute[] => {
    const [source, target] = [boxOf.get(name(row.values["source"])), boxOf.get(name(row.values["target"]))];
    if (source === undefined || target === undefined) return [];
    const own = (cornersOf.get(keyIn(row)) ?? []).map((corner): Point => ({ x: numberIn(corner, "x"), y: numberIn(corner, "y") }));
    if (own.length === 1) faults.push({ pointer: `/routes/${String(row.index)}`, part: `routes[${String(row.index)}]`, message: "the route has 1 corner, and it needs its two ends" });
    const points = own.length >= 2 ? own : [borderOf(source, middleOf(target)), borderOf(target, middleOf(source))];
    items.push(itemOf("routes", row, `from ${textOf.get(source.id) ?? ""} to ${textOf.get(target.id) ?? ""}`));
    return [{ id: recordName("routes", keyIn(row)), source: source.id, target: target.id, path: pathOf(points) }];
  });
  const labels = boxes.map((box) => labelOf(box.id, textOf.get(box.id) ?? "", box, holds.has(box.id)));
  return { model: { picture: { schema: PICTURE_SCHEMA, boxes, routes: lines, labels } }, items, marks: boxes.length + lines.length, faults };
}

/** This function makes the picture of a graph with no layout. The layout engine of the graph chart gives the places. */
function laidOut(parts: SceneRead["parts"], props: GraphSceneProps): SceneModel<GraphModel> {
  const { nodes = [], edges = [] } = parts;
  const nameOf = (row: SceneRow): string | undefined => (row.values["label"] === undefined ? undefined : textIn(row, "label"));
  const data = {
    nodes: nodes.map((row) => ({ id: keyIn(row), label: nameOf(row) })),
    edges: edges.map((row) => ({ source: keyIn(row, "source") as GraphKey, target: keyIn(row, "target") as GraphKey })),
  };
  const { picture: found, faults } = graphPicture({ shape: "graph", data }, { direction: props.direction === "right" ? "right" : "down" });
  if (found === undefined) {
    if (nodes.length === 0) return { model: { picture: { schema: PICTURE_SCHEMA, boxes: [], routes: [], labels: [] } }, items: [], marks: 0 };
    throw new RangeError(faults[0]?.message ?? `A picture has ${String(GRAPH_NODE_LIMIT)} nodes or fewer.`);
  }
  const name = (index: number): string => recordName("nodes", data.nodes[index]?.id);
  const boxes = found.nodes.map((node): PictureBox => ({ id: name(node.index), x: node.box.x, y: node.box.y, w: node.box.w, h: node.box.h }));
  return {
    model: {
      picture: {
        schema: PICTURE_SCHEMA,
        boxes,
        routes: found.edges.map((edge): PictureRoute => ({ id: `edges:${String(edge.index)}`, source: name(edge.source), target: name(edge.target), path: pathOf(edge.points) })),
        labels: found.nodes.map((node) => labelOf(name(node.index), node.text, node.box, false)),
      },
    },
    items: nodes.map((row) => itemOf("nodes", row)),
    marks: found.nodes.length + found.edges.length,
  };
}

/** This function makes the model of the picture of a graph from the shape `scene-picture` or from the shape `graph` of splay. */
export function pictureModel(parts: SceneRead["parts"], props: GraphSceneProps, shape: SceneShape): SceneModel<GraphModel> {
  return shape.id === "graph" ? laidOut(parts, props) : placed(parts);
}

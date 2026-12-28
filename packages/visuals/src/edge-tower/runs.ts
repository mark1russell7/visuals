/** The runs of a graph: the edges between the same two places are one run, and each run is one tower. This module has no layout engine and no three.js. */
import type { Point3 } from "@mark1russell7/layout-contract";
import type { GraphKey } from "../charts/graph-model.ts";
import { towerOf, type EdgeTower, type TowerWindow } from "./tower.ts";

/** A node of the graph: one end of an edge. */
export interface TowerNode {
  readonly id: GraphKey;
  /** The name of the node for a person. With no label, the name is the id. */
  readonly label?: string | null | undefined;
  /** The name of the place of the node. The nodes with one group are at one place. With no group, the node has a place of its own. */
  readonly group?: string | null | undefined;
}

/** An edge of the graph. */
export interface TowerEdge {
  readonly id: GraphKey;
  readonly source: GraphKey;
  readonly target: GraphKey;
  readonly label?: string | null | undefined;
  /** The color of the window as a hexadecimal color, for example `#1f5fa8`. With no color, the window has the color of the theme. */
  readonly color?: string | null | undefined;
}

/** The nodes and the edges of a graph. */
export interface TowerData {
  readonly nodes: readonly TowerNode[];
  readonly edges: readonly TowerEdge[];
}

/** The codes of the faults of the data. An edge with a fault is not in the picture. */
export const TOWER_FAULT_CODES = ["duplicate", "end", "color", "inside", "limit", "layout"] as const;

/** A fault of the data of the towers. */
export interface TowerFault {
  readonly code: (typeof TOWER_FAULT_CODES)[number];
  /** The part of the data with the fault, for example `edges[2].target`. */
  readonly part: string;
  /** The fault in plain words. */
  readonly message: string;
}

/** A place of the graph: a group of nodes, or one node with no group. */
export interface TowerPlace {
  /** The id of the place: the name of the group, or the id of the node. */
  readonly id: string;
  readonly label: string;
  /** The count of the nodes at the place. */
  readonly nodes: number;
}

/** An edge of a run, with the names of its two ends. */
export interface RunEdge {
  /** The index of the row of the edge in the data. */
  readonly index: number;
  readonly id: GraphKey;
  readonly label: string;
  /** The names of the two ends. */
  readonly source: string;
  readonly target: string;
  readonly color: string | undefined;
  readonly window: TowerWindow;
  /** This value is true for an edge that goes from the second place of the run to the first place. */
  readonly back: boolean;
}

/** A run: all the edges between two places. */
export interface EdgeRun {
  /** The id of the run: the ids of its two places with `~` between them. */
  readonly id: string;
  /** The indexes of the two places. */
  readonly from: number;
  readonly to: number;
  readonly tower: EdgeTower;
  /** The edges in the sequence of the windows. */
  readonly edges: readonly RunEdge[];
}

const keyOf = (id: GraphKey): string => `${typeof id}:${String(id)}`;
const named = (text: string | null | undefined, id: GraphKey): string => (text === undefined || text === null || text.trim() === "" ? String(id) : text);

/**
 * This function gives the places and the runs of a graph.
 *
 * - The direction of an edge does not change its run. The first place of a run is the place whose node is first in the data.
 * - An edge with a fault gives one fault, and it is not in a run. An edge between two nodes of one place has no run, and it also gives a fault.
 * - A run with more than `TOWER_LIMIT` edges has no tower. It gives one fault for the whole run.
 */
export function runsOf({ nodes, edges }: TowerData, limit: number): { readonly places: readonly TowerPlace[]; readonly runs: readonly EdgeRun[]; readonly faults: readonly TowerFault[] } {
  const faults: TowerFault[] = [];
  const names = new Map<string, { readonly name: string; readonly place: number }>();
  const placeAt = new Map<string, number>();
  const places: { id: string; label: string; nodes: number }[] = [];
  nodes.forEach(({ id, label, group }, index) => {
    if (names.has(keyOf(id))) {
      faults.push({ code: "duplicate", part: `nodes[${String(index)}].id`, message: `An earlier node has the id ${String(id)}.` });
      return;
    }
    const alone = group === undefined || group === null || group.trim() === "";
    const key = alone ? `node ${keyOf(id)}` : `group ${group}`;
    let place = placeAt.get(key);
    if (place === undefined) {
      place = places.length;
      placeAt.set(key, place);
      places.push({ id: alone ? String(id) : group, label: alone ? named(label, id) : group, nodes: 0 });
    }
    places[place]!.nodes += 1;
    names.set(keyOf(id), { name: named(label, id), place });
  });

  const seen = new Set<string>();
  const found = new Map<string, { readonly from: number; readonly to: number; readonly rows: number[] }>();
  edges.forEach(({ id, source, target, color }, index) => {
    const fault = (code: TowerFault["code"], field: string, message: string): void => void faults.push({ code, part: `edges[${String(index)}]${field}`, message });
    if (seen.has(keyOf(id))) return fault("duplicate", ".id", `An earlier edge has the id ${String(id)}.`);
    seen.add(keyOf(id));
    const [start, end] = [names.get(keyOf(source)), names.get(keyOf(target))];
    if (start === undefined) return fault("end", ".source", `No node has the id ${String(source)}.`);
    if (end === undefined) return fault("end", ".target", `No node has the id ${String(target)}.`);
    if (color !== undefined && color !== null && !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)) return fault("color", ".color", "The color has no hexadecimal form with 3 or 6 digits.");
    if (start.place === end.place) return fault("inside", "", `The two ends of the edge ${String(id)} are at one place, so no tower has it.`);
    const [from, to] = start.place < end.place ? [start.place, end.place] : [end.place, start.place];
    const key = `${String(from)} ${String(to)}`;
    const run = found.get(key);
    if (run === undefined) found.set(key, { from, to, rows: [index] });
    else run.rows.push(index);
  });

  const ids = new Set<string>();
  const runs: EdgeRun[] = [];
  // The sequence of the runs comes from the places, so the sequence of the edges does not change it.
  for (const { from, to, rows } of [...found.values()].sort((a, b) => a.from - b.from || a.to - b.to)) {
    const [first, last] = [places[from]!, places[to]!];
    if (rows.length > limit) {
      faults.push({ code: "limit", part: "edges", message: `The run between ${first.label} and ${last.label} has ${String(rows.length)} edges, and a tower has ${String(limit)} or fewer.` });
      continue;
    }
    let id = `${first.id}~${last.id}`;
    // A group and a node can have one name. The second run then gets the indexes of its places.
    if (ids.has(id)) id = `${id}~${String(from)}~${String(to)}`;
    ids.add(id);
    const byKey = new Map(rows.map((row) => [keyOf(edges[row]!.id), row]));
    const tower = towerOf(rows.map((row) => edges[row]!.id));
    runs.push({
      id,
      from,
      to,
      tower,
      edges: tower.windows.map((window): RunEdge => {
        const index = byKey.get(keyOf(window.id))!;
        const edge = edges[index]!;
        const [source, target] = [names.get(keyOf(edge.source))!, names.get(keyOf(edge.target))!];
        return { index, id: edge.id, label: named(edge.label, edge.id), source: source.name, target: target.name, color: edge.color ?? undefined, window, back: source.place !== from };
      }),
    });
  }
  return { places, runs, faults };
}

/** The place of a box on the floor: its middle, its width along x and its depth along z. */
export interface FloorBox {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

/** A place with its block on the floor. */
export interface PlacedPlace extends TowerPlace, FloorBox {
  readonly height: number;
}

/** A run with its tower on the floor. */
export interface PlacedRun extends EdgeRun, FloorBox {
  /** The path on the floor from the first place to the tower, and the path from the tower to the second place. */
  readonly before: readonly Point3[];
  readonly after: readonly Point3[];
}

/** The towers of a graph with their places. */
export interface TowerScene {
  readonly places: readonly PlacedPlace[];
  readonly runs: readonly PlacedRun[];
}

const counted = (count: number, one: string, many: string): string => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

/** This function gives an edge as text: its label and its two ends. A screen reader says it. */
export const edgeText = ({ label, source, target }: Pick<RunEdge, "label" | "source" | "target">): string => `${label}: from ${source} to ${target}`;

/** This function gives the text of the number of a run, for example `68 edges between Store and Server`. */
export const runText = (scene: { readonly places: readonly TowerPlace[] }, { edges, from, to }: Pick<EdgeRun, "edges" | "from" | "to">): string =>
  `${counted(edges.length, "edge", "edges")} between ${scene.places[from]!.label} and ${scene.places[to]!.label}`;

/** This function gives the towers as text: the counts, one line for each run, and one line for each edge. */
export function towerText(scene: { readonly places: readonly TowerPlace[]; readonly runs: readonly EdgeRun[] }): string {
  const edges = scene.runs.reduce((sum, run) => sum + run.edges.length, 0);
  return [
    `${counted(edges, "edge", "edges")} in ${counted(scene.runs.length, "run", "runs")} between ${counted(scene.places.length, "place", "places")}.`,
    ...scene.runs.flatMap((run) => [`${runText(scene, run)}.`, ...run.edges.map((edge) => `- ${edgeText(edge)}.`)]),
  ].join("\n");
}

/** The table of the towers: the names of its columns, and one row of texts for each edge. */
export interface TowerTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** This function gives the table of the towers: one row for each edge, in the sequence of the windows. The floor 1 is at the top. */
export const towerTable = (scene: { readonly places: readonly TowerPlace[]; readonly runs: readonly EdgeRun[] }): TowerTable => ({
  head: ["Edge", "From", "To", "Run", "Floor", "Window"],
  rows: scene.runs.flatMap((run) =>
    run.edges.map(({ label, source, target, window }) => [label, source, target, `${scene.places[run.from]!.label} - ${scene.places[run.to]!.label}`, String(window.floor + 1), String(window.column + 1)]),
  ),
});

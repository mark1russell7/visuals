/** The places of the towers on the floor. The layout and the routes come from `ireko`, and this module has no layout of its own. */
import type { Point3 } from "@mark1russell7/layout-contract";
import { layout } from "ireko";
import { runsOf, type FloorBox, type PlacedPlace, type TowerData, type TowerFault, type TowerScene } from "./runs.ts";
import { TOWER_LIMIT } from "./tower.ts";

/** The largest count of the places and the runs together. More of them give a fault, because the layout then takes too long for a page. */
export const TOWER_PLACE_LIMIT = 400;

/** The size of the block of a place, in the units of the scene. */
export const PLACE_SIZE: { readonly width: number; readonly depth: number; readonly height: number } = { width: 30, depth: 34, height: 20 };

/** The distance between two boxes of the layout. The single edges go from their block to their window in it. */
const SPACING = 20;

/**
 * This function gives the towers of a graph with their places on the floor.
 *
 * Each place is a block, and each run is a tower between its two blocks. The runs go to the right.
 * The layout keeps the space of the open tower free, so a tower that opens covers no block and no other tower.
 * A picture with no run has only its blocks. Data with too many places gives no picture and one fault.
 */
export function towerSceneOf(data: TowerData): { readonly scene: TowerScene | undefined; readonly faults: readonly TowerFault[] } {
  const { places, runs, faults } = runsOf(data, TOWER_LIMIT);
  if (places.length + runs.length > TOWER_PLACE_LIMIT) {
    return { scene: undefined, faults: [...faults, { code: "limit", part: "nodes", message: `The graph has ${String(places.length)} places and ${String(runs.length)} runs, and the picture has ${String(TOWER_PLACE_LIMIT)} or fewer together.` }] };
  }
  const sizeOf = (id: string): { readonly width: number; readonly height: number } | undefined => {
    if (id.startsWith("p")) return { width: PLACE_SIZE.width, height: PLACE_SIZE.depth };
    const run = id.startsWith("r") ? runs[Number(id.slice(1))] : undefined;
    return run && { width: Math.max(run.tower.width, 2 * run.tower.radius + 8), height: Math.max(run.tower.depth, 2 * run.tower.radius) + 8 };
  };
  const result = layout(
    {
      root: { id: "all", mode: "nested", layout: { type: "layers", side: "right" }, children: [...places.map((_, at) => ({ id: `p${String(at)}` })), ...runs.map((_, at) => ({ id: `r${String(at)}` }))] },
      edges: runs.flatMap(({ from, to }, at) => [
        { id: `b${String(at)}`, source: `p${String(from)}`, target: `r${String(at)}` },
        { id: `a${String(at)}`, source: `r${String(at)}`, target: `p${String(to)}` },
      ]),
    },
    { router: "avoid", spacing: SPACING, measure: (node) => sizeOf(node.id) },
  );
  // The layout has ids of its own, so each fault names the places of the data.
  const nameOf = (id: string | undefined): string => {
    const at = Number(id?.slice(1));
    const run = runs[at];
    if (id?.startsWith("p") === true) return `The place ${places[at]?.label ?? ""}: `;
    return id === undefined || run === undefined ? "" : `The run between ${places[run.from]!.label} and ${places[run.to]!.label}: `;
  };
  const issues = result.issues.map((issue): TowerFault => ({ code: "layout", part: issue.node?.startsWith("p") === true ? "nodes" : "edges", message: `${nameOf(issue.node ?? issue.edge)}${issue.message}` }));
  if (result.issues.some(({ severity }) => severity === "error")) return { scene: undefined, faults: [...faults, ...issues] };

  const boxes = new Map(result.nodes.map(({ id, x, y, width, height }): [string, FloorBox] => [id, { x: x + width / 2, z: y + height / 2, width, depth: height }]));
  const paths = new Map(result.edges.map(({ id, points }): [string, readonly Point3[]] => [id, points.map(({ x, y }) => ({ x, y: 0, z: y }))]));
  const lost = runs.flatMap((_, at): readonly TowerFault[] => (paths.has(`b${String(at)}`) && paths.has(`a${String(at)}`) ? [] : [{ code: "layout", part: "edges", message: `${nameOf(`r${String(at)}`)}The layout gives no route to a place, so the picture has no line there.` }]));
  return {
    scene: {
      places: places.map((place, at): PlacedPlace => ({ ...place, ...boxes.get(`p${String(at)}`)!, height: PLACE_SIZE.height })),
      runs: runs.map((run, at) => ({ ...run, ...boxes.get(`r${String(at)}`)!, before: paths.get(`b${String(at)}`) ?? [], after: paths.get(`a${String(at)}`) ?? [] })),
    },
    faults: [...faults, ...issues, ...lost],
  };
}

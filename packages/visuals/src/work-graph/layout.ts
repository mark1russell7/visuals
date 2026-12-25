import { postorder } from "@mark1russell7/collections/graph";
import { graphPicture, type GraphData, type GraphFault, type GraphLayoutOptions } from "../charts/graph-model.ts";
import { WORK_SIZE, type WorkGraph } from "./blocks.ts";

/**
 * This function gives a work graph from the data of the shape `graph`. Each node is a task, and the target of an edge waits for its source.
 *
 * - The places on the floor and the routes come from `graphPicture`, so the graph from above is the picture of the flat graph chart.
 * - The height of a block tells how many tasks wait for the task, directly or through a different task. So the highest block is the best task to end first.
 * - A cycle is not a fault. Each task of a cycle waits for each other one, and no task waits for itself.
 *
 * The default direction is `right`. Data with a fault has no graph.
 */
export function workGraphOf(data: GraphData, { direction = "right", router }: GraphLayoutOptions = {}): { readonly graph: WorkGraph | undefined; readonly faults: readonly GraphFault[] } {
  const { picture, faults } = graphPicture({ shape: "graph", data }, { direction, router });
  if (picture === undefined) return { graph: undefined, faults };
  const after = picture.nodes.map((): number[] => []);
  const needs = picture.nodes.map(() => new Set<number>());
  for (const { source, target } of picture.edges) {
    after[source]!.push(target);
    needs[target]!.add(source);
  }
  const waiting = picture.nodes.map(({ index }) => postorder(index, (from) => after[from]).filter((task) => task !== index).sort((a, b) => a - b));
  const most = Math.max(1, ...waiting.map(({ length }) => length));
  return {
    graph: {
      width: picture.width,
      depth: picture.height,
      blocks: picture.nodes.map(({ index, label, box, state }) => ({
        index,
        id: data.nodes[index]!.id,
        label,
        state: state?.word ?? "",
        x: box.x,
        z: box.y,
        w: box.w,
        d: box.h,
        h: WORK_SIZE.low + ((WORK_SIZE.high - WORK_SIZE.low) * waiting[index]!.length) / most,
        needs: needs[index]!.size,
        waiting: waiting[index]!,
      })),
      routes: picture.edges.map(({ index, source, target, points }) => ({ index, source, target, points: points.map(({ x, y }) => ({ x, z: y })) })),
    },
    faults,
  };
}

// The entry `./charts/graph-routes`: the router of the edges of the graph view, from `@mark1russell7/highways`.
// It is a separate entry because the router has approximately 1 MB of JavaScript. The entry `./charts/graph` has a budget, and it does not include the router.
// A page with a bundler imports this entry and gives the router to the graph view. The build does not copy the package into this entry.
import { cornersRouter } from "@mark1russell7/highways";
import type { GraphRouter } from "ireko";

/** The name of the router of the graph view. The findings of the layout engine show it. */
export const GRAPH_ROUTES_NAME = "visuals-graph-corners";

/**
 * This function gives the router of the edges of the graph view: the corner router of `@mark1russell7/highways`.
 * Each edge leaves the side of its source box and goes around the other boxes on a shortest way. It enters the side of its target box.
 * Give the router to `graphPicture`, `createGraph` or `mountGraph` with the option `router`.
 */
export function graphRoutes(): GraphRouter {
  return cornersRouter({ name: GRAPH_ROUTES_NAME });
}

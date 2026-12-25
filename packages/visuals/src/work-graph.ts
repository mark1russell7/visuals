// The entry `@mark1russell7/visuals/work-graph`: the tasks of a graph as blocks with their places, their texts and their still. It imports no three.js.
export { WORK_SIZE, blockText, routeShapes, workCorners, workTable, workText, type FloorPoint, type WorkBlock, type WorkGraph, type WorkRoute, type WorkTable } from "./work-graph/blocks.ts";
export { GRAPH_FAULT_CODES, GRAPH_NODE_LIMIT, type GraphData, type GraphDirection, type GraphFault, type GraphKey, type GraphLayoutOptions } from "./charts/graph-model.ts";
export { workGraphOf } from "./work-graph/layout.ts";
export { drawWorkGraph, type WorkGraphColors, type WorkGraphStill, type WorkGraphView } from "./work-graph/still.ts";

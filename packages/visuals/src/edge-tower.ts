// The entry `@mark1russell7/visuals/edge-tower`: the runs of a graph as towers of windows, with their places, their texts and their still. It imports no three.js.
export { compareKeys, TOWER_LIMIT, towerOf, type EdgeTower, type TowerPane, type TowerWindow } from "./edge-tower/tower.ts";
export {
  edgeText,
  runText,
  TOWER_FAULT_CODES,
  towerTable,
  towerText,
  type EdgeRun,
  type FloorBox,
  type PlacedPlace,
  type PlacedRun,
  type RunEdge,
  type TowerData,
  type TowerEdge,
  type TowerFault,
  type TowerNode,
  type TowerPlace,
  type TowerScene,
  type TowerTable,
} from "./edge-tower/runs.ts";
export { TOWER_PLACE_LIMIT, towerSceneOf } from "./edge-tower/layout.ts";
export { drawTowers, TOWER_ANGLES, type TowerColors, type TowerStill } from "./edge-tower/still.ts";
export type { GraphKey } from "./charts/graph-model.ts";

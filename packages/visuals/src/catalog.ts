// The entry `./catalog`: the component records of the scenes and of the charts, as data. It imports no three.js and no browser code.
// Each record names the module of its component, and only that module draws. A page loads the module of a component that it shows.
export * from "./charts/catalog.ts";
export { ENTRY_PARTS, ENTRY_SCENES } from "./entry-list.ts";
export { CAPACITY_SCENE_RECORD } from "./scenes/capacity-record.ts";
export { EDGE_TOWER_SCENE_RECORD } from "./scenes/edge-tower-record.ts";
export { FLOOR_SCENE_RECORD } from "./scenes/floor-record.ts";
export { GLOBE_SCENE_RECORD } from "./scenes/globe-record.ts";
export { GLOBE_STILL_SCENE_RECORD } from "./scenes/globe-still-record.ts";
export { GRAPH_SCENE_RECORD } from "./scenes/graph-record.ts";
export { LENS_LANES_RECORD, LENS_SCENE_RECORD } from "./scenes/lens-record.ts";
export { ORBITS_SCENE_RECORD } from "./scenes/orbits-record.ts";
export { SCRUBBER_SCENE_RECORD } from "./scenes/scrubber-record.ts";
export { SLABS_SCENE_RECORD } from "./scenes/slabs-record.ts";
export { STAGE_SCENE_RECORD } from "./scenes/stage-record.ts";
export { TERRAIN_SCENE_RECORD } from "./scenes/terrain-record.ts";
export { WORK_GRAPH_SCENE_RECORD } from "./scenes/work-graph-record.ts";
export { checkScene, SCENE_SHAPES } from "./scenes/shapes.ts";
export type { SceneField, ScenePart, SceneShape } from "./scenes/shapes/fields.ts";
export type { SceneFault } from "./scenes/rows.ts";

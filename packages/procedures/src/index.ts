/**
 * The data of the charts of `@mark1russell7/visuals` as procedures.
 * They are `charts.table`, `charts.line`, `charts.lanes`, `charts.workLanes`, `charts.fan`, `charts.queue`, `charts.rhythm`, `charts.heat`, `charts.rollout`, `charts.dag`, `charts.dagSpread`, `charts.dots`, `charts.edgeTower`, `charts.flow`, `charts.held`, `charts.fit`, `charts.terrain`, `charts.waves`, `charts.window` and `charts.workGraph`. Each call has a span, metrics and a log record.
 * The procedures `camera.fill` and `camera.move` do the same for the camera of a flat picture.
 * The procedures `capacity.check`, `capacity.partChip`, `capacity.picture` and `capacity.text` do the same for the capacity marks.
 * The procedures `colors.sheet` and `colors.mix` do the same for the colors of a page.
 * The procedure `graph.rhythm` does the same for the beats of a graph.
 * The procedures `tokens.check` and `tokens.place` do the same for the tokens that move along links.
 * The procedures `lens.coverage` and `lens.states` do the same for the lenses of a system.
 * The procedure `bubble.trail` does the same for the way into a bubble and back.
 * The procedure `marks.cubes` does the same for the cube form of nodes and edges.
 * The procedure `scene.compare` does the same for the differences between two scenes.
 * The procedure `zoom.boxes` does the same for boxes that open at a zoom.
 * The procedure `tour.check` does the same for the stops of a guided tour.
 * The import registers nothing: a host gives `chartsModule` to its registry.
 */
export { chartsModule, registerChartsProcedures } from "./module.ts";
export { bubbleProcedures, bubbleTrail } from "./bubble.ts";
export { BUBBLE_MAX, TRAIL_MAX, type BubbleEntry, type BubblePlace, type BubbleSceneEntry, type BubbleTrailInput, type BubbleTrailOutput } from "./bubble-schemas.ts";
export { cameraFill, cameraMove, cameraProcedures } from "./camera.ts";
export { CAMERA_MAX_CARDS, CAMERA_MAX_STEPS, type CameraFillInput, type CameraFillOutput, type CameraMoveInput, type CameraMoveOutput, type CameraPoint, type CameraRect, type CameraStep } from "./camera-schemas.ts";
export { capacityCheck, capacityPartChip, capacityPicture, capacityProcedures, capacityTexts } from "./capacity.ts";
export {
  CAPACITY_MAX_MARKS,
  CAPACITY_MAX_PICTURES,
  type CapacityCheckInput,
  type CapacityCheckOutput,
  type CapacityMarkPicture,
  type CapacityMarkText,
  type CapacityPartChipInput,
  type CapacityPartChipOutput,
  type CapacityPartChipPart,
  type CapacityPictureInput,
  type CapacityPictureOutput,
  type CapacityTextInput,
  type CapacityTextOutput,
} from "./capacity-schemas.ts";
export { chartsDag, chartsDagSpread, chartsDots, chartsEdgeTower, chartsFan, chartsFit, chartsFlow, chartsHeat, chartsHeld, chartsLanes, chartsLine, chartsProcedures, chartsQueue, chartsRhythm, chartsRollout, chartsTable, chartsTerrain, chartsWaves, chartsWindow, chartsWorkGraph, chartsWorkLanes } from "./procedures.ts";
export type { FitFault, FitInput, FitOutput, HeldInput, HeldOutput, DagInput, DagOutput, DagSpreadInput, DagSpreadOutput, DotsInput, DotsOutput, EdgeTowerEdge, EdgeTowerInput, EdgeTowerOutput, EdgeTowerRun, FanInput, FanOutput, FlowInput, FlowOutput, HeatInput, HeatOutput, HeatOutputCell, LanesInput, LanesOutput, LanesOutputBar, LineInput, LineOutput, PictureSize, QueueInput, QueueOutput, RhythmInput, RhythmOutput, RolloutInput, RolloutOutput, TableInput, TerrainInput, TerrainOutput, WavesInput, WavesOutput, WindowFault, WindowInput, WindowOutput, WorkGraphInput, WorkGraphOutput, WorkGraphTask, WorkLanesInput, WorkLanesOutput, WorkLanesOutputLane } from "./schemas.ts";
export { EDGE_TOWER_MAX_EDGES, FLOW_MAX_LINKS, TERRAIN_MAX_CELLS, WORK_GRAPH_MAX_EDGES } from "./schemas.ts";
export { colorsMix, colorsProcedures, colorsSheet } from "./colors.ts";
export { COLORS_MAX, COLORS_MAX_SHEET, type ColorsMixInput, type ColorsMixOutput, type ColorsSheetInput, type ColorsSheetOutput } from "./colors-schemas.ts";
export { graphProcedures, graphRhythm } from "./graph.ts";
export { GRAPH_MAX, type GraphRhythmInput, type GraphRhythmOutput } from "./graph-schemas.ts";
export { lensCoverageProcedure, lensProcedures, lensStates } from "./lens.ts";
export { LENS_MAX, type LensCoverageInput, type LensState, type LensStatesInput, type LensStatesOutput } from "./lens-schemas.ts";
export { marksCubes, marksProcedures } from "./marks.ts";
export { CUBES_MAX, MARKS_MAX, type CubeMark, type MarkCubes, type MarksCubesInput, type MarksCubesOutput } from "./marks-schemas.ts";
export { sceneCompare, sceneProcedures } from "./scene.ts";
export { SCENE_MAX_COORDINATE, SCENE_MAX_PARTS, SCENE_MAX_POINTS, type SceneCompareInput, type SceneCompareOutput, type ScenePart, type ScenePoint, type SceneRecordDifference } from "./scene-schemas.ts";
export { tokensCheck, tokensPlace, tokensProcedures } from "./tokens.ts";
export { TOKENS_MAX, type TokensCheckInput, type TokensCheckOutput, type TokensPlaceInput, type TokensPlaceOutput, type TokenState } from "./tokens-schemas.ts";
export { CHARTS_METRICS, CHARTS_SCOPE, PROCEDURE_ATTRIBUTE } from "./telemetry.ts";
export { tourCheck, tourProcedures } from "./tour.ts";
export { TOUR_MAX, type TourCheckInput, type TourCheckOutput } from "./tour-schemas.ts";
export { zoomBoxes, zoomProcedures } from "./zoom.ts";
export { ZOOM_MAX, type ZoomBox, type ZoomBoxesInput, type ZoomBoxesOutput } from "./zoom-schemas.ts";

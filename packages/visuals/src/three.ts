export {
  FIELD_OF_VIEW,
  STAGE_LIGHTS,
  createStage,
  type Stage,
  type StageCamera,
  type StageContent,
  type StageFrame,
  type StageLights,
  type StageOptions,
  type StagePick,
  type StagePolar,
} from "./stage/stage.ts";
export { STAGE_BUDGET, frameBudget, type BudgetChange, type FrameBudget, type StageBudget } from "./stage/frame-budget.ts";
export { LONG_FRAME, STAGE_ATTRIBUTES, STAGE_METRICS, STAGE_START_SPAN, type StageLogger, type StageTelemetry } from "./stage/telemetry.ts";
export { GHOST, compareContents, type ComparedContent, type ComparedSide } from "./stage/compare.ts";
export { stackContents } from "./stage/stack.ts";
export { terrainContent, type TerrainContentOptions, type TerrainPick, type TerrainTheme } from "./terrain/content.ts";
export { workGraphContent, type WorkGraphContentOptions, type WorkGraphTheme } from "./work-graph/content.ts";
export { STACK_PICK_RADIUS, slabContent, type SlabContentOptions, type SlabPick, type SlabTheme } from "./slabs/content.ts";

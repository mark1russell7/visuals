/**
 * The view of a conversation and its topics, for a page that has a document of boxes and edges.
 *
 * The file `vite.thread.config.ts` makes one module of this entry, with each engine in it.
 */
export { chooseTopic, type TopicChoiceEvent } from "./thread/card.ts";
export type { ThreadCovered } from "./thread/covered.ts";
export type { ThreadAction, ThreadBox, ThreadDocument, ThreadLegend } from "./thread/document.ts";
export { DARK_TUBE_COLORS, LIGHT_TUBE_COLORS, TUBE_STRENGTH, titleStrokes, tubeStrokes, type TubeColor, type TubeHue, type TubeStroke } from "@mark1russell7/visuals";
export { DARK_THREAD_THEME, LIGHT_THREAD_THEME, type ThreadTheme, type ThreadTube } from "./thread/looks.ts";
export { mountThreadView, type ThreadActionEvent, type ThreadView, type ThreadViewOptions } from "./thread/mount.ts";
export { DEFAULT_LINES, LINE_CURVES, LINE_ROUTERS, readLines, type LineChoice, type LineStrategy } from "./thread/lines.ts";
export type { LineMeasures, LineRead } from "./thread/race.ts";
export { shapeIn, type ShapeLimits } from "./thread/controls.ts";
export { THREAD_FEATURES } from "./thread/nest.ts";
export type { ThreadPhase, ThreadPhaseEvent } from "./thread/phases.ts";
export { SAMPLE_IMAGE, SAMPLE_LEGEND, sampleThread, withSampleImage } from "./thread/sample.ts";

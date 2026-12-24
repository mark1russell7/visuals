// The beats of a graph: a layer on a flat stage in which each box has its beats, and a route lights only at the beats that its two ends share.
// The entry has no three.js. `./graph` has the stage and the content of the picture below the layer.

export { RHYTHM_PLAY_TIME, RHYTHM_PULSE, type RhythmTime } from "../charts/rhythm-model.ts";
export {
  createRhythmLayer,
  RHYTHM_LANE,
  rhythmShapes,
  SHARED_BEAT_COLOR,
  type RhythmLayer,
  type RhythmLayerColors,
  type RhythmLayerOptions,
  type RhythmPaintState,
} from "./rhythm-layer.ts";
export {
  beatPulse,
  checkPictureRhythms,
  nextBeat,
  pictureRhythms,
  pictureRhythmText,
  type BoxRhythm,
  type PictureBeats,
  type PictureRhythms,
  type RhythmGraph,
  type RhythmRoute,
  type RouteRhythm,
} from "./rhythm-model.ts";

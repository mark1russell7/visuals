// The entry `@mark1russell7/visuals/bubble`: a clear ball that holds a scene of its own, as plain data. It imports no three.js.
export { BUBBLE_FILL, BUBBLE_FLOOR, FLIGHT_TIME, bubbleSpace, flightPlace, innerPlace, innerPoint, outerPlace, outerPoint, type BubbleSpace } from "./bubble/fit.ts";
export { BUBBLE_LEAST, BUBBLE_MOST, BUBBLE_THRESHOLDS, bubbleSize, liveBubbles, type LiveLimits } from "./bubble/level.ts";
export {
  BUBBLE_FAULT_CODES,
  bubbleAbove,
  bubbleAlong,
  findScene,
  type Bubble,
  type BubbleFault,
  type BubbleFaultCode,
  type BubbleFound,
  type BubbleRef,
  type BubbleSource,
  type BubbleSources,
} from "./bubble/model.ts";
export { NO_TRAIL, backBubble, openBubble, readTrail, resolveTrail, sameTrail, trailText, type BubbleTrail, type ResolvedTrail, type TrailStep } from "./bubble/trail.ts";

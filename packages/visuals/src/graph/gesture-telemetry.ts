/**
 * The telemetry of the gestures of a canvas: one count for each step of the camera, and one count for each drag of an element.
 *
 * A gesture has many steps in one second, so a step makes no span and no log record.
 * The page gives the meter, as for a chart. With no meter, a gesture records nothing.
 */
import { errorType, safe, type ChartAttributes, type ChartCounter, type ChartMeter } from "../charts/telemetry.ts";

/** The scope of the meter of the gestures. */
export const CAMERA_SCOPE = "@mark1russell7/visuals/graph";

/** The names of the metrics of the gestures. */
export const CAMERA_METRICS = {
  /** The count of the steps that changed the view, by gesture. */
  steps: "visuals.camera.steps",
  /** The count of the drags of an element, by end and type of error. */
  drags: "visuals.camera.drags",
} as const;

/** The names of the attributes of the metrics of the gestures. */
export const CAMERA_ATTRIBUTES = {
  /** The gesture of a step, refer to `CameraGesture`. */
  gesture: "visuals.camera.gesture",
  /** The end of a drag, refer to `DragEnd`. */
  end: "visuals.camera.drag.end",
  /** The type of the error of a drag whose start throws. */
  error: "error.type",
} as const;

/** The gesture of a step of the camera. `pan` and `zoom` are of the wheel, and `drag` is of the second button of the mouse. */
export type CameraGesture = "pan" | "zoom" | "pinch" | "drag" | "scroll" | "reset";

/** The end of a drag: the pointer went up, the browser stopped the pointer, the element went, or the start of the drag failed. */
export type DragEnd = "release" | "cancel" | "removed" | "fault";

/** The meter of the gestures. An OpenTelemetry meter with the scope `CAMERA_SCOPE` fits, and also the result of `chartTelemetry` of `./charts/otel`. */
export interface CameraTelemetry {
  /** Each count reads this property. Thus a getter can give the meter of a provider that starts after the gestures. */
  readonly meter?: ChartMeter | undefined;
}

/** This function gives a function that adds one to a counter. An error of the telemetry does not stop a gesture. */
function counterOf(telemetry: CameraTelemetry | undefined, name: string, unit: string, description: string): (attributes: ChartAttributes) => void {
  let meter: ChartMeter | undefined;
  let counter: ChartCounter | undefined;
  return (attributes) =>
    void safe(() => {
      const now = telemetry?.meter;
      if (now !== meter) {
        counter = now?.createCounter(name, { unit, description });
        meter = now;
      }
      counter?.add(1, attributes);
    });
}

/** This function gives the function that counts the steps of a camera. */
export function countSteps(telemetry: CameraTelemetry | undefined): (gesture: CameraGesture) => void {
  const add = counterOf(telemetry, CAMERA_METRICS.steps, "{step}", "The steps of the camera of a canvas that changed the view, by gesture");
  return (gesture) => add({ [CAMERA_ATTRIBUTES.gesture]: gesture });
}

/** This function gives the function that counts the drags of an element. */
export function countDrags(telemetry: CameraTelemetry | undefined): (end: DragEnd, error?: unknown) => void {
  const add = counterOf(telemetry, CAMERA_METRICS.drags, "{drag}", "The drags of an element on a canvas, by end and type of error");
  return (end, error) => add({ [CAMERA_ATTRIBUTES.end]: end, ...(end === "fault" ? { [CAMERA_ATTRIBUTES.error]: errorType(error) } : {}) });
}

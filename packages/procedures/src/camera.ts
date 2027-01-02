/**
 * The procedures of the camera of a flat picture: `camera.fill` and `camera.move`. They give the values of the plain functions of `@mark1russell7/visuals/graph`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { fillArea, filledPart, panView, pinchView, showsRect, UNIT_VIEW, viewTransform, ZOOM_LIMITS, zoomView, type PictureView } from "@mark1russell7/visuals/graph";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { cameraFillInputSchema, cameraFillOutputSchema, cameraMoveInputSchema, cameraMoveOutputSchema, type CameraFillInput, type CameraFillOutput, type CameraMoveInput, type CameraMoveOutput, type CameraStep } from "./camera-schemas.ts";
import { observed } from "./telemetry.ts";

/** This function gives the view after one step. */
function stepped(view: PictureView, step: CameraStep, { limits = ZOOM_LIMITS, most }: CameraMoveInput): PictureView {
  if (step.kind === "pan") return panView(view, step.dx, step.dy, most);
  if (step.kind === "zoom") return zoomView(view, step.at, step.factor, limits);
  return pinchView(view, step.before, step.after, limits, most);
}

/** The error of a sum of numbers. A card at an edge of the area is whole. */
const EDGE_ERROR = 1e-6;

/** The procedure `camera.fill`: the view of a first screen that keeps one rectangle whole and fills the area with cards, with `fillArea`. */
export const cameraFill: AnyProcedure = createProcedure()
  .path(["camera", "fill"])
  .input(cameraFillInputSchema)
  .output(cameraFillOutputSchema)
  .meta({ description: "Calculate the view of a flat picture that keeps one rectangle whole and fills an area of the screen with cards", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: CameraFillInput): Promise<CameraFillOutput> =>
      observed(
        {
          path: ["camera", "fill"],
          input: { "visuals.camera.cards": input.cards.length },
          output: (result: CameraFillOutput) => ({ "visuals.camera.filled_part": result.filled, "visuals.camera.whole_cards": result.whole }),
        },
        () => {
          const { keep, cards, area, ...options } = input;
          const view = fillArea(keep, cards, area, options);
          return { view, transform: viewTransform(view), filled: filledPart(view, cards, area), whole: cards.filter((card) => showsRect(view, card, area, -EDGE_ERROR)).length };
        },
      ),
  )
  .build();

/** The procedure `camera.move`: the view of a camera after a list of moves, zooms and pinches, with `panView`, `zoomView` and `pinchView`. */
export const cameraMove: AnyProcedure = createProcedure()
  .path(["camera", "move"])
  .input(cameraMoveInputSchema)
  .output(cameraMoveOutputSchema)
  .meta({ description: "Give the view of the camera of a flat picture after a list of moves, zooms and pinches", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: CameraMoveInput): Promise<CameraMoveOutput> =>
      observed(
        {
          path: ["camera", "move"],
          input: { "visuals.camera.input_steps": input.steps.length },
          output: (result: CameraMoveOutput) => ({ "visuals.camera.changed_steps": result.changed }),
        },
        () => {
          let view = input.view ?? UNIT_VIEW;
          let changed = 0;
          for (const step of input.steps) {
            const next = stepped(view, step, input);
            if (next.x !== view.x || next.y !== view.y || next.k !== view.k) changed++;
            view = next;
          }
          return { view, transform: viewTransform(view), changed };
        },
      ),
  )
  .build();

/** The procedures of the camera, in the order of their paths. */
export const cameraProcedures: readonly AnyProcedure[] = [cameraFill, cameraMove];

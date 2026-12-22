/**
 * The procedure of the zoom levels: `zoom.boxes`. It gives the values of the plain functions of `@mark1russell7/visuals/zoom`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { nestBox } from "@mark1russell7/visuals/capacity";
import { openBoxes, zoomParts, zoomSize } from "@mark1russell7/visuals/zoom";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { observed } from "./telemetry.ts";
import { zoomBoxesInputSchema, zoomBoxesOutputSchema, type ZoomBoxesInput, type ZoomBoxesOutput } from "./zoom-schemas.ts";

/** The procedure `zoom.boxes`: the boxes of a nest that a flat picture shows at a zoom, with `nestBox`, `openBoxes` and `zoomParts`. */
export const zoomBoxes: AnyProcedure = createProcedure()
  .path(["zoom", "boxes"])
  .input(zoomBoxesInputSchema)
  .output(zoomBoxesOutputSchema)
  .meta({ description: "Give the boxes that a picture of boxes in boxes shows at a zoom, and tell which of them are open", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: ZoomBoxesInput): Promise<ZoomBoxesOutput> =>
      observed(
        {
          path: ["zoom", "boxes"],
          input: { "visuals.zoom.was_open": input.open?.length ?? 0 },
          output: (result: ZoomBoxesOutput) => ({ "visuals.zoom.shown": result.boxes.length, "visuals.zoom.open": result.boxes.filter(({ open }) => open).length }),
        },
        () => {
          const roots = [nestBox(input.root, input.place)];
          const opened = openBoxes(roots, (box) => zoomSize(box, { k: input.zoom }), new Set(input.open), input.thresholds);
          const shown = zoomParts(roots, (record) => (opened.has(record) ? 1 : 0));
          return { boxes: shown.map(({ box: { record, parent, depth, x, z, w, d } }) => ({ record, parent: parent ?? null, depth, x, z, w, d, open: opened.has(record) })) };
        },
      ),
  )
  .build();

/** The procedures of the zoom levels, in the order of their paths. */
export const zoomProcedures: readonly AnyProcedure[] = [zoomBoxes];

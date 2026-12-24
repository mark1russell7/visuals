/**
 * The speed gate of the bar chart (refer to `bars-draw-gate.ts`). CI starts it in the job `bars-speed` of `ci.yml`, because a
 * timed run on a shared computer tells nothing.
 *
 * Usage: `node packages/visuals/bench/bars-draw.ts --base <commit> --dir <new folder> [--rounds 8]`
 */
import { runGate } from "./arms.ts";
import { DRAW_CASE, drawRead } from "./bars-draw-gate.ts";

await runGate({ gate: "bars-draw", script: "bars-draw.ts", child: "./bars-draw-child.ts", cases: [DRAW_CASE], title: "The speed gate of a draw of 1000 bars", read: drawRead });

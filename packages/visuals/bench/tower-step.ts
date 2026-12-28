/**
 * The speed gate of the towers of edges (refer to `tower-step-gate.ts`). A job of CI starts it,
 * because a timed run on a shared computer tells nothing.
 *
 * Usage: `node packages/visuals/bench/tower-step.ts --base <commit> --dir <new folder> [--rounds 8]`
 */
import { runGate } from "./arms.ts";
import { TOWER_CASE, towerRead } from "./tower-step-gate.ts";

await runGate({ gate: "tower-step", script: "tower-step.ts", child: "./tower-step-child.ts", cases: [TOWER_CASE], title: "The speed gate of a picture of 200 edges that open", read: towerRead });

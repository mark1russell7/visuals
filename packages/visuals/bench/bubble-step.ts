/**
 * The speed gate of the bubbles (refer to `bubble-step-gate.ts`). A timed run on a shared computer tells nothing, so it is for a job of CI.
 * The patch `notes/bubble-speed.patch` adds that job. Before the workflow has the patch, no job starts this gate.
 *
 * Usage: `node packages/visuals/bench/bubble-step.ts --base <commit> --dir <new folder> [--rounds 8]`
 */
import { runGate } from "./arms.ts";
import { BUBBLE_CASES, bubbleRead } from "./bubble-step-gate.ts";

await runGate({ gate: "bubble-step", script: "bubble-step.ts", child: "./bubble-step-child.ts", cases: BUBBLE_CASES, title: "The speed gate of a picture of 1, 10 and 100 bubbles", read: bubbleRead });

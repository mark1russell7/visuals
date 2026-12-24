/**
 * The speed gate of the marks of capacity (refer to `capacity-step-gate.ts`). CI starts it in the job `capacity-speed` of `ci.yml`,
 * because a timed run on a shared computer tells nothing.
 *
 * Usage: `node packages/visuals/bench/capacity-step.ts --base <commit> --dir <new folder> [--rounds 8]`
 */
import { runGate } from "./arms.ts";
import { STEP_CASES, stepRead } from "./capacity-step-gate.ts";

await runGate({ gate: "capacity-step", script: "capacity-step.ts", child: "./capacity-step-child.ts", cases: STEP_CASES, title: "The speed gate of a picture of the capacity marks", read: stepRead });

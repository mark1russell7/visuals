/**
 * One child of the speed gate of the towers (refer to `tower-step-gate.ts`). It times the step of one picture with `timeArm` of
 * rigor-bench, and prints one JSON line. The step needs no graphics card: it writes the places of the windows and of the lines.
 * `tower-step.ts` starts it through `freshRun` of rigor-bench. Node runs the source with its type strip, so no build is necessary.
 *
 * The child loads the content of the package in `--package`. Thus the base arm runs the code of the base commit.
 *
 * Usage: `node bench/tower-step-child.ts --case tower-200 [--package <folder>] [--slow <factor>]`
 */
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setFlagsFromString } from "node:v8";
import { timeArm } from "@mark1russell7/rigor-bench";
import { sha256Hex } from "@mark1russell7/rigor-generators";
import { createPrinter } from "@mark1russell7/text/print";
import { PerspectiveCamera, type Mesh } from "three";
import { TOWER_CASE, towerData } from "./tower-step-gate.ts";

type ContentModule = typeof import("../src/edge-tower/content.ts");
type LayoutModule = typeof import("../src/edge-tower/layout.ts");

// Each arm has this flag, for the reason that `capacity-step-child.ts` gives.
setFlagsFromString("--no-allocation-site-pretenuring");

/** The counted samples of each child. An odd count makes the median one of the samples. */
const SAMPLES = 9;
/** The time between two pictures, in seconds. */
const FRAME = 1 / 60;
/** The height of the picture, in CSS pixels, and its vertical angle, in degrees. */
const HEIGHT = 600;
const ANGLE = 32;

const { values } = parseArgs({ options: { case: { type: "string" }, package: { type: "string" }, slow: { type: "string" } }, strict: true });
if (values.case !== TOWER_CASE) throw new RangeError(`${String(values.case)} is not a case of the gate. The case is ${TOWER_CASE}.`);
const slow = values.slow === undefined ? 1 : Number(values.slow);
if (!Number.isFinite(slow) || slow < 1) throw new RangeError(`--slow is a number of 1 or more, not ${String(values.slow)}.`);

const root = values.package === undefined ? fileURLToPath(new URL("..", import.meta.url)) : resolve(values.package);
const { towerContent } = (await import(pathToFileURL(join(root, "src/edge-tower/content.ts")).href)) as ContentModule;
const { towerSceneOf } = (await import(pathToFileURL(join(root, "src/edge-tower/layout.ts")).href)) as LayoutModule;

const { scene } = towerSceneOf(towerData());
if (scene === undefined) throw new Error("The graph of the case has no layout.");
const content = towerContent(scene);
const run = scene.runs[0]!.id;
const camera = new PerspectiveCamera(ANGLE, 1, 0.1, 1000);
let open = false;
let moves = false;
const picture = (): boolean => {
  // A tower that stops goes back immediately, so each picture has a motion.
  if (!moves) {
    open = !open;
    content.setOpen(run, open);
  }
  moves = content.step?.({ camera, seconds: FRAME, settle: false, height: HEIGHT, fieldOfView: ANGLE }) === true;
  return moves;
};
picture();
// The base arm loads its own copy of three.js, so a class of this file does not know its meshes.
const [glass] = content.objects as readonly Mesh[];
const answer = sha256Hex(Array.from(glass!.geometry.getAttribute("position").array).join(" "));
const time = timeArm(picture, { samples: SAMPLES, slow });
createPrinter({ out: process.stdout, err: process.stderr }).line(
  JSON.stringify({ ms: time.ms, calls: time.calls, ...(time.warm === undefined ? {} : { warm: time.warm }), hash: answer }),
);

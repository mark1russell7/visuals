/**
 * One child of the speed gate of the marks of capacity (refer to `capacity-step-gate.ts`). It times the step of one picture with
 * `timeArm` of rigor-bench, and prints one JSON line. The step needs no graphics card: it writes the places of the solids.
 * `capacity-step.ts` starts it through `freshRun` of rigor-bench. Node runs the source with its type strip, so no build is necessary.
 *
 * The child loads the content of the package in `--package`. Thus the base arm runs the code of the base commit.
 *
 * Usage: `node bench/capacity-step-child.ts --case belt-1000 [--package <folder>] [--slow <factor>]`
 */
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setFlagsFromString } from "node:v8";
import { timeArm } from "@mark1russell7/rigor-bench";
import { sha256Hex } from "@mark1russell7/rigor-generators";
import { createPrinter } from "@mark1russell7/text/print";
import { PerspectiveCamera, type InstancedMesh, type Object3D } from "three";
import { BELT_CASE, stepMarks } from "./capacity-step-gate.ts";

type ContentModule = typeof import("../src/capacity/content.ts");

// The blocks keep the solids of a picture until the next picture. V8 then puts some of these objects into the old space from their
// start, and it makes that choice in a part of the processes only. Such a process has 2 times the time of the others, for the same
// code. With this flag, no process makes the choice. Each arm has the flag, and the code of the arm loads after it.
setFlagsFromString("--no-allocation-site-pretenuring");

/** The counted samples of each child. An odd count makes the median one of the samples. */
const SAMPLES = 9;
/** The time between two pictures, in seconds. */
const FRAME = 1 / 60;
/** The height of the picture, in CSS pixels, and its vertical angle, in degrees. */
const HEIGHT = 600;
const ANGLE = 32;

const { values } = parseArgs({ options: { case: { type: "string" }, package: { type: "string" }, slow: { type: "string" } }, strict: true });
const id = values.case ?? "";
const marks = stepMarks(id);
const slow = values.slow === undefined ? 1 : Number(values.slow);
if (!Number.isFinite(slow) || slow < 1) throw new RangeError(`--slow is a number of 1 or more, not ${String(values.slow)}.`);

const root = values.package === undefined ? fileURLToPath(new URL("..", import.meta.url)) : resolve(values.package);
const { createCapacity } = (await import(pathToFileURL(join(root, "src/capacity/content.ts")).href)) as ContentModule;

// The belt moves with the clock, and the camera stays. The blocks have no clock, and the camera moves.
const belt = id === BELT_CASE;
let turn = 0;
const content = createCapacity(marks, belt ? { clock: () => (turn % 6000) * FRAME } : {});
content.paint({ sky: "#ffffff", ground: "#808080", levels: { unknown: "#111111", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, held: "#7a5aa8", free: "#6b7280", track: "#c3c7cd", accent: "#f2b705" }, () => 0);
const camera = new PerspectiveCamera(ANGLE, 1, 0.1, 1000);
const picture = (): number => {
  turn += 1;
  camera.position.set(belt ? 20 : 20 + (turn % 100) / 100, 30, 60);
  content.step?.({ camera, seconds: FRAME, settle: false, height: HEIGHT, fieldOfView: ANGLE });
  return turn;
};
picture();
const places: number[] = [];
// The base arm loads its own copy of three.js, so a class of this file does not know its meshes.
const isInstanced = (each: Object3D): each is InstancedMesh => "instanceMatrix" in each;
for (const object of content.objects) {
  object.traverse((each) => {
    if (isInstanced(each)) places.push(each.count, ...Array.from(each.instanceMatrix.array.slice(0, each.count * 16)));
  });
}
const answer = sha256Hex(places.join(" "));
const time = timeArm(picture, { samples: SAMPLES, slow });
createPrinter({ out: process.stdout, err: process.stderr }).line(
  JSON.stringify({ ms: time.ms, calls: time.calls, ...(time.warm === undefined ? {} : { warm: time.warm }), hash: answer }),
);

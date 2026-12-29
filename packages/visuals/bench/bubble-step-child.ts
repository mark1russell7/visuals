/**
 * One child of the speed gate of the bubbles (refer to `bubble-step-gate.ts`). It times one picture of a stage with `timeArm` of
 * rigor-bench, and prints one JSON line. `bubble-step.ts` starts it through `freshRun` of rigor-bench. Node runs the source with
 * its type strip, so no build is necessary.
 *
 * The stage is on the fake page of the tests. Its WebGL context makes no picture, so the time has no graphics card in it.
 * The child loads the stage of the package in `--package`. Thus the base arm runs the code of the base commit.
 * A base commit from before the bubbles has no such stage. Its arm then runs the stage of this commit, and the child says so.
 *
 * Usage: `node bench/bubble-step-child.ts --case bubbles-1|bubbles-10|bubbles-100|marks-1000 [--package <folder>] [--slow <factor>]`
 */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setFlagsFromString } from "node:v8";
import { timeArm } from "@mark1russell7/rigor-bench";
import { sha256Hex } from "@mark1russell7/rigor-generators";
import { createPrinter } from "@mark1russell7/text/print";
import type { BubbleScene, BubbleTheme } from "../src/bubble/content.ts";
import type { CubesTheme } from "../src/markers/cubes.ts";
import type { Mark } from "../src/marks/mark.ts";
import { ScenePage } from "../test/scene-page.ts";
import { bubbleCase } from "./bubble-step-gate.ts";

type StageModule = typeof import("../src/bubble/stage.ts");
type CubesModule = typeof import("../src/markers/cubes.ts");
type Theme = CubesTheme & BubbleTheme;
type Scene = BubbleScene<Mark, Theme>;
type ExtentModule = typeof import("../src/extent.ts");

// Each arm has this flag, for the reason that `capacity-step-child.ts` gives.
setFlagsFromString("--no-allocation-site-pretenuring");

/** The counted samples of each child. An odd count makes the median one of the samples. */
const SAMPLES = 9;
/** The turn of the camera between two pictures, in radians. A drag of a person turns it by about this angle. */
const TURN = 0.02;
/** The pictures before the time starts, so each bubble in the view has its scene. */
const FIRST_PICTURES = 120;

const out = createPrinter({ out: process.stdout, err: process.stderr });
const { values } = parseArgs({ options: { case: { type: "string" }, package: { type: "string" }, slow: { type: "string" } }, strict: true });
const { bubbles, marks } = bubbleCase(String(values.case));
const slow = values.slow === undefined ? 1 : Number(values.slow);
if (!Number.isFinite(slow) || slow < 1) throw new RangeError(`--slow is a number of 1 or more, not ${String(values.slow)}.`);

const own = fileURLToPath(new URL("..", import.meta.url));
const asked = values.package === undefined ? own : resolve(values.package);
const known = existsSync(join(asked, "src/bubble/stage.ts"));
if (!known) out.warn(`${asked} has no bubbles, so this arm runs the stage of this commit.`);
const root = known ? asked : own;
const load = async (file: string): Promise<unknown> => import(pathToFileURL(join(root, file)).href);

const page = new ScenePage({ width: 1280 });
Object.assign(globalThis, page.globals);
const { createBubbleStage } = (await load("src/bubble/stage.ts")) as StageModule;
const { createCubes } = (await load("src/markers/cubes.ts")) as CubesModule;
const { fitView } = (await load("src/extent.ts")) as ExtentModule;

const theme: Theme = {
  sky: "#ffffff",
  ground: "#808080",
  levels: { unknown: "#808080", ok: "#336699", near: "#cc9900", over: "#cc3300" },
  halo: "#ffffff",
  accent: "#cc3300",
  bubble: { glass: "#336699", floor: "#dddddd", accent: "#cc3300" },
};
/** The count of the scenes in a bubble that the stage drew. */
let drawn = 0;
const scenes = new Map<string, Scene>();
const sceneOf = (id: string): Scene => {
  let scene = scenes.get(id);
  if (scene === undefined) {
    const content = createCubes(marks);
    content.objects[0]!.onBeforeRender = (): void => void (drawn += 1);
    scene = { content };
    scenes.set(id, scene);
  }
  return scene;
};
const first: Scene = { content: createCubes([]), bubbles };
const stage = createBubbleStage<Mark, Theme>(page.host as unknown as HTMLElement, {
  theme,
  sources: { first: { scene: () => first }, graph: { scene: sceneOf } },
  root: { kind: "first", id: "first" },
  rootLabel: "Bubbles",
  label: "A picture with bubbles",
});
if (stage === undefined) throw new Error("The fake page has no WebGL 2 context.");

let azimuth = 0;
const picture = (): number => {
  azimuth += TURN;
  stage.stage.setView(fitView({ polar: 1.05, azimuth }), false);
  page.frame();
  return drawn;
};
page.screen(true);
for (let at = 0; at < FIRST_PICTURES; at += 1) picture();
if (scenes.size === 0 || drawn === 0) throw new Error("The stage drew no scene in a bubble, so the time tells nothing.");
const { target, distance } = stage.stage.place();
const answer = sha256Hex(`${String(bubbles.length)} ${String(marks.length)} ${[target.x, target.y, target.z, distance].map((part) => part.toFixed(6)).join(" ")}`);
const time = timeArm(picture, { samples: SAMPLES, slow });
out.line(JSON.stringify({ ms: time.ms, calls: time.calls, ...(time.warm === undefined ? {} : { warm: time.warm }), hash: answer }));

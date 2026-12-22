/**
 * One child of the speed gate of the thread picture (refer to `thread-picture-gate.ts`). It makes the document of the case,
 * times `threadPicture` with `timeArm` of rigor-bench, and prints one JSON line. `thread-picture.ts` starts it through
 * `freshRun` of rigor-bench. Node runs the source with its type strip, so no build is necessary.
 *
 * The child loads the picture code of the package in `--package`. Thus the base arm uses the code of the base commit. The
 * document and the new grouping come from the checkout of the child, so each arm gets the same input.
 *
 * Usage: `node bench/thread-picture-child.ts --case nested-200 [--package <folder>] [--slow <factor>]`
 */
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { timeArm } from "@mark1russell7/rigor-bench";
import { canonicalHash } from "@mark1russell7/rigor-generators";
import { createPrinter } from "@mark1russell7/text/print";
import { fakeAdvance } from "../src/thread/advance.test-util.ts";
import { denseSample } from "../src/thread/dense.test-util.ts";
import { withPanels } from "../src/thread/panel.test-util.ts";
import { demoValue, regroup } from "../src/thread/regroup.ts";
import { caseOf, PUSH_OF, TOPICS, type Work } from "./thread-picture-gate.ts";

type PictureModule = typeof import("../src/thread/picture.ts");

/**
 * The counted samples of each child, by the work. An odd count makes the median one of the samples.
 * A short stop of the runner makes one or two samples slow. The median of three samples then has that time, and the median of nine has not.
 * A flat picture and a new grouping take a longer time, so they have three samples.
 */
const SAMPLES: Readonly<Record<Work, number>> = { nested: 9, push: 9, flat: 3, regroup: 3 };

const { values } = parseArgs({ options: { case: { type: "string" }, package: { type: "string" }, slow: { type: "string" } }, strict: true });
const { work, groups } = caseOf(values.case);
const slow = values.slow === undefined ? 1 : Number(values.slow);
if (!Number.isFinite(slow) || slow < 1) throw new RangeError(`--slow is a number of 1 or more, not ${String(values.slow)}.`);

const root = values.package === undefined ? fileURLToPath(new URL("..", import.meta.url)) : resolve(values.package);
const { threadPicture } = (await import(pathToFileURL(join(root, "src/thread/picture.ts")).href)) as PictureModule;

const document = denseSample(groups, TOPICS);
const flat = work === "flat";
// A new grouping and a panel start from the picture on the screen, as the view does after a choice of a field and after a tap.
const next = work === "regroup" ? regroup(document, "day", (box) => demoValue(box, "day")) : work === "push" ? withPanels(document, PUSH_OF) : undefined;
const shown = next === undefined ? undefined : threadPicture(document, fakeAdvance);
const draw = (): ReturnType<typeof threadPicture> => threadPicture(next ?? document, fakeAdvance, shown === undefined ? { flat } : { keep: shown });

const { picture } = draw();
const answer = canonicalHash([picture.boxes.length, picture.routes.length]);
const time = timeArm(() => draw().picture.boxes.length, { samples: SAMPLES[work], slow });
createPrinter({ out: process.stdout, err: process.stderr }).line(
  JSON.stringify({ ms: time.ms, calls: time.calls, ...(time.warm === undefined ? {} : { warm: time.warm }), hash: answer }),
);

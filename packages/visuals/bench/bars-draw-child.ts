/**
 * One child of the speed gate of the bar chart (refer to `bars-draw-gate.ts`). It draws a bar chart of 1000 bars on the
 * fake page of the tests, times one new draw with `timeArm` of rigor-bench, and prints one JSON line.
 * `bars-draw.ts` starts it through `freshRun` of rigor-bench. Node runs the source with its type strip, so no build is necessary.
 *
 * The child loads the chart and the fake page of the package in `--package`. Thus the base arm draws with the code of
 * the base commit, and the head arm with the code of the pull request.
 *
 * Usage: `node bench/bars-draw-child.ts --case bars-1000 [--package <folder>] [--slow <factor>]`
 */
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { timeArm } from "@mark1russell7/rigor-bench";
import { sha256Hex } from "@mark1russell7/rigor-generators";
import { createPrinter } from "@mark1russell7/text/print";
import { DRAW_BARS, DRAW_CASE, drawData } from "./bars-draw-gate.ts";

type BarsModule = typeof import("../src/charts/bars.ts");
type PageModule = typeof import("../test/fake-page.ts");

/** The counted samples of each child. An odd count makes the median one of the samples. */
const SAMPLES = 9;

/** The width of the page of the draw, in pixels. */
const WIDTH = 960;

const { values } = parseArgs({ options: { case: { type: "string" }, package: { type: "string" }, slow: { type: "string" } }, strict: true });
if (values.case !== DRAW_CASE) throw new RangeError(`Usage: node bench/bars-draw-child.ts --case ${DRAW_CASE} [--package <folder>] [--slow <factor>]`);
const slow = values.slow === undefined ? 1 : Number(values.slow);
if (!Number.isFinite(slow) || slow < 1) throw new RangeError(`--slow is a number of 1 or more, not ${String(values.slow)}.`);

const root = values.package === undefined ? fileURLToPath(new URL("..", import.meta.url)) : resolve(values.package);
const load = async <T>(file: string): Promise<T> => (await import(pathToFileURL(join(root, file)).href)) as T;
const { createBars } = await load<BarsModule>("src/charts/bars.ts");
const { fakeHost } = await load<PageModule>("test/fake-page.ts");

// Two data sets in turn, so that each call draws new bars.
const data = [drawData("bars draw one"), drawData("bars draw two")] as const;
const host = fakeHost(WIDTH);
const chart = createBars(host as unknown as HTMLElement, { label: "The speed gate of the bar chart", data: data[0], limit: DRAW_BARS });
const answer = sha256Hex(host.textContent);
let turn = 0;
const time = timeArm(
  () => {
    turn = 1 - turn;
    chart.setData(data[turn] ?? data[0]);
    return host.children.length;
  },
  { samples: SAMPLES, slow },
);
createPrinter({ out: process.stdout, err: process.stderr }).line(
  JSON.stringify({ ms: time.ms, calls: time.calls, ...(time.warm === undefined ? {} : { warm: time.warm }), hash: answer }),
);

/**
 * The measure of the focus ring of the flat charts in Chrome, Edge and Firefox (refer to `focus-ring-record.ts`).
 * The workflow `focus-ring.yml` starts it, and `docs/focus-ring.md` has the values. The home page is the Vite build in `packages/site/dist`, with `SITE_BASE=/visuals`.
 *
 * Usage: `node packages/site/bench/focus-ring.ts --playwright <folder> --out <folder> [--browsers chrome,msedge,firefox]`
 * - `--playwright` is a folder whose `node_modules` has `playwright-core`. The lockfile of the repository does not have it.
 * - Each press and each key is an input of the browser, thus the browser does its own defaults.
 * - It writes `reads.json`, and a screenshot of each chart after a press and after the key Tab, for each browser and width.
 * - It prints the table of the reads and one JSON line for each read. It exits with 1 when a read breaks the rule.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createPrinter } from "@mark1russell7/text/print";
import { preview } from "vite";
import { type Browser, BROWSERS, type Chart, CHARTS, type RingRead, ringFaults, ringTable, type Shown, WIDTHS } from "./focus-ring-record.ts";

/** The part of a Playwright page that the measure uses. */
interface Page {
  goto(url: string, options: { waitUntil: "load" }): Promise<unknown>;
  evaluate<T, A>(run: (input: A) => T | Promise<T>, input: A): Promise<T>;
  waitForSelector(selector: string, options: { state: "attached"; timeout: number }): Promise<unknown>;
  screenshot(options: { path: string }): Promise<unknown>;
  readonly mouse: { move(x: number, y: number): Promise<void>; click(x: number, y: number): Promise<void> };
  readonly touchscreen: { tap(x: number, y: number): Promise<void> };
  readonly keyboard: { press(key: string): Promise<void> };
}
interface Context {
  newPage(): Promise<Page>;
  close(): Promise<void>;
}
interface Running {
  version(): string;
  newContext(options: { viewport: { width: number; height: number }; hasTouch: boolean; reducedMotion: "reduce" }): Promise<Context>;
  close(): Promise<void>;
}
interface Playwright {
  readonly chromium: { launch(options: { channel: string }): Promise<Running> };
  readonly firefox: { launch(): Promise<Running> };
}

const HEIGHT = 900;
const READY_MS = 30_000;
/** The points of a plot that the measure tries, as parts of its width and height. A press on an empty place gives no focus. */
const PARTS = [0.5, 0.3, 0.7, 0.15, 0.85, 0.05, 0.95];

const out = createPrinter({ out: process.stdout, err: process.stderr });
const { values } = parseArgs({ options: { playwright: { type: "string" }, out: { type: "string" }, browsers: { type: "string", default: BROWSERS.join(",") } }, strict: true });
const browsers = values.browsers.split(",").map((name) => BROWSERS.find((one) => one === name));
if (values.playwright === undefined || values.out === undefined || browsers.includes(undefined)) {
  throw new RangeError("Usage: node packages/site/bench/focus-ring.ts --playwright <folder> --out <folder> [--browsers chrome,msedge,firefox]");
}
const wanted = browsers as Browser[];
const folder = resolve(values.out);
const playwright = createRequire(join(resolve(values.playwright), "package.json"))("playwright-core") as Playwright;

/** This function waits for two frames of the page, so that the page has the styles of the last input. */
const settle = (page: Page): Promise<void> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))), undefined);

/** This function reads the focus, the pseudo-class and the drawn outline of a chart. The outline of the hidden slider does not count. */
const shownIn = async (page: Page, chart: Chart): Promise<Shown> => {
  await settle(page);
  return page.evaluate(({ box, slider }) => {
    const root = document.querySelector(box);
    const active = document.activeElement;
    const focus = root !== null && active !== null && root.contains(active) && active.matches(slider);
    const drawn = [...(root?.querySelectorAll("*") ?? [])].some((element) => {
      if (element === active || element.getClientRects().length === 0) return false;
      const style = getComputedStyle(element);
      return style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
    });
    return { focus, visible: focus && active.matches(":focus-visible"), ring: drawn };
  }, chart);
};

/** This function presses the plot of a chart until its slider has the focus, and gives false when no point gives the focus. */
const pressChart = async (page: Page, chart: Chart, pointer: RingRead["pointer"]): Promise<boolean> => {
  for (const y of PARTS) {
    for (const x of PARTS) {
      const at = await page.evaluate(
        ({ box, slider, x, y }) => {
          const root = document.querySelector(box);
          // The slider and the plot have the same parent.
          const plot = root?.querySelector(slider)?.parentElement;
          if (plot === null || plot === undefined) return null;
          plot.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
          const { left, top, width, height } = plot.getBoundingClientRect();
          const point = { x: left + width * x, y: top + height * y };
          return plot.contains(document.elementFromPoint(point.x, point.y)) ? point : null;
        },
        { ...chart, x, y },
      );
      if (at === null) continue;
      if (pointer === "touch") await page.touchscreen.tap(at.x, at.y);
      else await page.mouse.click(at.x, at.y);
      if ((await shownIn(page, chart)).focus) return true;
    }
  }
  return false;
};

/** This function measures one chart: a press, the first key, and the key Tab after the focus left the slider. */
const readChart = async (page: Page, chart: Chart, pointer: RingRead["pointer"], shot: (step: string) => Promise<void>): Promise<Pick<RingRead, "press" | "key" | "tab">> => {
  await pressChart(page, chart, pointer);
  const press = await shownIn(page, chart);
  await shot("press");
  // The key Shift changes no item.
  await page.keyboard.press("Shift");
  const key = await shownIn(page, chart);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const tab = await shownIn(page, chart);
  await shot("tab");
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, undefined);
  return { press, key, tab };
};

const site = await preview({ root: fileURLToPath(new URL("..", import.meta.url)), base: "/visuals/", logLevel: "error", preview: { host: "127.0.0.1", port: 0, open: false } });
const reads: RingRead[] = [];
try {
  const url = site.resolvedUrls?.local[0];
  if (url === undefined) throw new Error("The preview of the site gives no address.");
  mkdirSync(folder, { recursive: true });
  for (const browser of wanted) {
    const running = browser === "firefox" ? await playwright.firefox.launch() : await playwright.chromium.launch({ channel: browser });
    try {
      for (const width of WIDTHS) {
        for (const pointer of ["mouse", "touch"] as const) {
          const context = await running.newContext({ viewport: { width, height: HEIGHT }, hasTouch: pointer === "touch", reducedMotion: "reduce" });
          const page = await context.newPage();
          await page.goto(url, { waitUntil: "load" });
          for (const chart of CHARTS) {
            await page.waitForSelector(`${chart.box} :is(${chart.slider})`, { state: "attached", timeout: READY_MS });
            const shot = async (step: string): Promise<void> => {
              await page.screenshot({ path: join(folder, `${browser}-${String(width)}-${pointer}-${chart.id}-${step}.png`) });
            };
            const read: RingRead = { browser, version: running.version(), width, pointer, chart: chart.id, ...(await readChart(page, chart, pointer, shot)) };
            reads.push(read);
            out.line(JSON.stringify({ record: "focus-ring", ...read }));
          }
          await context.close();
        }
      }
    } finally {
      await running.close();
    }
  }
} finally {
  await site.close();
  if (reads.length > 0) writeFileSync(join(folder, "reads.json"), `${JSON.stringify(reads, undefined, 2)}\n`);
}
for (const line of ringTable(reads)) out.line(line);
const faults = ringFaults(reads, wanted);
for (const fault of faults) out.line(`fault: ${fault}`);
out.line(faults.length === 0 ? `pass: ${String(reads.length)} reads` : `block: ${String(faults.length)} faults`);
if (faults.length > 0) process.exitCode = 1;

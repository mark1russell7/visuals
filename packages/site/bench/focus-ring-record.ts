/**
 * The record of the focus ring of the flat charts: what a browser does after a press, after the first key and after the key Tab.
 *
 * - A browser matches `:focus-visible` for a slider also after a press of a pointer, because a slider takes keys.
 *   The style sheet of the charts then shows the ring only when the slider has no attribute `data-pressed`.
 * - The probe of the site reads the selectors, because its page does not have the focus of the system.
 *   `focus-ring.ts` reads the drawn outline in Chrome, Edge and Firefox, with a page that has the focus.
 *
 * This module has no browser. It holds the charts, the rule and the table.
 */

/** The browsers of the measure, by the name that Playwright gives to each one. */
export const BROWSERS = ["chrome", "msedge", "firefox"] as const;
export type Browser = (typeof BROWSERS)[number];

/** The widths of the measure, in CSS pixels: a desk and a phone. */
export const WIDTHS = [1280, 390] as const;

/** One flat chart of the home page: its name, its element and the slider that gets the focus of a press. */
export interface Chart {
  readonly id: string;
  readonly box: string;
  readonly slider: string;
}

/** The flat charts of the home page whose sliders get the focus of a press. */
export const CHARTS: readonly Chart[] = [
  ...["fan", "lanes", "line", "bars", "flow", "queue", "ranges"].map((id) => ({ id, box: `#${id} .visuals-${id}`, slider: `.visuals-${id}-range` })),
  { id: "timeline", box: "#timeline .visuals-timeline", slider: ".visuals-timeline-start, .visuals-timeline-end" },
];

/** What the browser shows at one step: the slider has the focus, it matches `:focus-visible`, and the chart draws an outline. */
export interface Shown {
  readonly focus: boolean;
  readonly visible: boolean;
  readonly ring: boolean;
}

/** One read: a chart in one browser, at one width, with one kind of press. */
export interface RingRead {
  readonly browser: Browser;
  readonly version: string;
  readonly width: number;
  readonly pointer: "mouse" | "touch";
  readonly chart: string;
  /** After the press, before each key. */
  readonly press: Shown;
  /** After the first key. */
  readonly key: Shown;
  /** After the focus left the slider and came back with the key Tab. */
  readonly tab: Shown;
}

/** This function gives the name of a read. */
const nameOf = (read: RingRead): string => `${read.browser} at ${String(read.width)}, ${read.pointer}, ${read.chart}`;

/** This function gives each fault of the reads: a ring after a press, no ring after a key or the key Tab, and a chart with no read. */
export function ringFaults(reads: readonly RingRead[], browsers: readonly Browser[]): string[] {
  const faults: string[] = [];
  for (const browser of browsers) {
    for (const width of WIDTHS) {
      for (const pointer of ["mouse", "touch"] as const) {
        for (const chart of CHARTS) {
          const found = reads.filter((read) => read.browser === browser && read.width === width && read.pointer === pointer && read.chart === chart.id);
          if (found.length !== 1) faults.push(`${browser} at ${String(width)}, ${pointer}, ${chart.id}: ${String(found.length)} reads, not 1`);
        }
      }
    }
  }
  for (const read of reads) {
    if (!read.press.focus) faults.push(`${nameOf(read)}: the slider does not have the focus after the press`);
    if (read.press.ring) faults.push(`${nameOf(read)}: the press shows the ring`);
    if (!read.key.focus || !read.key.ring) faults.push(`${nameOf(read)}: the first key shows no ring`);
    if (!read.tab.focus || !read.tab.ring) faults.push(`${nameOf(read)}: the key Tab shows no ring`);
  }
  return faults;
}

/** This function counts the reads that pass a test, as `16 of 16`. */
const part = (reads: readonly RingRead[], test: (read: RingRead) => boolean): string => `${String(reads.filter(test).length)} of ${String(reads.length)}`;

/** This function gives the table of the reads in Markdown: one row for each browser and each kind of press. */
export function ringTable(reads: readonly RingRead[]): string[] {
  const rows: string[] = [
    "| Browser | Press | Slider matches `:focus-visible` after the press | Ring after the press | Ring after the first key | Ring after Tab |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const browser of BROWSERS) {
    for (const pointer of ["mouse", "touch"] as const) {
      const some = reads.filter((read) => read.browser === browser && read.pointer === pointer);
      const [first] = some;
      if (first === undefined) continue;
      rows.push(`| ${browser} ${first.version} | ${pointer} | ${part(some, (read) => read.press.visible)} | ${part(some, (read) => read.press.ring)} | ${part(some, (read) => read.key.ring)} | ${part(some, (read) => read.tab.ring)} |`);
    }
  }
  return rows;
}

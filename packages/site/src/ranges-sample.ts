import type { RangeCards, RangeFormat } from "@mark1russell7/visuals/charts/ranges";

/** One sample of the range cards of the page: the cards, their texts and the name of the sample. */
export interface RangesSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantities of the chart. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly data: RangeCards;
  readonly format: RangeFormat;
}

/** This function gives the text of a number with at most three significant digits: 0.25, 12 or 1200. */
export function shortNumber(value: number): string {
  return String(Number(value.toPrecision(3)));
}

/** This function gives a function of the texts of the values of a sample: the number and the unit of its measure. */
export function unitFormat(units: readonly string[]): RangeFormat {
  return { value: (value, measure) => `${shortNumber(value)} ${units[measure] ?? ""}`.trimEnd() };
}

/** The sentences that each sample has first. */
const READ =
  "Each card has one bar for each measure. A bar goes from the p10 to the p90 of the measure, and its tick is the p50. The cards share one axis for each measure, so a longer bar is a wider spread. Choose a card, and its bars show as outlines in each other card.";

/** The levels of a queue of jobs: the wait of a job before it starts, and its run time. A level of larger jobs waits longer. */
const LEVELS: RangesSample = {
  id: "levels",
  title: "The wait and the run time of the jobs of each level of a queue, in seconds",
  name: "Queue levels",
  read: `${READ} The level of the largest jobs has too few runs for a p50 of the wait, so its bar has no tick.`,
  format: unitFormat(["s", "s"]),
  data: {
    measures: [
      { name: "Wait", floor: 0 },
      { name: "Run", floor: 0 },
    ],
    cards: [
      {
        name: "L0 quick",
        tag: { name: "Share", value: "61%" },
        note: "Under 30 s and under 512 MB.",
        facts: [{ name: "Jobs", value: "341" }],
        ranges: [
          { low: 0, mid: 1, high: 4 },
          { low: 0.2, mid: 0.5, high: 0.9 },
        ],
      },
      {
        name: "L1 short",
        tag: { name: "Share", value: "24%" },
        note: "Under 5 min.",
        facts: [{ name: "Jobs", value: "134" }],
        ranges: [
          { low: 2, mid: 12, high: 40 },
          { low: 1, mid: 2, high: 4.5 },
        ],
      },
      {
        name: "L2 batch",
        tag: { name: "Share", value: "12%" },
        note: "Under 1 h.",
        facts: [{ name: "Jobs", value: "52" }],
        ranges: [
          { low: 30, mid: 90, high: 300 },
          { low: 3, mid: 8, high: 20 },
        ],
      },
      {
        name: "L3 heavy",
        tag: { name: "Share", value: "3%" },
        note: "1 h or more, or 8 GB or more.",
        facts: [{ name: "Jobs", value: "9" }],
        ranges: [
          { low: 60, high: 600 },
          { low: 5, mid: 12, high: 30 },
        ],
      },
    ],
  },
};

/** The routes of a web API: the time of a reply and the size of its body. The upload route has no body in its reply. */
const ROUTES: RangesSample = {
  id: "routes",
  title: "The time of each reply of a web API, in milliseconds, and the size of its body, in KB",
  name: "API routes",
  read: `${READ} The upload route gives no body, so it has no bar of the size.`,
  format: unitFormat(["ms", "KB"]),
  data: {
    measures: [
      { name: "Time", floor: 0 },
      { name: "Size", floor: 0 },
    ],
    cards: [
      {
        name: "GET /items",
        tag: { name: "Calls", value: "1,200/min" },
        ranges: [
          { low: 18, mid: 32, high: 85 },
          { low: 4, mid: 12, high: 40 },
        ],
      },
      {
        name: "GET /items/:id",
        tag: { name: "Calls", value: "3,400/min" },
        ranges: [
          { low: 6, mid: 9, high: 22 },
          { low: 1.2, mid: 1.8, high: 3.5 },
        ],
      },
      {
        name: "GET /search",
        tag: { name: "Calls", value: "450/min" },
        note: "Each query reads the whole index.",
        ranges: [
          { low: 40, mid: 120, high: 410 },
          { low: 8, mid: 25, high: 90 },
        ],
      },
      {
        name: "POST /items",
        tag: { name: "Calls", value: "80/min" },
        ranges: [
          { low: 25, mid: 45, high: 130 },
          { low: 0.5, mid: 0.6, high: 0.8 },
        ],
      },
      {
        name: "POST /upload",
        tag: { name: "Calls", value: "12/min" },
        note: "The reply has no body.",
        ranges: [{ low: 90, mid: 180, high: 520 }, undefined],
      },
    ],
  },
};

/** The builds of the packages of a repository: the time of a build and its peak memory. */
const BUILDS: RangesSample = {
  id: "builds",
  title: "The time of each build of a package, in minutes, and its peak memory, in GB",
  name: "Builds",
  read: `${READ} The memory of a build has a floor of 0, so each axis starts at 0.`,
  format: unitFormat(["min", "GB"]),
  data: {
    measures: [
      { name: "Time", floor: 0 },
      { name: "Memory", floor: 0 },
    ],
    cards: [
      { name: "core", facts: [{ name: "Builds", value: "212" }], ranges: [{ low: 1.5, mid: 2, high: 3.5 }, { low: 0.6, mid: 0.8, high: 1.1 }] },
      { name: "cli", facts: [{ name: "Builds", value: "98" }], ranges: [{ low: 0.8, mid: 1, high: 1.6 }, { low: 0.3, mid: 0.4, high: 0.5 }] },
      { name: "site", facts: [{ name: "Builds", value: "140" }], ranges: [{ low: 4, mid: 6.5, high: 12 }, { low: 1.4, mid: 2.2, high: 3.8 }] },
      { name: "docs", facts: [{ name: "Builds", value: "61" }], ranges: [{ low: 2.5, mid: 3, high: 5 }, { low: 0.9, mid: 1, high: 1.3 }] },
      { name: "tests", facts: [{ name: "Builds", value: "305" }], ranges: [{ low: 6, mid: 9, high: 22 }, { low: 1.8, mid: 3, high: 6.5 }] },
      { name: "app", facts: [{ name: "Builds", value: "77" }], ranges: [{ low: 5, mid: 7, high: 15 }, { low: 2.5, mid: 4, high: 7 }] },
    ],
  },
};

/** The checks of a change in a CI: the wait of a check for a computer, and its run time. The waits go from a second to 40 minutes. */
const WAITS: RangesSample = {
  id: "waits",
  title: "The wait and the run time of the checks of a change, in seconds, on log axes",
  name: "Waits on a log axis",
  read: `${READ} The waits go from a second to 40 minutes. On a log axis, 1 s to 10 s has almost the same length as 10 s to 100 s, so each short wait stays in view. The axis of the wait also has the value 0.`,
  format: unitFormat(["s", "s"]),
  data: {
    measures: [
      { name: "Wait", floor: 0, scale: "log" },
      { name: "Run", floor: 0, scale: "log" },
    ],
    cards: [
      { name: "Lint", note: "No wait for most changes.", ranges: [{ low: 0, mid: 1.2, high: 6 }, { low: 3, mid: 8, high: 20 }] },
      { name: "Unit tests", ranges: [{ low: 2, mid: 14, high: 75 }, { low: 30, mid: 70, high: 180 }] },
      { name: "Browser tests", note: "One computer has the browsers.", ranges: [{ low: 20, mid: 140, high: 900 }, { low: 240, mid: 600, high: 1500 }] },
      { name: "Release", note: "One release at a time.", ranges: [{ low: 60, mid: 480, high: 2400 }, { low: 15, mid: 40, high: 95 }] },
    ],
  },
};

/** The samples of the range cards, in the order of their buttons. */
export const RANGES_SAMPLES: readonly RangesSample[] = [LEVELS, ROUTES, BUILDS, WAITS];

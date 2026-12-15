import type { BarItem, BarsData, BarsFormat } from "@mark1russell7/visuals/charts/bars";

/** One sample of the bar chart of the page: its values, its form, its texts and its name. */
export interface BarsSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantity of the chart. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly data: BarsData;
  readonly stacked: boolean;
  readonly limit: number | undefined;
  readonly sort: "data" | "value";
  readonly whole: boolean;
  readonly format: BarsFormat;
}

/** This function gives the items of a series from its names and its values. */
const itemsOf = (values: Readonly<Record<string, number>>, series?: string): readonly BarItem[] => Object.entries(values).map(([name, value]) => ({ name, value, series }));

/** The jobs of each step of a build in one week, on three systems. The step `Docs` has no job on Windows and on macOS. */
const STEPS: BarsData = {
  items: [...itemsOf({ Build: 42, Test: 64, Lint: 38, Docs: 12 }, "Linux"), ...itemsOf({ Build: 21, Test: 33, Lint: 8 }, "Windows"), ...itemsOf({ Build: 14, Test: 25, Lint: 6 }, "macOS")],
};

/** The books of a small library by subject. Some names are long, and the list has more names than the chart has bars. */
const SUBJECTS = {
  "Travel and maps": 31,
  Cooking: 58,
  "History of the sea": 24,
  "Novels of the last ten years": 112,
  "Plants and gardens": 37,
  Music: 19,
  "Stories for small children": 96,
  Poetry: 12,
  "Repair of old houses": 9,
  Languages: 44,
  "Stars and planets": 15,
  Law: 5,
} as const;

/** The change of the water level of a lake in each month, in centimetres. */
const LEVELS = { Jan: 12, Feb: 18, Mar: 26, Apr: 14, May: -4, Jun: -17, Jul: -28, Aug: -22, Sep: -9, Oct: 3, Nov: 11, Dec: 8 } as const;

const STEP_SAMPLE = { title: "Jobs of each step of a build, in one week", data: STEPS, limit: undefined, sort: "data", whole: true, format: {} } as const;

/** The samples of the bar chart, in the sequence of their buttons. */
export const BARS_SAMPLES: readonly BarsSample[] = [
  {
    ...STEP_SAMPLE,
    id: "groups",
    name: "Groups",
    read: "Each step has one bar for each system. The bars of one step are side by side, so you compare the systems. The step Docs has jobs on one system only.",
    stacked: false,
  },
  {
    ...STEP_SAMPLE,
    id: "stacks",
    name: "Stacks",
    read: "The same jobs, with the systems one on top of the other. The length of a stack is the count of all the jobs of its step, and the number at its end tells it.",
    stacked: true,
  },
  {
    id: "names",
    title: "Books of a small library, by subject",
    name: "Many names",
    read: "The names are long, so the bars are flat and each name has a row. The largest subject is first. The last bar is the sum of the five smallest subjects. The table has each subject.",
    data: { items: itemsOf(SUBJECTS) },
    stacked: false,
    limit: 8,
    sort: "value",
    whole: true,
    format: {},
  },
  {
    id: "change",
    title: "Change of the water level of a lake, in each month",
    name: "Above and below zero",
    read: "A bar above the line of zero is a month in which the level went up. A bar below that line is a month in which the level went down.",
    data: { items: itemsOf(LEVELS) },
    stacked: false,
    limit: undefined,
    sort: "data",
    whole: false,
    format: { value: (value) => `${value > 0 ? "+" : ""}${String(value)} cm` },
  },
];

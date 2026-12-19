import type { HeatData, HeatItem } from "@mark1russell7/visuals/charts/heat";

/** One sample of the heat map of the page: its values, its form, its texts and its name. */
export interface HeatSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantity of the chart. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly data: HeatData;
  readonly whole: boolean;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const HOURS = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"] as const;

/** The builds of each day and hour of one week. The work days have a peak in the morning, and the weekend has few builds. */
const BUILDS: readonly (readonly number[])[] = [
  [2, 14, 31, 22, 27, 25, 11, 3],
  [3, 16, 35, 24, 29, 23, 9, 2],
  [2, 15, 33, 21, 30, 26, 12, 4],
  [1, 13, 29, 20, 25, 21, 8, 2],
  [2, 11, 24, 17, 15, 9, 4, 1],
  [0, 1, 3, 4, 2, 2, 1, 0],
  [0, 0, 2, 3, 3, 1, 1, 0],
];

/** This function gives the items of a grid of values. A value of `undefined` gives no item, so its pair has no value. */
const itemsOf = (rows: readonly string[], columns: readonly string[], values: readonly (readonly (number | undefined)[])[]): readonly HeatItem[] =>
  rows.flatMap((row, r) => columns.flatMap((column, c) => [values[r]?.[c]].flatMap((value) => (value === undefined ? [] : [{ row, column, value }]))));

/** The test minutes of each package on each system. The documentation has no test on Windows. */
const MINUTES = {
  rows: ["Core", "Charts", "Globe", "Documentation of the stage"],
  columns: ["Linux", "macOS", "Windows"],
  values: [
    [4.2, 5.1, 7.8],
    [2.6, 3.3, 4.9],
    [6.4, 8.9, 12.3],
    [0.8, 1.1, undefined],
  ],
} as const;

/** The samples of the heat map, in the sequence of their buttons. */
export const HEAT_SAMPLES: readonly HeatSample[] = [
  {
    id: "week",
    title: "Builds of each day and hour, in one week",
    name: "A week",
    read: "Each row is a day, and each column is an hour. A darker cell has more builds. The work days have a peak in the morning, and the weekend is light.",
    data: { cells: itemsOf(DAYS, HOURS, BUILDS) },
    whole: true,
  },
  {
    id: "systems",
    title: "Test minutes of each package on each system",
    name: "Gaps",
    read: "Each row is a package, and each column is a system. The documentation has no test on Windows, so its cell has no color. A long name is shorter, and a screen reader reads the full name.",
    data: { cells: itemsOf(MINUTES.rows, MINUTES.columns, MINUTES.values) },
    whole: false,
  },
];

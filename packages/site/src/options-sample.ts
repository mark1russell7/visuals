import type { BarItem, BarsData, BarsLook } from "@mark1russell7/visuals/charts/bars";
import type { LineData, LineLook, LinePoint } from "@mark1russell7/visuals/charts/line";

/** The texts of one example of an option. */
interface SampleTexts {
  /** The name of the example. It is the id of its card, so a link can go to it. */
  readonly id: string;
  /** The name of the option. */
  readonly title: string;
  /** The sentences that tell what the option does. */
  readonly read: string;
  /** The quantity of the chart. It is the name of the chart for a screen reader, and the caption of its table. */
  readonly label: string;
}

/** An example of an option of the line chart. */
export interface LineOption extends SampleTexts {
  readonly kind: "line";
  readonly data: LineData;
  readonly choice: LineLook;
}

/** An example of an option of the bar chart. */
export interface BarsOption extends SampleTexts {
  readonly kind: "bars";
  readonly data: BarsData;
  readonly choice: BarsLook;
  /** With `true`, the box of the chart is `NARROW_WIDTH` wide on each page. */
  readonly narrow?: boolean;
  /** The data of the button "New data". With it, the page counts the spans and the metric points of the chart. */
  readonly next?: BarsData;
}

/** The width of the box of a narrow example, in CSS pixels. The style sheet of the page has the same width. */
export const NARROW_WIDTH = 336;

const HOUR = 3_600_000;
const START = Date.UTC(2026, 5, 1);

/** This function gives the points of a series from pairs of an hour and a value. The one line of a chart has no name. */
const pointsOf = (series: string | undefined, pairs: readonly (readonly [hour: number, value: number])[]): readonly LinePoint[] => pairs.map(([hour, value]) => ({ series, time: START + hour * HOUR, value }));

/** This function gives the bars of a table: one row for each series, and one value for each name. */
const itemsOf = (names: readonly string[], rows: Readonly<Record<string, readonly number[]>>): readonly BarItem[] =>
  Object.entries(rows).flatMap(([series, values]) => values.map((value, at) => ({ name: names[at] ?? "", series, value })));

/** The lowest and the highest water temperature of eight lakes in a year, in degrees Celsius. */
const LAKES = { Alder: [9, 30], Birch: [8, 27], Cedar: [7, 24], Elm: [6, 21], Fir: [5, 18], Hazel: [4, 15], Oak: [3, 12], Pine: [2, 9] } as const;
const lakes: readonly LinePoint[] = Object.entries(LAKES).flatMap(([series, [low, high]]) =>
  Array.from({ length: 12 }, (_, month): LinePoint => ({ series, time: Date.UTC(2026, month, 1), value: Math.round((low + ((high - low) * (1 - Math.cos((month * Math.PI) / 6))) / 2) * 10) / 10 })),
);

const SEASONS = ["Winter", "Spring", "Summer", "Autumn"];
const ENERGY = { Wind: [42, 34, 20, 38], Sun: [8, 26, 40, 14], Water: [18, 24, 14, 16], Tides: [6, 6, 6, 6], Heat: [9, 8, 7, 8], Wood: [14, 7, 3, 9], Waste: [5, 5, 5, 5], Stores: [7, 4, 6, 5] };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const VISITS = { Morning: [24, 31, 28, 35, 22], Evening: [18, 26, 33, 29, 41] };
const WEEKS = Array.from({ length: 8 }, (_, at) => `W${String(at + 1)}`);
const TEAMS = { North: [12, 14, 9, 16, 11, 13, 15, 10], East: [8, 10, 12, 9, 14, 11, 7, 13], South: [15, 11, 13, 12, 10, 16, 14, 9], West: [9, 13, 11, 14, 12, 8, 10, 15] };

/** The examples of the options of the charts, in the sequence of the page. */
export const OPTION_SAMPLES: readonly (LineOption | BarsOption)[] = [
  {
    kind: "line",
    id: "eight-lines",
    title: "Eight lines",
    read: "A line chart takes up to eight series, and each series has its own color. Each pair of colors stays apart for a person with a color vision deficiency.",
    label: "Water temperature of eight lakes, in one year",
    data: { points: lakes },
    choice: { titles: { x: "Month", y: "Water temperature (°C)" } },
  },
  {
    kind: "line",
    id: "axis-titles",
    title: "Titles of the axes",
    read: "The option titles puts a title at each axis. The table below the chart has the same titles as its heads.",
    label: "Air temperature of one day",
    data: { points: pointsOf(undefined, [[0, 14], [3, 12], [6, 13], [9, 18], [12, 23], [15, 25], [18, 22], [21, 17]]) },
    choice: { titles: { x: "Hour of the day (UTC)", y: "Air temperature (°C)" } },
  },
  {
    kind: "line",
    id: "steps",
    title: "A line with steps",
    read: "The value of the limit holds until the next point, so its line has steps. The load changes between its points, so its line is straight.",
    label: "Load of a circuit and its limit, in one day",
    data: { points: [...pointsOf("Limit", [[0, 40], [6, 70], [17, 55], [22, 40], [24, 40]]), ...pointsOf("Load", [[0, 18], [4, 15], [8, 48], [12, 61], [16, 58], [20, 37], [24, 20]])] },
    choice: { stepped: ["Limit"], titles: { y: "Power (kW)" } },
  },
  {
    kind: "line",
    id: "same-time",
    title: "Two values at one time",
    read: "The tank gets water at three times. Each of these times has the level before and the level after, and the chart shows the two points.",
    label: "Level of a water tank, in one day",
    data: { points: pointsOf(undefined, [[0, 80], [5, 35], [5, 90], [11, 28], [11, 85], [18, 22], [18, 95], [24, 60]]) },
    choice: { zero: true, titles: { y: "Level (%)" } },
  },
  {
    kind: "bars",
    id: "eight-bars",
    title: "Eight series of bars",
    read: "The bar chart has the same eight colors and the same titles of the axes. A stack puts the eight parts of a season on one another.",
    label: "Energy of a region, by season and source",
    data: { items: itemsOf(SEASONS, ENERGY) },
    choice: { stacked: true, titles: { x: "Season", y: "Energy (GWh)" } },
  },
  {
    kind: "bars",
    id: "telemetry",
    title: "Telemetry of the bars",
    read: "The option telemetry takes the tracer and the meter of the page. Each render gives one span and one point of each metric. Press the button to give new data.",
    label: "Visits of a library in five days",
    data: { items: itemsOf(DAYS, VISITS) },
    next: { items: itemsOf(DAYS, { Morning: [27, 22, 34, 30, 25], Evening: [21, 30, 26, 38, 33] }) },
    choice: { whole: true },
  },
  {
    kind: "bars",
    id: "narrow-columns",
    title: "Columns in a narrow box",
    read: "The box of this chart is 336 pixels wide. Its ten columns fit, so the chart keeps them.",
    label: "Visits of a library in five days, in a narrow box",
    data: { items: itemsOf(DAYS, VISITS) },
    choice: { whole: true },
    narrow: true,
  },
  {
    kind: "bars",
    id: "narrow-rows",
    title: "Flat rows in a narrow box",
    read: "This box has the same width, but 32 columns are too thin for it. Thus the bars are flat, in one group of rows for each week.",
    label: "Jobs of four teams in eight weeks",
    data: { items: itemsOf(WEEKS, TEAMS) },
    choice: { whole: true },
    narrow: true,
  },
];

/** This function gives an example of the line chart. An error tells an id that no such example has. */
export function lineOf(id: string): LineOption {
  const found = OPTION_SAMPLES.find((sample) => sample.id === id);
  if (found?.kind !== "line") throw new Error(`No example of the line chart has the id ${id}`);
  return found;
}

/** This function gives an example of the bar chart. An error tells an id that no such example has. */
export function barsOf(id: string): BarsOption {
  const found = OPTION_SAMPLES.find((sample) => sample.id === id);
  if (found?.kind !== "bars") throw new Error(`No example of the bar chart has the id ${id}`);
  return found;
}

import type { LineData, LineFormat, LinePair, LinePoint } from "@mark1russell7/visuals/charts/line";

/** One sample of the line chart of the page: its points, its texts and its name. */
export interface LineSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantity of the chart and its time. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly data: LineData;
  readonly difference: LinePair | undefined;
  readonly format: LineFormat;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** The start of the two samples: the first day of December 2026 in UTC. */
const START = Date.UTC(2026, 11, 1);

/** This function gives the points of a series from a list of values, with one value for each `step`. */
const pointsOf = (series: string, values: readonly number[], step: number, from = START): readonly LinePoint[] => values.map((value, at) => ({ series, time: from + at * step, value }));

/** The pages that a writer finished at the end of each day of a plan, and the pages of the real days. The real days end before the plan ends. */
const PLAN = [0, 8, 16, 24, 32, 40, 40, 40, 48, 56, 64, 72, 80, 80] as const;
const ACTUAL = [0, 5, 11, 19, 32, 44, 49, 49, 52, 56, 58] as const;

/** The requests of each hour of one day, and the forecast of the next 12 hours with the distance to each end of its band. */
const MEASURED = [120, 96, 80, 72, 70, 84, 130, 210, 320, 410, 452, 470, 464, 458, 470, 462, 440, 400, 352, 310, 270, 226, 180, 146] as const;
const FORECAST = [146, 118, 98, 84, 76, 74, 88, 136, 220, 330, 420, 460, 474] as const;

/** The samples of the line chart, in the sequence of their buttons. */
export const LINE_SAMPLES: readonly LineSample[] = [
  {
    id: "plan",
    title: "Pages that a writer finished, in December",
    name: "Plan and real",
    read: "The two lines are the pages of the plan and the real pages. The curve below them is the real pages minus the pages of the plan. Above the line of zero, the writer is ahead of the plan. The curve touches zero on each day at which the two lines are equal.",
    data: { points: [...pointsOf("Plan", PLAN, DAY), ...pointsOf("Real", ACTUAL, DAY)] },
    difference: ["Real", "Plan"],
    format: {},
  },
  {
    id: "forecast",
    title: "Requests of a service in each hour, with a forecast",
    name: "Forecast with a range",
    read: "The first line is the measured count of each hour. The second line is the forecast of the next 12 hours, and the band around it is its range. The band gets wider, because a later hour is less sure.",
    data: {
      points: [
        ...pointsOf("Measured", MEASURED, HOUR),
        ...pointsOf("Forecast", FORECAST, HOUR, START + 23 * HOUR).map((point, at): LinePoint => ({ ...point, lo: Math.max(0, point.value - at * 7), hi: point.value + at * 9 })),
      ],
    },
    difference: undefined,
    format: {},
  },
];

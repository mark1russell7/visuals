import type { Point } from "@mark1russell7/layout-contract";
import type { Fan, FanFormat, FanStep } from "@mark1russell7/visuals/charts";

/** One sample of the chart of the page: a fan, its texts and its name. */
export interface FanSample {
  /** The name of the sample in the attribute `data-fan` of its button. */
  readonly id: string;
  /** The quantity of the chart and its unit. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly fan: Fan;
  readonly format: FanFormat;
  /** With `true`, the axis of the values has the value 0. */
  readonly zero: boolean;
  /** With `true`, the quantity is a count: its axis does not start below 0, and each tick is a whole number. */
  readonly count: boolean;
  /**
   * The points of the first line after the present of the sample, one for each later step.
   * The slider of the present gives them to the chart. A sample with no line has no such point.
   */
  readonly later: readonly Point[];
}

/** The value of a standard normal quantity at the levels 0.1, 0.25, 0.5, 0.75 and 0.9. */
const NORMAL = { p10: -1.2816, p25: -0.6745, p50: 0, p75: 0.6745, p90: 1.2816 };

/** This function gives a value with one decimal. */
const round = (value: number): number => Math.round(value * 10) / 10;

/** This function gives the whole numbers from 0 to `last`. */
const upTo = (last: number): readonly number[] => Array.from({ length: last + 1 }, (_, at) => at);

/** The minutes of the forecast of the queue, and the minutes that are in the past. */
const QUEUE_MINUTES = 30;
const QUEUE_PAST = 18;

/** The middle of the forecast of the queue at a minute, and the spread around it. The spread is zero at the start. */
const queueMiddle = (minute: number): number => 14 + 5 * Math.sin(minute / 6) - 0.1 * minute;
const queueSpread = (minute: number): number => 1.1 * Math.sqrt(minute);

/** This function gives one step of the queue: a quantile at each level. A queue has no count below zero. */
function queueStep(minute: number): FanStep {
  const at = (z: number): number => round(Math.max(0, queueMiddle(minute) + z * queueSpread(minute)));
  return { x: minute, values: [at(NORMAL.p10), at(NORMAL.p25), at(NORMAL.p50), at(NORMAL.p75), at(NORMAL.p90)] };
}

/** This function gives the real queue at a minute. A real queue has a whole count of jobs. */
const queueReal = (minute: number): Point => ({ x: minute, y: Math.round(Math.max(0, queueMiddle(minute) + queueSpread(minute) * (0.2 + 0.9 * Math.sin(minute / 2.1)))) });

/** The count of the jobs in a queue in the 30 minutes after a forecast, with the real count of the first 18 minutes. */
const QUEUE: FanSample = {
  id: "queue",
  title: "Jobs in a queue, in the 30 minutes after a forecast",
  name: "A queue",
  read: "The forecast ran the queue many times. Half of the runs are in the dark band, and 8 of 10 runs are in the two bands. The second line is the real queue until the present.",
  fan: {
    levels: [0.1, 0.25, 0.5, 0.75, 0.9],
    steps: upTo(QUEUE_MINUTES).map(queueStep),
    lines: [{ name: "Real path", points: upTo(QUEUE_PAST).map(queueReal) }],
  },
  format: { x: (minute) => `+${String(minute)} min` },
  zero: true,
  count: true,
  later: upTo(QUEUE_MINUTES).slice(QUEUE_PAST + 1).map(queueReal),
};

/** The hours of the comparison of the two plans. */
const PLAN_HOURS = 12;

/** The middle of the difference of the two plans at an hour, and the spread around it. The two plans start equal. */
const planMiddle = (hour: number): number => 0.75 * hour - 1.6 * Math.sqrt(hour);
const planSpread = (hour: number): number => 0.19 * hour;

/** The jobs that the second of two plans completes more than the first plan. Its values are on the two sides of zero, and its band is above zero from hour 11. */
const PLANS: FanSample = {
  id: "plans",
  title: "Jobs that plan B completes more than plan A, in 12 hours",
  name: "Two plans",
  read: "Each run gives the two plans the same work. Above the line of zero, plan B completes more jobs than plan A. The band has 8 of 10 runs. From hour 11 the band is above zero: plan B is then ahead in 9 of 10 runs.",
  fan: {
    levels: [0.1, 0.5, 0.9],
    steps: upTo(PLAN_HOURS).map((hour) => ({
      x: hour,
      values: [NORMAL.p10, NORMAL.p50, NORMAL.p90].map((z) => round(planMiddle(hour) + z * planSpread(hour))),
    })),
  },
  format: { x: (hour) => `${String(hour)} h` },
  zero: false,
  count: false,
  later: [],
};

/** The samples of the chart of the page. The first sample is in the chart at the start. */
export const FAN_SAMPLES: readonly FanSample[] = [QUEUE, PLANS];

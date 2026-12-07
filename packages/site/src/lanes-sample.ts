import type { Lane, LaneBar, Lanes, LanesFormat } from "@mark1russell7/visuals/charts/lanes";

/** One sample of the lanes of the page: the schedule of a morning, its texts and its name. */
export interface LanesSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantity of the chart and its time. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  /** The schedule with no present. The function `lanesAt` gives the lanes of a present. */
  readonly lanes: Lanes;
  readonly format: LanesFormat;
}

/** The clock of the page, in minutes after 9:00. The present starts at `start`, and the slider moves it by `step`. */
export const LANES_CLOCK: { readonly from: number; readonly to: number; readonly step: number; readonly start: number } = { from: 0, to: 120, step: 5, start: 60 };

/** This function gives the text of a time of the clock, for example "10:05" for the minute 65. */
export function clockText(minute: number): string {
  return `${String(9 + Math.floor(minute / 60))}:${String(Math.round(minute % 60)).padStart(2, "0")}`;
}

/** The groups of the jobs. A group is a kind of job, and it has one color. */
const GROUPS = ["Build", "Test", "Deploy"] as const;

/** One job of the schedule: its time in minutes after 9:00, the memory that it holds in GB, and its processors. */
interface Job {
  readonly name: string;
  readonly group: (typeof GROUPS)[number];
  readonly start: number;
  readonly end: number;
  readonly memory: number;
  readonly processors: number;
}

/**
 * The jobs of the morning on one host with 16 GB of memory and 8 processors.
 * From 10:25 to 10:35 the plan has four jobs together, and they hold more than the host has.
 */
const JOBS: readonly Job[] = [
  { name: "Build api", group: "Build", start: 0, end: 30, memory: 8, processors: 4 },
  { name: "Test api", group: "Test", start: 10, end: 45, memory: 4, processors: 2 },
  { name: "Build web", group: "Build", start: 30, end: 70, memory: 8, processors: 4 },
  { name: "Deploy api", group: "Deploy", start: 45, end: 60, memory: 2, processors: 2 },
  { name: "Test web", group: "Test", start: 50, end: 95, memory: 4, processors: 2 },
  { name: "Build docs", group: "Build", start: 70, end: 105, memory: 6, processors: 4 },
  { name: "Test docs", group: "Test", start: 80, end: 115, memory: 4, processors: 2 },
  { name: "Deploy web", group: "Deploy", start: 85, end: 95, memory: 4, processors: 2 },
];

/** This function gives the bars of one resource of the host: one bar for each job. */
const barsOf = (size: (job: Job) => number): readonly LaneBar[] => JOBS.map((job) => ({ name: job.name, start: job.start, end: job.end, size: size(job), group: GROUPS.indexOf(job.group) }));

const MEMORY: Lane = { name: "Memory", capacity: 16, bars: barsOf((job) => job.memory) };
const PROCESSORS: Lane = { name: "Processors", capacity: 8, bars: barsOf((job) => job.processors) };

/** This function gives the schedule of some resources of the host, for the hours of the clock. */
const schedule = (lanes: readonly Lane[]): Lanes => ({ lanes, groups: GROUPS, from: LANES_CLOCK.from, to: LANES_CLOCK.to });

const READ = "Each bar is one job, and its height is the part of the resource that the job holds. A bar is solid until the present, and the plan after the present is a ghost. The hatch shows the time at which the plan holds more than the host has.";

/** The memory of one host through a morning. */
const HOST_MEMORY: LanesSample = {
  id: "memory",
  title: "Memory of a build host, from 9:00 to 11:00",
  name: "One resource",
  read: READ,
  lanes: schedule([MEMORY]),
  format: { x: clockText, y: (size) => `${String(size)} GB` },
};

/** The memory and the processors of the same host. Each lane has its own unit, and the two lanes have one axis of the time. */
const HOST: LanesSample = {
  id: "host",
  title: "Memory and processors of a build host, from 9:00 to 11:00",
  name: "Two resources",
  read: `${READ} The two lanes have one axis of the time, so a job is at the same place in each lane.`,
  lanes: schedule([MEMORY, PROCESSORS]),
  format: { x: clockText, y: (size, lane) => (lane === 0 ? `${String(size)} GB` : String(size)) },
};

/** The samples of the lanes of the page. The first sample is in the chart at the start. */
export const LANES_SAMPLES: readonly LanesSample[] = [HOST_MEMORY, HOST];

/**
 * This function gives the lanes of a sample at a present. A job that starts after the present is planned.
 * So a move of the present replays the morning: a ghost becomes a solid bar.
 */
export function lanesAt(sample: LanesSample, now: number): Lanes {
  return {
    ...sample.lanes,
    now,
    lanes: sample.lanes.lanes.map((lane) => ({ ...lane, bars: lane.bars.map((bar) => ({ ...bar, planned: bar.start > now })) })),
  };
}

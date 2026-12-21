import type { BarsData } from "@mark1russell7/visuals/charts/bars";
import type { SpanRows } from "@mark1russell7/visuals/charts/lanes";
import type { LineData } from "@mark1russell7/visuals/charts/line";
import type { TimeRange } from "@mark1russell7/visuals/charts/timeline";

/** One record of the demo of the timeline: one job of a machine. The times are in milliseconds, in UTC. */
export interface WindowJob {
  readonly id: string;
  readonly machine: string;
  readonly state: string;
  readonly start: number;
  readonly end: number;
  /** The memory that the job holds, in GB. */
  readonly memory: number;
}

const HOUR = 3_600_000;
/** The start of the sample: a Friday evening. */
const START = Date.UTC(2026, 11, 4, 18);

/** The states of the jobs, in the sequence of their colors. A window with no failed job thus keeps the colors of the other states. */
export const WINDOW_STATES: readonly string[] = ["Done", "Failed", "Stopped"];

/** The memory of all the machines together, in GB. */
export const WINDOW_MEMORY = 96;

const job = (machine: string, id: string, hour: number, hours: number, memory: number, state = "Done"): WindowJob => ({ id, machine, state, start: START + hour * HOUR, end: START + (hour + hours) * HOUR, memory });

/** The jobs of three machines from a Friday evening to a Monday morning. Each value is made up. */
export const WINDOW_JOBS: readonly WindowJob[] = [
  job("Birch", "Backup 1", 0, 5, 16),
  job("Birch", "Index 1", 6, 4, 24),
  job("Birch", "Render 1", 11, 9, 32, "Failed"),
  job("Birch", "Render 2", 21, 8, 32),
  job("Birch", "Backup 2", 30, 5, 16),
  job("Birch", "Report 1", 37, 3, 8),
  job("Birch", "Render 3", 41, 7, 32, "Stopped"),
  job("Birch", "Backup 3", 52, 5, 16),
  job("Maple", "Tests 1", 2, 3, 24),
  job("Maple", "Tests 2", 7, 3, 24, "Failed"),
  job("Maple", "Tests 3", 12, 3, 24),
  job("Maple", "Import 1", 17, 10, 40),
  job("Maple", "Tests 4", 29, 3, 24),
  job("Maple", "Import 2", 34, 9, 40, "Failed"),
  job("Maple", "Import 3", 45, 8, 40),
  job("Maple", "Tests 5", 55, 4, 24),
  job("Cedar", "Map 1", 1, 8, 16),
  job("Cedar", "Map 2", 10, 6, 16),
  job("Cedar", "Archive 1", 18, 4, 8, "Stopped"),
  job("Cedar", "Map 3", 24, 7, 16),
  job("Cedar", "Archive 2", 33, 4, 8),
  job("Cedar", "Map 4", 39, 6, 16),
  job("Cedar", "Archive 3", 47, 4, 8),
  job("Cedar", "Map 5", 53, 6, 16),
];

/** The jobs as data of the shape `lanes`: one lane for each machine, and the state as the series. */
export const WINDOW_LANES: SpanRows = { spans: WINDOW_JOBS.map(({ id, machine, state, start, end }) => ({ lane: machine, start, end, label: id, series: state })) };

const LAST = Math.max(...WINDOW_JOBS.map((each) => each.end));

/** The memory of all the jobs in each hour, as data of the shape `time-series`. */
export const WINDOW_LINE: LineData = {
  points: Array.from({ length: (LAST - START) / HOUR + 1 }, (_, hour) => {
    const time = START + hour * HOUR;
    return { time, value: WINDOW_JOBS.reduce((sum, each) => (each.start <= time && each.end > time ? sum + each.memory : sum), 0) };
  }),
};

/** This function gives the hours of a job that are in the window. */
const hoursIn = ({ start, end }: WindowJob, window: TimeRange | undefined): number => Math.max(0, Math.min(end, window?.to ?? end) - Math.max(start, window?.from ?? start)) / HOUR;

/** This function gives the hours of each state in the window. A state with no job in the window keeps its bar, with the value 0. */
export const hoursOfStates = (jobs: readonly WindowJob[], window: TimeRange | undefined): BarsData => ({
  items: WINDOW_STATES.map((state) => ({ name: state, value: jobs.reduce((sum, each) => (each.state === state ? sum + hoursIn(each, window) : sum), 0) })),
});

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });

/** This function gives the jobs as data of the shape `table`. */
export const rowsOfJobs = (jobs: readonly WindowJob[]): { readonly rows: readonly Readonly<Record<string, string | number>>[] } => ({
  rows: jobs.map((each) => ({ Job: each.id, State: each.state, Machine: each.machine, Start: day.format(each.start), Hours: (each.end - each.start) / HOUR })),
});

/** This function gives the line of text about the jobs in the window. */
export function windowText(jobs: readonly WindowJob[]): string {
  const failed = jobs.filter((each) => each.state === "Failed").length;
  const count = jobs.length === WINDOW_JOBS.length ? `All ${String(jobs.length)} jobs` : `${String(jobs.length)} of ${String(WINDOW_JOBS.length)} jobs`;
  return `${count}, ${failed === 0 ? "none" : String(failed)} failed.`;
}

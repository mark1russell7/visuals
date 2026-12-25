import type { BarItem, BarsData } from "@mark1russell7/visuals/charts/bars";
import type { HeatData, HeatItem } from "@mark1russell7/visuals/charts/heat";
import type { LineData, LinePoint } from "@mark1russell7/visuals/charts/line";
import type { ShapeTableRow } from "@mark1russell7/visuals/charts/table";

/** One record of the demo of the linked viewers: one job of a build. */
export interface LinkedJob {
  /** The name of the job. It is the key of the record in the selection. */
  readonly id: string;
  readonly step: string;
  /** The hour of its start, in UTC. */
  readonly hour: number;
  readonly minutes: number;
}

const HOUR = 3_600_000;
const DAY = Date.UTC(2026, 11, 7);

/** This function gives the jobs of one hour from the minutes of each step. */
const jobsAt = (hour: number, minutes: Readonly<Record<string, number>>): readonly LinkedJob[] => Object.entries(minutes).map(([step, count]) => ({ id: `${step.toLowerCase()}-${String(hour)}`, step, hour, minutes: count }));

/** The jobs of one morning. Each value is made up. */
export const LINKED_JOBS: readonly LinkedJob[] = [
  ...jobsAt(8, { Build: 6, Test: 14 }),
  ...jobsAt(9, { Build: 9, Test: 18, Lint: 3 }),
  ...jobsAt(10, { Build: 7, Test: 11, Docs: 5 }),
  ...jobsAt(11, { Test: 21, Lint: 4 }),
  ...jobsAt(12, { Build: 5, Docs: 8 }),
];

/** This function gives the text of an hour, for example "08:00". */
const hourText = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;
/** This function gives the minutes of a list of jobs together. */
export const minutesOf = (jobs: readonly LinkedJob[]): number => jobs.reduce((sum, job) => sum + job.minutes, 0);
/** This function gives each value of a list one time, in its sequence. */
const each = <T>(values: readonly T[]): readonly T[] => [...new Set(values)];
const ofStep = (step: string): readonly LinkedJob[] => LINKED_JOBS.filter((job) => job.step === step);
const ofTime = (time: number): readonly LinkedJob[] => LINKED_JOBS.filter((job) => DAY + job.hour * HOUR === time);

/** The bars: the minutes of each step. */
export const LINKED_BARS: BarsData = { items: each(LINKED_JOBS.map((job) => job.step)).map((name) => ({ name, value: minutesOf(ofStep(name)) })) };
/** The line: the minutes of the jobs that start in each hour. */
export const LINKED_LINE: LineData = { points: each(LINKED_JOBS.map((job) => DAY + job.hour * HOUR)).map((time) => ({ time, value: minutesOf(ofTime(time)) })) };
/** The heat map: the minutes of each step in each hour. Each cell is one job. */
export const LINKED_CELLS: HeatData = { cells: LINKED_JOBS.map(({ step, hour, minutes }) => ({ row: step, column: hourText(hour), value: minutes })) };
/** The table: one row for each job. */
export const LINKED_ROWS: { readonly rows: readonly Readonly<Record<string, string | number>>[] } = {
  rows: LINKED_JOBS.map(({ id, step, hour, minutes }) => ({ Job: id, Step: step, Start: hourText(hour), Minutes: minutes })),
};

const idsOf = (jobs: readonly LinkedJob[]): readonly string[] => jobs.map((job) => job.id);
/** This function gives the jobs behind a bar. */
export const keysOfBar = (item: BarItem): readonly string[] => idsOf(ofStep(item.name));
/** This function gives the jobs behind a point of the line. */
export const keysOfPoint = (point: LinePoint): readonly string[] => idsOf(ofTime(point.time));
/** This function gives the job of a cell of the heat map. */
export const keysOfCell = (cell: HeatItem): readonly string[] => idsOf(ofStep(cell.row).filter((job) => hourText(job.hour) === cell.column));
/** This function gives the job of a row of the table. */
export const keysOfRow = ({ cells }: ShapeTableRow): readonly string[] => [String(cells[0])];

/** This function gives the jobs with the step of a job. The button in the row of the job selects them. */
export const keysOfStep = (id: string): readonly string[] => idsOf(LINKED_JOBS.filter((job) => job.step === LINKED_JOBS.find((one) => one.id === id)?.step));

/** This function gives the line of text about the selected jobs. */
export function linkedText(keys: ReadonlySet<string>): string {
  const jobs = LINKED_JOBS.filter((job) => keys.has(job.id));
  if (jobs.length === 0) return `No job is selected. The morning has ${String(LINKED_JOBS.length)} jobs.`;
  return `${String(jobs.length)} of ${String(LINKED_JOBS.length)} jobs selected, with ${String(minutesOf(jobs))} minutes.`;
}

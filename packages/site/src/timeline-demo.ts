import { createBars } from "@mark1russell7/visuals/charts/bars";
import { mountLanes } from "@mark1russell7/visuals/charts/lanes";
import { mountLine } from "@mark1russell7/visuals/charts/line";
import { createShapeTable } from "@mark1russell7/visuals/charts/table";
import { bindWindow, createTimeWindow, mountTimeline } from "@mark1russell7/visuals/charts/timeline";
import { WINDOW_JOBS, WINDOW_LANES, WINDOW_LINE, WINDOW_MEMORY, WINDOW_STATES, hoursOfStates, rowsOfJobs, windowText } from "./timeline-sample.ts";

/** The elements of the page that the demo of the timeline uses. */
export interface TimelineElements {
  /** The box of the timeline: the count of the jobs over time, with the window. */
  readonly picture: HTMLElement;
  /** The box of the lanes: the jobs of each machine. */
  readonly lanes: HTMLElement;
  /** The box of the line chart: the memory of the jobs. */
  readonly memory: HTMLElement;
  /** The box of the bar chart: the hours of each state. */
  readonly states: HTMLElement;
  /** The box of the table: one row for each job. */
  readonly jobs: HTMLElement;
  /** The line that tells the count of the jobs in the window. It is a live region, so a screen reader says each change. */
  readonly count: HTMLElement;
}

/** This function starts the demo of the timeline: one window of time that filters four viewers. */
export function startTimeline(elements: TimelineElements): void {
  const window = createTimeWindow();
  mountTimeline(elements.picture, { rows: WINDOW_LANES, props: { label: "The jobs of the weekend" }, window });

  const lanes = mountLanes(elements.lanes, { rows: WINDOW_LANES, props: { label: "Jobs of each machine", series: WINDOW_STATES } });
  bindWindow({
    window,
    shape: "lanes",
    data: WINDOW_LANES,
    show: (rows, range) => {
      lanes.update(rows, { label: "Jobs of each machine", series: WINDOW_STATES, from: range?.from, to: range?.to });
    },
  });

  const look = { label: "Memory of the jobs, in GB", floor: 0, references: [{ name: "Installed", value: WINDOW_MEMORY }] };
  const memory = mountLine(elements.memory, { rows: WINDOW_LINE, props: look });
  bindWindow({
    window,
    shape: "time-series",
    data: WINDOW_LINE,
    show: (rows) => {
      memory.update(rows, look);
    },
  });

  const states = createBars(elements.states, { label: "Hours of each state", data: hoursOfStates(WINDOW_JOBS, undefined), whole: true, direction: "flat" });
  const jobs = createShapeTable(elements.jobs, { label: "Jobs in the window", shape: "table", data: rowsOfJobs(WINDOW_JOBS), sortable: true, filterable: true });
  // The bars and the table have the totals and the texts of the jobs, so the page makes them from the jobs in the window.
  bindWindow({
    window,
    times: { part: "jobs", start: "start", end: "end" },
    data: { jobs: WINDOW_JOBS },
    show: (data, range) => {
      states.setData(hoursOfStates(data.jobs, range));
      jobs.setData(rowsOfJobs(data.jobs));
      elements.count.textContent = windowText(data.jobs);
    },
  });
}

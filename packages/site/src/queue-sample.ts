import type { Queue, QueueFormat, QueueItem } from "@mark1russell7/visuals/charts/queue";

/** One sample of the queue of the page: the jobs that wait, their texts and the name of the sample. */
export interface QueueSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantity of the chart. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  /** True when the queue has levels. A job that waits the aging time goes up one level. */
  readonly levels: boolean;
  readonly format: QueueFormat;
}

/** The slider of the page, in minutes after the first picture of the queue. The slider adds this time to the wait of each job. */
export const QUEUE_CLOCK: { readonly from: number; readonly to: number; readonly step: number } = { from: 0, to: 30, step: 1 };

/** The time in minutes after which a job is aged. In a queue with levels, a job goes up one level after each aging time. */
export const QUEUE_AGING = 10;

/** The memory of the host in GB. A job that asks for all of it has the widest chip. */
const HOST_MEMORY = 16;

/** The groups of the jobs. A group is a kind of job, and it has one color. */
const GROUPS = ["Build", "Test", "Deploy"] as const;

/** The levels of the queue with levels. A job of a lower level goes first. */
const LEVELS = ["L0 quick", "L1 short", "L2 batch"] as const;

/** One job that waits: its name, its kind, its wait in minutes and the memory that it asks for in GB. */
interface Job {
  readonly name: string;
  readonly group: (typeof GROUPS)[number];
  readonly wait: number;
  readonly memory: number;
}

/** The jobs that wait for memory on one host, in the order of their arrival. The first job waited the longest. */
const JOBS: readonly Job[] = [
  { name: "Build api", group: "Build", wait: 12, memory: 8 },
  { name: "Test api", group: "Test", wait: 11, memory: 2 },
  { name: "Deploy api", group: "Deploy", wait: 10.5, memory: 1 },
  { name: "Build web", group: "Build", wait: 9, memory: 12 },
  { name: "Test web", group: "Test", wait: 8, memory: 4 },
  { name: "Build docs", group: "Build", wait: 7.5, memory: 6 },
  { name: "Test docs", group: "Test", wait: 7, memory: 1.5 },
  { name: "Deploy web", group: "Deploy", wait: 6, memory: 0.5 },
  { name: "Build cli", group: "Build", wait: 5.5, memory: 3 },
  { name: "Test cli", group: "Test", wait: 5, memory: 1 },
  { name: "Build site", group: "Build", wait: 4.5, memory: 10 },
  { name: "Test site", group: "Test", wait: 4, memory: 6 },
  { name: "Deploy docs", group: "Deploy", wait: 3.5, memory: 0.5 },
  { name: "Build sdk", group: "Build", wait: 3, memory: 4 },
  { name: "Test sdk", group: "Test", wait: 2.5, memory: 2 },
  { name: "Build app", group: "Build", wait: 2, memory: 14 },
  { name: "Test app", group: "Test", wait: 1.5, memory: 3 },
  { name: "Deploy cli", group: "Deploy", wait: 1, memory: 1 },
  { name: "Build worker", group: "Build", wait: 0.5, memory: 5 },
  { name: "Test worker", group: "Test", wait: 0, memory: 2.5 },
];

/** This function gives the level of a job at its arrival: a small job is quick, and a large job is a batch. */
const levelOf = (job: Job): number => (job.memory <= 2 ? 0 : job.memory <= 6 ? 1 : 2);

const FORMAT: QueueFormat = { wait: (wait) => `${String(wait)} min`, size: (size) => `${String(size)} GB` };

const READ = "Each chip is one job that waits for memory, in the order of service from the left. The width of a chip grows with the memory that the job asks for. The bar below a chip fills as the job waits, and it has the color of an alert after 10 minutes.";

/** The jobs in the order of their arrival. */
const LINE: QueueSample = {
  id: "line",
  title: "Jobs that wait for memory on a 16 GB build host",
  name: "One line",
  read: READ,
  levels: false,
  format: FORMAT,
};

/** The same jobs in three levels. A job of a lower level goes first, and an old job goes up. */
const TIERS: QueueSample = {
  id: "levels",
  title: "Jobs that wait for memory on a 16 GB build host, in three levels",
  name: "Levels",
  read: `${READ} A small job is in a lower level, and a lower level goes first. A job goes up one level after each 10 minutes, so a large job does not wait for ever.`,
  levels: true,
  format: FORMAT,
};

/** The samples of the queue of the page. The first sample is in the chart at the start. */
export const QUEUE_SAMPLES: readonly QueueSample[] = [LINE, TIERS];

/**
 * This function gives the queue of a sample some minutes after the first picture. Each job waited `later` minutes more.
 * In a queue with levels, a job goes up one level after each aging time. The jobs of a level keep the order of their arrival.
 */
export function queueAt(sample: QueueSample, later: number): Queue {
  const items = JOBS.map((job, arrival) => {
    const wait = job.wait + later;
    const level = sample.levels ? Math.max(0, levelOf(job) - Math.floor(wait / QUEUE_AGING)) : undefined;
    return { arrival, item: { name: job.name, wait, size: job.memory, group: GROUPS.indexOf(job.group), level } satisfies QueueItem };
  });
  if (sample.levels) items.sort((a, b) => (a.item.level ?? 0) - (b.item.level ?? 0) || a.arrival - b.arrival);
  return {
    groups: GROUPS,
    levels: sample.levels ? LEVELS : undefined,
    aging: QUEUE_AGING,
    scale: HOST_MEMORY,
    items: items.map((entry) => entry.item),
  };
}

/** This function gives the text of the slider, for example "+5 min". */
export function laterText(later: number): string {
  return `+${String(later)} min`;
}

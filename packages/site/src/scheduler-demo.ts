import { createDag } from "@mark1russell7/visuals/charts/dag";
import { createLensBar } from "@mark1russell7/visuals/charts/lenses";
import { createRollout } from "@mark1russell7/visuals/charts/rollout";
import { createSelection } from "@mark1russell7/visuals/charts/core";
import { createStepper } from "@mark1russell7/visuals/charts/stepper";
import { DAG, JOBS, LENSES, ROLLOUT, orderOf } from "./scheduler-sample.ts";

/** The elements of the page that the scheduler demo uses. */
export interface SchedulerElements {
  /** The box of the lens bar. */
  readonly lenses: HTMLElement;
  /** The box of the player of the ticks. */
  readonly player: HTMLElement;
  /** The line of the queue that the player draws. */
  readonly queue: HTMLElement;
  /** The box of the rollout of the policies. */
  readonly rollout: HTMLElement;
  /** The box of the finish of the task graph. */
  readonly dag: HTMLElement;
}

/**
 * This function starts the scheduler demo. It has a lens bar and a player of one queue. It also has a rollout and a task graph.
 * Each tick starts the job that the lens puts first. A new lens changes the order of the jobs that still wait.
 */
export function startScheduler(elements: SchedulerElements): void {
  const choice = createSelection(["oldest"]);
  const lens = (): string | undefined => [...choice.keys()][0];
  createLensBar(elements.lenses, { label: "The rule for the next job", lenses: LENSES, choice });
  let waiting = JOBS;
  const show = (): void => {
    const names = orderOf(waiting, lens()).map((job) => `${job.name} (${String(job.size)})`);
    elements.queue.textContent = names.length === 0 ? "No job waits." : `Waiting, the next job first: ${names.join(", ")}`;
  };
  createStepper(elements.player, {
    label: "The ticks of the queue",
    start: JOBS,
    tick: (jobs) => {
      const next = orderOf(jobs, lens())[0];
      return next === undefined ? undefined : jobs.filter((job) => job !== next);
    },
    draw: (jobs) => {
      waiting = jobs;
      show();
    },
  });
  choice.listen(show);
  createRollout(elements.rollout, { label: "The cost of each rule for a large job", rollout: ROLLOUT, weight: 4, maxWeight: 20 });
  createDag(elements.dag, { label: "The finish of a release", dag: DAG, workers: 2, words: { time: (days) => `${String(Math.round(days))} d` } });
}

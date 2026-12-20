import { omissionLog, type ChartLogger } from "./log.ts";
import type { ChartOmission } from "./parts.ts";
import type { Rollout, RolloutPolicy } from "./rollout-model.ts";
import { createRollout, type RolloutView } from "./rollout-view.ts";

/** One row of the part `options` of the shape `options`: one policy. */
export interface RolloutOptionRow {
  readonly id: string | number;
  readonly title: string;
}

/**
 * One row of the part `measures` of the shape `options`: one measure of one policy in one future.
 * The measure `delay` is the delay of the work that waits for the choice, and the measure `wait` is the wait of the other work.
 * The rows of a policy and a measure are in the sequence of the futures.
 */
export interface RolloutMeasureRow {
  readonly option: string | number;
  readonly name: string;
  readonly value: number;
}

/** The data of the shape `options` that a rollout reads. It does not read the part `recommended`. */
export interface RolloutRows {
  readonly options: readonly RolloutOptionRow[];
  readonly measures?: readonly RolloutMeasureRow[] | undefined;
}

/** The props of the rollout in a page document. Each prop is optional, and `ROLLOUT_RECORD` has their JSON Schema. */
export interface RolloutProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The first cost weight. The default is 1. */
  readonly weight?: number | undefined;
  /** The largest cost weight of the control. */
  readonly maxWeight?: number | undefined;
}

/** The payload of the event `weight` of a rollout. */
export interface RolloutPicked {
  readonly weight: number;
}

/** The input of `mountRollout`: the props and the rows of a block of a page, and the function that gets the events. */
export interface RolloutMountInput {
  readonly props?: RolloutProps | null | undefined;
  /** The rows: data of the shape `options` after its check, with the measures `delay` and `wait`. */
  readonly rows?: RolloutRows | null | undefined;
  /** This function gets each event of the chart. The event `weight` comes after a person moves the control of the cost weight. */
  readonly emit?: ((event: "weight", payload: RolloutPicked) => void) | undefined;
  /** The logger of the warnings about data that the chart cannot draw. */
  readonly logger?: ChartLogger | undefined;
}

/** A rollout that a host of components put in its page. */
export interface RolloutMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: RolloutRows | null | undefined, props?: RolloutProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

/** The names of the measures that a rollout reads. */
const MEASURES = ["delay", "wait"] as const;

/** The name of a chart with no prop `label`. */
const LABEL = "The cost of each policy";

/** The policies of the rows of the shape `options`, and the measures that the chart does not read. */
export interface RolloutOfOptions {
  readonly rollout: Rollout;
  readonly omissions: readonly ChartOmission[];
}

/**
 * This function gives the rollout of the rows of the shape `options`. Each option is a policy.
 * Its measures `delay` and `wait` give one value for each future, in the sequence of the rows. It omits the other measures.
 */
export function rolloutOfOptions(rows: RolloutRows | null | undefined): RolloutOfOptions {
  const options = Array.isArray(rows?.options) ? rows.options : [];
  const measures = Array.isArray(rows?.measures) ? rows.measures : [];
  const values = new Map<string, { delay: number[]; wait: number[] }>(options.map((option) => [String(option.id), { delay: [], wait: [] }]));
  const others = new Set<string>();
  for (const measure of measures) {
    if (!(MEASURES as readonly string[]).includes(measure.name)) {
      others.add(measure.name);
      continue;
    }
    // The check of the shape refuses a measure of an option that the data does not have.
    values.get(String(measure.option))?.[measure.name as (typeof MEASURES)[number]].push(measure.value);
  }
  const policies = options.map((option): RolloutPolicy => {
    const lists = values.get(String(option.id)) ?? { delay: [], wait: [] };
    return { id: String(option.id), name: option.title, delay: lists.delay, wait: lists.wait };
  });
  const omissions: ChartOmission[] = others.size === 0 ? [] : [{ part: "measures", message: `the chart reads only the measures delay and wait, not ${[...others].sort().join(", ")}` }];
  return { rollout: { policies }, omissions };
}

/**
 * This function puts a rollout of the rows of the shape `options` in an element for a host of components.
 * `ROLLOUT_RECORD` names this function as the live component. The logger gets one warning for the measures that the chart does not read.
 */
export function mountRollout(element: HTMLElement, input: RolloutMountInput): RolloutMount {
  const { emit, logger } = input;
  const log = omissionLog("rollout", logger);
  let look = "";
  let view: RolloutView | undefined;

  function show(rows: RolloutRows | null | undefined, props: RolloutProps | null | undefined): void {
    const { rollout, omissions } = rolloutOfOptions(rows);
    const label = props?.label ?? LABEL;
    const weight = props?.weight ?? 1;
    const next = JSON.stringify([label, props?.maxWeight]);
    if (view === undefined || next !== look) {
      view?.dispose();
      look = next;
      view = createRollout(element, { label, rollout, weight, maxWeight: props?.maxWeight, logger, onWeight: (value) => emit?.("weight", { weight: value }) });
    } else {
      view.setRollout(rollout);
      view.setWeight(weight);
    }
    void log(label, omissions);
  }

  show(input.rows, input.props);
  return {
    update(rows, props): void {
      show(rows, props);
    },
    destroy(): void {
      view?.dispose();
      view = undefined;
    },
  };
}

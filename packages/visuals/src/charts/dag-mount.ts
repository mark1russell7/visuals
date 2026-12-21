import { fieldOf, numberOf, textOf } from "@mark1russell7/optional/read";
import type { Dag, DagFinish, DagTask } from "./dag-model.ts";
import { createDag, type DagView } from "./dag-view.ts";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";

/** The rows of the task graph: data of the shape `graph`. A node is a task, and an edge goes from a task to a task that waits for it. */
export interface DagRows {
  readonly nodes: readonly { readonly id: string | number; readonly label?: string | undefined }[];
  readonly edges: readonly { readonly source: string | number; readonly target: string | number }[];
}

/** The props of the task graph in a page document. `DAG_RECORD` has their JSON Schema. */
export interface DagProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The result of the runs for each count of workers, in increasing order of the count. The keys of `critical` are the ids of the nodes as texts. */
  readonly finish?: readonly (Omit<DagFinish, "critical"> & { readonly critical?: DagFinish["critical"] | undefined })[] | undefined;
  /** The first count of workers of the chart. */
  readonly workers?: number | undefined;
}

/** An event of the task graph with its payload: a person chose a count of workers, or a task. */
export type DagEvent = [event: "workers", payload: { readonly workers: number }] | [event: "task", payload: { readonly id: string }];

/** The input of `mountDag`. */
export type DagMountInput = ChartMountInput<DagProps, DagRows, (...event: DagEvent) => void>;

/** A task graph that a host of components put in its page. */
export type DagMount = ChartMount<DagRows, DagProps>;

/** This function gives the id of a task as text. A value that is not an id gives an empty text. */
const idOf = (row: unknown, key: string): string => textOf(row, key) ?? String(numberOf(row, key) ?? "");

/** This function reads the task graph from the rows of the shape `graph` and the results from the props. */
function dagOf(rows: unknown, props: DagProps | null | undefined): { readonly dag: Dag; readonly faults: readonly ChartOmission[] } {
  const nodes = partRows(rows, "nodes");
  const edges = partRows(rows, "edges");
  const faults: ChartOmission[] = [...nodes.faults, ...edges.faults];
  const deps = new Map<string, string[]>(nodes.list.map((node) => [idOf(node, "id"), []]));
  edges.list.forEach((edge, index) => {
    const list = deps.get(idOf(edge, "target"));
    if (list === undefined) faults.push({ part: `edges[${String(index)}].target`, message: `edges[${String(index)}] goes to no node` });
    else list.push(idOf(edge, "source"));
  });
  const tasks: readonly DagTask[] = nodes.list.map((node) => {
    const id = idOf(node, "id");
    return { id, name: textOf(node, "label") ?? id, deps: deps.get(id) };
  });
  // The schema of the props refuses a result that is not a record. A host with no check gives such a result a fault.
  const results: readonly unknown[] = Array.isArray(props?.finish) ? props.finish : [];
  const finish = results.map((result): DagFinish => {
    const ends = fieldOf(result, "ends");
    return {
      workers: numberOf(result, "workers") ?? Number.NaN,
      p10: numberOf(result, "p10") ?? Number.NaN,
      p50: numberOf(result, "p50") ?? Number.NaN,
      p90: numberOf(result, "p90") ?? Number.NaN,
      critical: (fieldOf(result, "critical") ?? {}) as DagFinish["critical"],
      ...(Array.isArray(ends) ? { ends: ends as readonly number[] } : {}),
    };
  });
  return { dag: { tasks, finish }, faults };
}

/**
 * This function puts the view of a task graph in an element for a host of components. `DAG_RECORD` names this function as the live component.
 * The tasks come from the rows, and the finish times of the runs come from the prop `finish`.
 */
export function mountDag(element: HTMLElement, input: DagMountInput): DagMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("dag", logger, CHART_FAULT_MESSAGE);
  let view: DagView | undefined;
  let label: string | undefined;

  function show(rows: DagRows | null | undefined, props: DagProps | null | undefined): void {
    const { dag, faults } = dagOf(rows, props);
    const next = props?.label ?? "The finish of the tasks";
    // The view has its name from its start, so a new name makes a new view.
    if (view === undefined || next !== label) {
      view?.dispose();
      label = next;
      view = createDag(element, {
        label,
        dag,
        workers: props?.workers,
        logger,
        telemetry,
        onWorkers: (workers) => emit?.("workers", { workers }),
        onTask: (id) => emit?.("task", { id }),
      });
      themed(view.element, theme);
    } else {
      view.setDag(dag);
      if (props?.workers !== undefined) view.setWorkers(props.workers);
    }
    void log(label, faults);
  }

  show(input.rows, input.props);
  let on = true;
  return {
    update(rows, props): void {
      if (on) show(rows, props);
    },
    destroy(): void {
      if (!on) return;
      on = false;
      view?.dispose();
    },
  };
}

import { numberOf, textOf } from "@mark1russell7/optional/read";
import { CHART_FAULT_MESSAGE, NO_CHART_LOGGER, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import type { Queue, QueueItem } from "./queue-model.ts";
import { createQueue } from "./queue-view.ts";

/** One item of the queue as a row of the shape `categories`: its name, and its wait as the value. */
export interface QueueRow {
  readonly name: string;
  /** The time that the item waited. */
  readonly value: number;
  readonly size?: number | undefined;
  /** The name of the group of the item. A queue has three groups or fewer. */
  readonly group?: string | undefined;
  /** The name of the level of the item. */
  readonly level?: string | undefined;
}

/** The rows of the queue: data of the shape `categories`. The order of the rows is the order of service. */
export interface QueueRows {
  readonly items: readonly QueueRow[];
}

/** The props of the queue in a page document. Each prop is optional, and `QUEUE_RECORD` has their JSON Schema. */
export interface QueueProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The wait that fills an aging bar. */
  readonly aging?: number | undefined;
}

/** The payload of the event `pick` of a queue: the place and the name of the chosen item. Each is `null` when a person leaves the chart. */
export interface QueuePicked {
  readonly index: number | null;
  readonly name: string | null;
}

/** The input of `mountQueue`. */
export type QueueMountInput = ChartMountInput<QueueProps, QueueRows, (event: "pick", payload: QueuePicked) => void>;

/** A queue that a host of components put in its page. */
export type QueueMount = ChartMount<QueueRows, QueueProps>;

/** This function reads the queue from the rows. A wait that is not a number stays a fault of the queue, so the view tells it. */
function queueOf(rows: unknown, props: QueueProps | null | undefined): { readonly queue: Queue; readonly faults: readonly ChartOmission[] } {
  const { list, faults } = partRows(rows, "items");
  const groups: string[] = [];
  const levels: string[] = [];
  /** This function gives the place of a name in a list of names, and adds a new name to the list. */
  const placeIn = (names: string[], name: string | undefined): number | undefined => {
    if (name === undefined) return undefined;
    if (!names.includes(name)) names.push(name);
    return names.indexOf(name);
  };
  const items = list.map(
    (row): QueueItem => ({
      name: textOf(row, "name") ?? "",
      wait: numberOf(row, "value") ?? Number.NaN,
      size: numberOf(row, "size"),
      group: placeIn(groups, textOf(row, "group")),
      level: placeIn(levels, textOf(row, "level")),
    }),
  );
  return { queue: { items, aging: props?.aging, ...(groups.length > 0 ? { groups } : {}), ...(levels.length > 0 ? { levels } : {}) }, faults };
}

/**
 * This function puts a queue in an element for a host of components. `QUEUE_RECORD` names this function as the live component.
 * The chart has a text of the queue for a screen reader. The colors follow the property `color-scheme` of the page.
 */
export function mountQueue(element: HTMLElement, input: QueueMountInput): QueueMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("queue", logger, CHART_FAULT_MESSAGE);
  const labelOf = (props: QueueProps | null | undefined): string => props?.label ?? "The items that wait";
  const first = queueOf(input.rows, input.props);
  const view = createQueue(element, {
    label: labelOf(input.props),
    queue: first.queue,
    telemetry,
    // The mount logs the faults of the rows and of the chart together.
    logger: NO_CHART_LOGGER,
    onItem: (index) => {
      const item = index === undefined ? undefined : view.queue().items[index];
      emit?.("pick", item === undefined ? { index: null, name: null } : { index: index ?? null, name: item.name });
    },
  });
  themed(view.element, theme);
  void log(labelOf(input.props), [...first.faults, ...view.faults()]);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      const { queue, faults } = queueOf(rows, props);
      view.setQueue(queue, { label: labelOf(props) });
      void log(labelOf(props), [...faults, ...view.faults()]);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

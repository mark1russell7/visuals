import { numberOf, textOf } from "@mark1russell7/optional/read";
import { CHART_FAULT_MESSAGE, NO_CHART_LOGGER, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import type { Rhythms } from "./rhythm-model.ts";
import { createRhythm } from "./rhythm-view.ts";

/** One rhythm as a row of the shape `categories`: its name, and the count of its beats as the value. */
export interface RhythmRow {
  readonly name: string;
  /** The count of the beats in one loop: a whole number from 1 to 64. */
  readonly value: number;
}

/** The rows of the rhythms: data of the shape `categories`. The order of the rows is the order of the lanes. */
export interface RhythmRows {
  readonly items: readonly RhythmRow[];
}

/** The props of the rhythms in a page document. Each prop is optional, and `RHYTHM_RECORD` has their JSON Schema. */
export interface RhythmProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The time of one loop, in seconds. */
  readonly loop?: number | undefined;
}

/** The payload of the event `pick`: the rhythm of the chosen mark, and its part of the loop as a fraction. Each is `null` when a person leaves the chart. */
export interface RhythmPicked {
  readonly name: string | null;
  readonly place: string | null;
}

/** An event of the rhythms with its payload: `pick` with `RhythmPicked`, or `beat` with the names of the rhythms that have the beat. */
export type RhythmEvent = [event: "pick", payload: RhythmPicked] | [event: "beat", payload: { readonly names: readonly string[]; readonly place: string }];

/** The input of `mountRhythm`. The event `beat` comes at each beat of the player, so a page can play a sound. */
export type RhythmMountInput = ChartMountInput<RhythmProps, RhythmRows, (...event: RhythmEvent) => void>;

/** The rhythms that a host of components put in its page. */
export type RhythmMount = ChartMount<RhythmRows, RhythmProps>;

/** This function reads the rhythms from the rows. A count that is not a number stays a fault of the rhythms, so the view tells it. */
function rhythmsOf(rows: unknown, props: RhythmProps | null | undefined): { readonly data: Rhythms; readonly faults: readonly ChartOmission[] } {
  const { list, faults } = partRows(rows, "items");
  return { data: { parts: list.map((row) => ({ name: textOf(row, "name") ?? "", beats: numberOf(row, "value") ?? Number.NaN })), loop: props?.loop }, faults };
}

/**
 * This function puts the rhythms of one loop in an element for a host of components. `RHYTHM_RECORD` names this function as the live component.
 * The chart has a table of its times for a screen reader. The colors follow the property `color-scheme` of the page.
 */
export function mountRhythm(element: HTMLElement, input: RhythmMountInput): RhythmMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("rhythm", logger, CHART_FAULT_MESSAGE);
  const labelOf = (props: RhythmProps | null | undefined): string => props?.label ?? "The beats of one loop";
  const first = rhythmsOf(input.rows, input.props);
  const nameOf = (part: number): string => view.data().parts[part]?.name ?? "";
  const view = createRhythm(element, {
    label: labelOf(input.props),
    data: first.data,
    telemetry,
    // The mount logs the faults of the rows and of the chart together.
    logger: NO_CHART_LOGGER,
    onMark: (mark) => {
      emit?.("pick", mark === undefined ? { name: null, place: null } : { name: nameOf(mark.part), place: mark.exact });
    },
    onBeat: (beat) => {
      emit?.("beat", { names: beat.parts.map(nameOf), place: beat.exact });
    },
  });
  themed(view.element, theme);
  void log(labelOf(input.props), [...first.faults, ...view.faults()]);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      const { data, faults } = rhythmsOf(rows, props);
      view.setData(data, { label: labelOf(props) });
      void log(labelOf(props), [...faults, ...view.faults()]);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}

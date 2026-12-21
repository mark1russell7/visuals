import { textOf } from "@mark1russell7/optional/read";
import { chartElements, setAttribute as set } from "./dom.ts";
import { createFitChip, type FitChipView, type FitTone } from "./fit-chip.ts";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import { renderTelemetry } from "./telemetry.ts";
import { CHART_WORDS } from "./words.ts";

/** The rows of the fit chips: data of the shape `sequence`. The text of a row is the word of its chip, and its state is its tone. */
export interface ChipsRows {
  readonly items: readonly { readonly title: string; readonly state?: string | undefined }[];
}

/** The props of the fit chips in a page document. Each prop is optional, and `CHIPS_RECORD` has their JSON Schema. */
export interface ChipsProps {
  /** The name of the list for a person who does not see it. */
  readonly label?: string | undefined;
}

/** The input of `mountChips`. The fit chips have no event. */
export type ChipsMountInput = ChartMountInput<ChipsProps, ChipsRows>;

/** Fit chips that a host of components put in its page. */
export type ChipsMount = ChartMount<ChipsRows, ChipsProps>;

/**
 * This function puts fit chips in an element for a host of components: one chip for each row. `CHIPS_RECORD` names this function as the live component.
 * Each chip has its word and a sign with the shape of its tone, so the color is not the only source.
 */
export function mountChips(element: HTMLElement, input: ChipsMountInput): ChipsMount {
  const { theme, logger } = input;
  const { make } = chartElements(element.ownerDocument);
  const record = renderTelemetry("chip", input.telemetry);
  const log = omissionLog("chip", logger, CHART_FAULT_MESSAGE);
  const chart = make("div", "visuals-chart visuals-chips");
  themed(chart, theme);
  let views: FitChipView[] = [];

  function show(rows: ChipsRows | null | undefined, props: ChipsProps | null | undefined): number {
    const { list, faults } = partRows(rows, "items");
    const label = props?.label ?? "The fit of each item";
    for (const view of views) view.dispose();
    views = [];
    const items = make("ul", "visuals-chips-list");
    set(items, "aria-label", label);
    for (const row of list) {
      const item = make("li", "visuals-chips-item");
      items.append(item);
      // The chip tells a tone that is not in the palette, and a row with no word.
      views.push(createFitChip(item, { chip: { word: textOf(row, "title") ?? "", tone: (textOf(row, "state") ?? "unknown") as FitTone }, logger }));
    }
    const message = make("p", "visuals-chips-message");
    message.textContent = CHART_WORDS.empty;
    chart.replaceChildren(list.length === 0 ? message : items);
    void log(label, faults);
    return list.length;
  }

  /** This function records one render of all the chips. */
  const draw = (cause: "create" | "data", rows: ChipsRows | null | undefined, props: ChipsProps | null | undefined): void => {
    record(cause, () => {
      const marks = show(rows, props);
      return { state: marks === 0 ? "empty" : "ready", marks };
    });
  };

  element.append(chart);
  draw("create", input.rows, input.props);
  let on = true;
  return {
    update(rows, props): void {
      if (on) draw("data", rows, props);
    },
    destroy(): void {
      if (!on) return;
      on = false;
      for (const view of views) view.dispose();
      chart.remove();
    },
  };
}

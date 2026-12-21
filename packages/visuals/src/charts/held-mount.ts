import { numberOf, textOf } from "@mark1russell7/optional/read";
import { chartElements, setAttribute as set } from "./dom.ts";
import { heldScale, heldValueText, type HeldBar } from "./held-model.ts";
import { createHeldBar, type HeldBarView } from "./held-view.ts";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import { renderTelemetry } from "./telemetry.ts";
import { CHART_WORDS } from "./words.ts";

/** One held bar as a row of the shape `figures`: its name, and the held amount as the value. */
export interface HeldRow {
  readonly label: string;
  /** The amount that the person holds, in the worst case. */
  readonly value: number;
  /** The amount that the person needs. The default is the prop `need`. */
  readonly need?: number | undefined;
  /** The most that the person holds, in the best case. */
  readonly hi?: number | undefined;
  readonly unit?: string | undefined;
}

/** The rows of the held bars: data of the shape `figures`, with one to six bars. */
export interface HeldRows {
  readonly figures: readonly HeldRow[];
}

/** The props of the held bars in a page document. Each prop is optional, and `HELD_RECORD` has their JSON Schema. */
export interface HeldProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The amount that a person needs, for each row with no `need`. */
  readonly need?: number | undefined;
}

/** The input of `mountHeld`. The held bars have no event. */
export type HeldMountInput = ChartMountInput<HeldProps, HeldRows>;

/** Held bars that a host of components put in its page. */
export type HeldMount = ChartMount<HeldRows, HeldProps>;

/**
 * This function puts held bars in an element for a host of components: one bar for each row. `HELD_RECORD` names this function as the live component.
 * Each bar has its name and a text of its values, so the picture is not the only source. The bars share one track length.
 */
export function mountHeld(element: HTMLElement, input: HeldMountInput): HeldMount {
  const { theme, logger } = input;
  const { make } = chartElements(element.ownerDocument);
  const record = renderTelemetry("held", input.telemetry);
  const log = omissionLog("held", logger, CHART_FAULT_MESSAGE);
  const chart = make("div", "visuals-chart visuals-helds");
  chart.setAttribute("role", "group");
  themed(chart, theme);
  let views: HeldBarView[] = [];

  function show(rows: HeldRows | null | undefined, props: HeldProps | null | undefined): number {
    const { list, faults } = partRows(rows, "figures");
    const label = props?.label ?? "The held amounts against the needs";
    set(chart, "aria-label", label);
    const bars = list.map((row) => {
      const unit = textOf(row, "unit");
      const upTo = numberOf(row, "hi");
      const bar: HeldBar = { held: numberOf(row, "value") ?? Number.NaN, need: numberOf(row, "need") ?? props?.need ?? Number.NaN, ...(upTo === undefined ? {} : { upTo }) };
      const format = (value: number): string => (unit === undefined ? heldValueText(value) : `${heldValueText(value)} ${unit}`);
      return { name: textOf(row, "label") ?? "", bar, format };
    });
    const scale = heldScale(bars.map(({ bar }) => bar));
    for (const view of views) view.dispose();
    views = [];
    chart.replaceChildren();
    for (const { name, bar, format } of bars) {
      const item = make("div", "visuals-helds-item");
      const title = make("p", "visuals-helds-name");
      title.textContent = name;
      item.append(title);
      chart.append(item);
      views.push(createHeldBar(item, { label: name, bar, scale, format, logger }));
    }
    if (bars.length === 0) {
      const message = make("p", "visuals-helds-message");
      message.textContent = CHART_WORDS.empty;
      chart.append(message);
    }
    void log(label, faults);
    return bars.length;
  }

  /** This function records one render of all the bars. */
  const draw = (cause: "create" | "data", rows: HeldRows | null | undefined, props: HeldProps | null | undefined): void => {
    record(cause, () => {
      const marks = show(rows, props);
      return { state: marks === 0 ? "empty" : views.some((view) => view.picture().state === "fault") ? "fault" : "ready", marks };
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

import { textOf, numberOf } from "@mark1russell7/optional/read";
import { chartElements, setAttribute as set } from "./dom.ts";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import { createStepper, type StepperView } from "./stepper-view.ts";
import { renderTelemetry } from "./telemetry.ts";
import { CHART_WORDS } from "./words.ts";

/** One step of the shape `sequence`: its text, and optionally its time or label and its state. */
export interface StepperRow {
  readonly title: string;
  readonly at?: string | number | undefined;
  readonly state?: string | undefined;
}

/** The rows of the stepper: data of the shape `sequence`. The order of the rows is the order of the steps. */
export interface StepperRows {
  readonly items: readonly StepperRow[];
}

/** The props of the stepper in a page document. Each prop is optional, and `STEPPER_RECORD` has their JSON Schema. */
export interface StepperProps {
  /** The name of the player for a person who does not see it. */
  readonly label?: string | undefined;
  /** The time between two steps of a player that plays, in milliseconds. */
  readonly interval?: number | undefined;
  /** With `true`, the player plays from the start. */
  readonly autoplay?: boolean | undefined;
  /** With `true`, a player that plays starts again after the end. */
  readonly loop?: boolean | undefined;
}

/** The payload of the event `step` of a stepper: the place of the step, from 0, and its text. */
export interface StepperPicked {
  readonly index: number;
  readonly title: string;
}

/** The input of `mountStepper`. The event `step` comes after the player goes to a different step. */
export type StepperMountInput = ChartMountInput<StepperProps, StepperRows, (event: "step", payload: StepperPicked) => void>;

/** A stepper that a host of components put in its page. */
export type StepperMount = ChartMount<StepperRows, StepperProps>;

/** This function reads the steps. A row with no text is not a step, and it gives a fault. */
function stepsOf(rows: unknown): { readonly steps: readonly StepperRow[]; readonly faults: readonly ChartOmission[] } {
  const { list, faults } = partRows(rows, "items");
  const steps: StepperRow[] = [];
  const wrong: ChartOmission[] = [...faults];
  list.forEach((row, index) => {
    const title = textOf(row, "title");
    if (title === undefined) wrong.push({ part: `items[${String(index)}].title`, message: `items[${String(index)}] has no text in title` });
    else steps.push({ title, at: textOf(row, "at") ?? numberOf(row, "at"), state: textOf(row, "state") });
  });
  return { steps, faults: wrong };
}

/**
 * This function puts a stepper of a sequence in an element for a host of components. `STEPPER_RECORD` names this function as the live component.
 * The chart is a list of each step, with a player that marks one step after the other. New steps or props make a new player at the first step.
 */
export function mountStepper(element: HTMLElement, input: StepperMountInput): StepperMount {
  const { emit, theme, telemetry, logger } = input;
  const { make } = chartElements(element.ownerDocument);
  const log = omissionLog("stepper", logger, CHART_FAULT_MESSAGE);
  const chart = make("div", "visuals-chart visuals-steps");
  chart.setAttribute("role", "group");
  themed(chart, theme);
  // The player records its own renders. The mount records the render of a sequence with no step.
  const record = renderTelemetry("stepper", telemetry);
  let player: StepperView<number> | undefined;
  let shown: string | undefined;

  function show(cause: "create" | "data", rows: StepperRows | null | undefined, props: StepperProps | null | undefined): void {
    const { steps, faults } = stepsOf(rows);
    const label = props?.label ?? "The steps of the sequence";
    // The same steps and props keep the player, so a page that reads its data again does not take the focus or the place.
    const next = JSON.stringify([steps, faults, label, props?.interval, props?.autoplay, props?.loop]);
    if (next === shown) return;
    shown = next;
    set(chart, "aria-label", label);
    player?.dispose();
    player = undefined;
    const list = make("ol", "visuals-steps-list");
    const items = steps.map((step) => {
      const item = make("li", "visuals-steps-item");
      for (const [name, content] of [["at", step.at], ["title", step.title], ["state", step.state]] as const) {
        if (content === undefined) continue;
        const part = make("span", `visuals-steps-${name}`);
        part.textContent = String(content);
        item.append(part, " ");
      }
      return item;
    });
    for (const item of items) list.append(item);
    if (steps.length === 0) {
      record(cause, () => {
        const message = make("p", "visuals-steps-message");
        message.textContent = CHART_WORDS.empty;
        chart.replaceChildren(message);
        return { state: "empty", marks: 0 };
      });
    } else {
      const host = make("div", "visuals-steps-player");
      chart.replaceChildren(host, list);
      // The first drawing is not a step that a person made, so it gives no event.
      let started = false;
      player = createStepper<number>(host, {
        label,
        start: 0,
        tick: (index) => (index + 1 < steps.length ? index + 1 : undefined),
        draw: (index) => {
          items.forEach((item, at) => {
            if (at === index) item.setAttribute("aria-current", "step");
            else item.removeAttribute("aria-current");
          });
          if (started) emit?.("step", { index, title: steps[index]?.title ?? "" });
        },
        words: { at: (index) => `Step ${String(index + 1)} of ${String(steps.length)}` },
        interval: props?.interval,
        autoplay: props?.autoplay,
        loop: props?.loop,
        logger,
        telemetry,
      });
      started = true;
    }
    void log(label, faults);
  }

  element.append(chart);
  show("create", input.rows, input.props);
  let on = true;
  return {
    update(rows, props): void {
      if (on) show("data", rows, props);
    },
    destroy(): void {
      if (!on) return;
      on = false;
      player?.dispose();
      chart.remove();
    },
  };
}

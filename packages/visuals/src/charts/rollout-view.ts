import { axisText } from "./axis.ts";
import { chartElements, followSize, setAttribute as set, thinTexts } from "./dom.ts";
import { pixel as fmt, type ChartSize } from "./frame.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { checkRollout, rolloutRidges, rolloutRows, type Rollout, type RolloutFault, type RolloutRow } from "./rollout-model.ts";
import { renderTelemetry, type ChartRenderCause, type ChartTelemetry } from "./telemetry.ts";
import { CHART_WORDS } from "./words.ts";

/** The words of a rollout explorer. */
export interface RolloutWords {
  /** The text of a chart with no data. */
  readonly empty: string;
  /** This function gives the text of a chart that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
  /** The name of the control of the cost weight. */
  readonly weight: string;
  readonly policy: string;
  readonly delay: string;
  readonly wait: string;
  readonly cost: string;
  readonly high: string;
  readonly regret: string;
  readonly wins: string;
  /** The mark of the policy with the lowest mean cost. */
  readonly best: string;
  /** The text of the chart when costs go past the end of the axis. */
  readonly clipped: string;
  /** The text of an amount. */
  readonly value: (value: number) => string;
}

/** The English words of a rollout explorer. */
export const ROLLOUT_WORDS: RolloutWords = {
  empty: CHART_WORDS.empty,
  fault: CHART_WORDS.fault,
  weight: "Cost weight of the delay",
  policy: "Policy",
  delay: "Mean delay",
  wait: "Mean wait",
  cost: "Mean cost",
  high: "Cost at p90",
  regret: "Opportunity cost",
  wins: "Best in",
  best: "lowest mean cost",
  clipped: "The last part of each shape holds each larger cost.",
  value: (value) => String(Math.round(value * 10) / 10),
};

/** The largest cost weight of the control, when the page gives none. */
export const ROLLOUT_MAX_WEIGHT = 20;

/** The options of the view of a rollout. */
export interface RolloutOptions {
  /** The name of the chart for a person who does not see it, for example "The cost of each rule for the big job". */
  readonly label: string;
  /** The first data of the chart. */
  readonly rollout: Rollout;
  /** The first cost weight. The default is 1. */
  readonly weight?: number | undefined;
  /** The largest cost weight of the control. The default is `ROLLOUT_MAX_WEIGHT`, or the first weight when it is larger. */
  readonly maxWeight?: number | undefined;
  /** The words of the chart. The default is `ROLLOUT_WORDS`. */
  readonly words?: Partial<RolloutWords> | undefined;
  /** This function starts after a person moves the control of the cost weight. */
  readonly onWeight?: ((weight: number) => void) | undefined;
  /** The logger of the warnings about data with a fault. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the renders of the chart. The entry `./charts/otel` gives them. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a rollout in a page: a control of the cost weight, one ridge for each policy, and a table. */
export interface RolloutView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the rows of the table. */
  rows(): readonly RolloutRow[];
  /** This function gives the faults of the data. */
  faults(): readonly RolloutFault[];
  /** This function gives the cost weight. */
  weight(): number;
  /** This function sets the cost weight from the page. It does not start `onWeight`. */
  setWeight(weight: number): void;
  /** This function sets new data. The cost weight stays. */
  setRollout(rollout: Rollout): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The height of the row of one ridge, and the space for its name and for the texts of the axis, in CSS pixels. */
const ROW = 56;
const NAME = 16;
const AXIS = 20;

/**
 * This function makes the view of a rollout in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each policy is a ridge: the shape of its cost over the sampled futures, with a line at the median. All ridges have one axis.
 * The control changes the weight of the delay, and the chart, the table and the mark of the best policy change with it.
 * The table has each number, so a person who does not see the ridges reads the same facts.
 */
export function createRollout(container: HTMLElement, options: RolloutOptions): RolloutView {
  const { make, shape, text } = chartElements(container.ownerDocument);
  const words: RolloutWords = { ...ROLLOUT_WORDS, ...options.words };
  const log = omissionLog("rollout", options.logger);
  const record = renderTelemetry("rollout", options.telemetry);
  let rollout = options.rollout;
  let weight = options.weight ?? 1;
  const most = options.maxWeight ?? Math.max(ROLLOUT_MAX_WEIGHT, Math.ceil(weight));
  let faults = checkRollout(rollout, weight);
  let rows: readonly RolloutRow[] = [];
  let drawn: ChartSize | undefined;

  const element = make("div", "visuals-chart visuals-rollout");
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", options.label);
  const knob = make("label", "visuals-rollout-knob");
  const knobName = make("span", "visuals-rollout-knob-name");
  knobName.textContent = words.weight;
  const range = make("input", "visuals-rollout-range");
  range.setAttribute("type", "range");
  range.setAttribute("min", "0");
  range.setAttribute("max", String(most));
  range.setAttribute("step", "any");
  const knobValue = make("span", "visuals-rollout-knob-value");
  knob.append(knobName, range, knobValue);
  const note = make("p", "visuals-rollout-note");
  const plot = make("div", "visuals-rollout-plot");
  const svg = shape("svg", "visuals-rollout-picture", { "aria-hidden": "true", focusable: "false" });
  plot.append(svg);
  const scroll = make("div", "visuals-rollout-scroll");
  scroll.setAttribute("tabindex", "0");
  scroll.setAttribute("role", "region");
  scroll.setAttribute("aria-label", options.label);
  const table = make("table", "visuals-rollout-table");
  scroll.append(table);
  element.append(knob, plot, note, scroll);

  function picture(): void {
    const { axis, ridges, clipped } = rolloutRidges(faults.length > 0 ? { policies: [] } : rollout, weight);
    const width = plot.clientWidth;
    const height = ridges.length * ROW + (ridges.length > 0 ? AXIS : 0);
    set(svg, "width", String(width));
    set(svg, "height", String(height));
    const x = (part: number): string => fmt(1 + part * Math.max(0, width - 2));
    const grid: SVGElement[] = [];
    const ticks: SVGTextElement[] = [];
    if (ridges.length > 0) {
      for (const tick of axis.ticks) {
        const part = axis.max > 0 ? tick / axis.max : 0;
        grid.push(shape("line", "visuals-chart-grid", { x1: x(part), x2: x(part), y1: 0, y2: height - AXIS }));
        const anchor = part <= 0 ? "start" : part >= 1 ? "end" : "middle";
        ticks.push(text(axisText(axis, tick), { x: x(part), y: height - 6, "text-anchor": anchor }));
      }
    }
    const marks = ridges.flatMap((ridge, at): SVGElement[] => {
      const row = rows[at];
      const base = (at + 1) * ROW - 2;
      const tall = ROW - NAME - 4;
      const up = (share: number): string => fmt(base - share * tall);
      const points = ridge.heights.map((share, bin) => `L${x((bin + 0.5) / ridge.heights.length)} ${up(share)}`);
      const best = row?.best === true;
      const shapeOf = shape("path", "visuals-rollout-ridge", { d: `M${x(0)} ${up(0)}${points.join("")}L${x(1)} ${up(0)}Z` });
      const median = shape("line", "visuals-rollout-median", { x1: x(ridge.median), x2: x(ridge.median), y1: up(1), y2: up(0) });
      const name = text(best ? `${row.name}: ${words.best}` : (row?.name ?? ""), { x: x(0), y: at * ROW + NAME - 4, "text-anchor": "start" });
      name.setAttribute("class", "visuals-rollout-name");
      for (const mark of [shapeOf, median, name]) {
        mark.setAttribute("data-policy", ridge.id);
        mark.toggleAttribute("data-best", best);
      }
      return [shapeOf, median, name];
    });
    svg.replaceChildren(...grid, ...ticks, ...marks);
    thinTexts(ticks);
    note.textContent = faults.length > 0 ? words.fault(faults[0]?.message ?? "") : rows.length === 0 ? words.empty : clipped ? words.clipped : "";
    drawn = { width, height: plot.clientHeight };
  }

  function tableRows(): void {
    const cell = (tag: "th" | "td", content: string, scope?: string): HTMLElement => {
      const made = make(tag, "visuals-rollout-cell");
      if (scope !== undefined) made.setAttribute("scope", scope);
      made.textContent = content;
      return made;
    };
    const line = (cells: readonly HTMLElement[]): HTMLTableRowElement => {
      const made = make("tr", "visuals-rollout-row");
      made.append(...cells);
      return made;
    };
    const head = make("thead", "visuals-rollout-head");
    head.append(line([words.policy, words.cost, words.high, words.delay, words.wait, words.regret, words.wins].map((name) => cell("th", name, "col"))));
    const body = make("tbody", "visuals-rollout-body");
    body.append(
      ...rows.map((row) => {
        const name = cell("th", row.best ? `${row.name} (${words.best})` : row.name, "row");
        const numbers = [row.cost, row.p90, row.delay, row.wait, row.regret].map((value) => cell("td", words.value(value)));
        const made = line([name, ...numbers, cell("td", `${String(Math.round(row.wins * 100))}%`)]);
        made.setAttribute("data-policy", row.id);
        made.toggleAttribute("data-best", row.best);
        return made;
      }),
    );
    table.replaceChildren(...(rows.length === 0 ? [] : [head, body]));
  }

  function draw(cause: ChartRenderCause): void {
    record(cause, () => {
      faults = checkRollout(rollout, weight);
      rows = faults.length > 0 ? [] : rolloutRows(rollout, weight);
      const state = faults.length > 0 ? "fault" : rows.length === 0 ? "empty" : "ready";
      set(element, "data-state", state);
      knobValue.textContent = words.value(weight);
      if (Number(range.value) !== weight) range.value = String(weight);
      set(range, "aria-valuetext", words.value(weight));
      tableRows();
      picture();
      void log(options.label, faults);
      return { state, marks: rows.length };
    });
  }

  range.addEventListener("input", () => {
    weight = Number(range.value);
    draw("data");
    options.onWeight?.(weight);
  });

  container.append(element);
  draw("create");
  const stop = followSize(
    plot,
    () => drawn,
    () => {
      record("size", () => {
        picture();
        return { state: element.getAttribute("data-state") ?? "ready", marks: rows.length };
      });
    },
  );
  let on = true;

  return {
    element,
    rows: () => rows,
    faults: () => faults,
    weight: () => weight,
    setWeight(next): void {
      weight = next;
      draw("data");
    },
    setRollout(next): void {
      rollout = next;
      draw("data");
    },
    dispose(): void {
      if (!on) return;
      on = false;
      stop();
      element.remove();
    },
  };
}

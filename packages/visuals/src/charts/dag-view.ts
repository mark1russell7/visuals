import { chartElements, setAttribute as set, tabStop } from "./dom.ts";
import { tightAxis } from "./axis.ts";
import { dagSpread, type DagBand } from "./dag-runs.ts";
import { DAG_KNEE_GAIN, checkDag, criticalPath, criticalShare, dagKnee, type Dag, type DagFault, type DagFinish, type DagTask } from "./dag-model.ts";
import { choiceKey } from "./lenses-model.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { renderTelemetry, type ChartRenderCause, type ChartTelemetry } from "./telemetry.ts";
import { CHART_WORDS } from "./words.ts";

/** The words of the view of a task graph. */
export interface DagWords {
  /** The text of a view with no data. */
  readonly empty: string;
  /** This function gives the text of a view that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
  /** The head of the list of the finish times. */
  readonly finish: string;
  /** This function gives the text of a count of workers. */
  readonly workers: (workers: number) => string;
  /** The text of a time of the finish. */
  readonly time: (value: number) => string;
  /** This function gives the text of the quantiles of one count of workers, from the texts of its three times. */
  readonly spread: (p10: string, p50: string, p90: string) => string;
  /** This function gives the sentence of the count after which more workers save little. */
  readonly knee: (workers: number) => string;
  /** The head of the list of the tasks. */
  readonly critical: string;
  /** This function gives the sentence of the critical path, from the names of its tasks. */
  readonly path: (names: readonly string[]) => string;
  /** This function gives the text of the share of a task. */
  readonly share: (share: number) => string;
  /** This function gives the head of the spread of the finish, from the text of the count of workers and the count of the runs. */
  readonly spreadHead: (workers: string, runs: number) => string;
  /** This function gives the text of the three quantiles of the spread, from the texts of its three times. */
  readonly quantiles: (p10: string, p50: string, p90: string) => string;
  /** This function gives the name of a band of the spread. */
  readonly band: (band: DagBand) => string;
  /** The heads of the columns of the table of the bands: the band, its start, its end and its count of runs. */
  readonly bandColumns: readonly [string, string, string, string];
}

/** The English words of the view of a task graph. */
export const DAG_WORDS: DagWords = {
  empty: CHART_WORDS.empty,
  fault: CHART_WORDS.fault,
  finish: "Finish time for each count of workers",
  workers: (workers) => (workers === 1 ? "1 worker" : `${String(workers)} workers`),
  time: (value) => String(Math.round(value * 10) / 10),
  spread: (p10, p50, p90) => `${p50} (p10 ${p10}, p90 ${p90})`,
  knee: (workers) => `Above ${workers === 1 ? "1 worker" : `${String(workers)} workers`}, one more step saves less than ${String(DAG_KNEE_GAIN * 100)}% of the median.`,
  critical: "Share of the runs with each task on the critical path",
  path: (names) => `Critical path: ${names.join(" → ")}`,
  share: (share) => `${String(Math.round(share * 100))}%`,
  spreadHead: (workers, runs) => `Spread of the finish with ${workers}, ${String(runs)} runs`,
  quantiles: (p10, p50, p90) => `p10 ${p10} · p50 ${p50} · p90 ${p90}`,
  band: (band) => (band === "half" ? "Up to the median" : band === "most" ? "Median to p90" : "Above p90"),
  bandColumns: ["Band", "From", "To", "Runs"],
};

/** The options of the view of a task graph. */
export interface DagOptions {
  /** The name of the view for a person who does not see it, for example "The finish of the release work". */
  readonly label: string;
  /** The first data of the view. */
  readonly dag: Dag;
  /** The first count of workers of the view. The default is the first count of the data. */
  readonly workers?: number | undefined;
  /** The words of the view. The default is `DAG_WORDS`. */
  readonly words?: Partial<DagWords> | undefined;
  /** This function starts after a person chooses a different count of workers. */
  readonly onWorkers?: ((workers: number) => void) | undefined;
  /** This function starts after a person chooses a task, with its id. A page can then show the task, for example in a picture of the graph. */
  readonly onTask?: ((id: string) => void) | undefined;
  /** The logger of the warnings about data with a fault. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the renders of the view. The entry `./charts/otel` gives them. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a task graph in a page: the finish times by count of workers, and the critical path. */
export interface DagView {
  /** The element of the view. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the chosen count of workers. */
  workers(): number | undefined;
  /** This function chooses a count of workers from the page. It does not start `onWorkers`. A count with no result has no effect. */
  setWorkers(workers: number): void;
  /** This function gives the ids of the tasks of the critical path, from the first to the last. */
  path(): readonly string[];
  /** This function gives the faults of the data. */
  faults(): readonly DagFault[];
  /** This function sets new data. The count of workers stays when the data has it. */
  setDag(dag: Dag): void;
  /** This function removes the view from the page. */
  dispose(): void;
}

/** This function gives the text of a part of a whole as a percent. */
const percent = (part: number): string => `${String(Math.round(Math.min(Math.max(part, 0), 1) * 10_000) / 100)}%`;

/**
 * This function makes the view of a task graph in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The first list has one row for each count of workers. A row has a bar from p10 to p90 with a tick at the median. It also has the times as text.
 *
 * The rows are radio buttons. The chosen count gives the shares of the second list and the critical path.
 * A chosen result can have the finish of each run in `ends`. Then the view also draws the spread of the finish: bins in three bands, and a table of the bands.
 * The view draws no picture of the graph. A page shows one with the entry `./graph`.
 */
export function createDag(container: HTMLElement, options: DagOptions): DagView {
  const { make, shape, text } = chartElements(container.ownerDocument);
  const words: DagWords = { ...DAG_WORDS, ...options.words };
  const log = omissionLog("dag", options.logger);
  const record = renderTelemetry("dag", options.telemetry);
  let dag = options.dag;
  let workers = options.workers;
  let faults = checkDag(dag);
  let path: readonly string[] = [];
  let buttons: readonly HTMLButtonElement[] = [];

  const element = make("div", "visuals-chart visuals-dag");
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", options.label);
  const note = make("p", "visuals-dag-note");
  const finishHead = make("p", "visuals-dag-head");
  const rows = make("div", "visuals-dag-finish");
  rows.setAttribute("role", "radiogroup");
  rows.setAttribute("aria-label", words.finish);
  const knee = make("p", "visuals-dag-knee");
  const criticalHead = make("p", "visuals-dag-head");
  const chain = make("p", "visuals-dag-path");
  chain.setAttribute("aria-live", "polite");
  const tasks = make("ul", "visuals-dag-tasks");
  const spreadHead = make("p", "visuals-dag-head");
  const spreadPicture = shape("svg", "visuals-dag-spread", { role: "img", focusable: "false" });
  const quantiles = make("p", "visuals-dag-quantiles");
  const bands = make("table", "visuals-dag-bands");
  element.append(note, finishHead, rows, knee, spreadHead, spreadPicture, quantiles, bands, criticalHead, chain, tasks);

  const chosen = (): DagFinish | undefined => (faults.length > 0 ? undefined : (dag.finish.find((result) => result.workers === workers) ?? dag.finish[0]));
  const span = (name: string, content: string): HTMLSpanElement => {
    const made = make("span", name);
    made.textContent = content;
    return made;
  };
  const bar = (name: string): SVGSVGElement => shape("svg", name, { "aria-hidden": "true", focusable: "false" });

  /** This function makes one row of the tasks: its name, the bar of its share and the share. */
  function taskRow(task: DagTask, share: number): HTMLLIElement {
    const item = make("li", "visuals-dag-task");
    item.setAttribute("data-task", task.id);
    item.toggleAttribute("data-path", path.includes(task.id));
    const name = make("button", "visuals-dag-task-name");
    name.setAttribute("type", "button");
    name.textContent = task.name;
    name.addEventListener("click", () => {
      options.onTask?.(task.id);
    });
    const picture = bar("visuals-dag-share-picture");
    picture.append(shape("rect", "visuals-dag-track", { x: 0, y: 0, width: "100%", height: "100%" }), shape("rect", "visuals-dag-share", { x: 0, y: 0, width: percent(share), height: "100%" }));
    item.append(name, picture, span("visuals-dag-value", words.share(share)));
    return item;
  }

  /** This function makes one row of the table of the bands, with a head cell or data cells. */
  function bandRow(cell: "th" | "td", texts: readonly string[], band?: DagBand): HTMLTableRowElement {
    const row = make("tr", "visuals-dag-band");
    if (band !== undefined) row.setAttribute("data-band", band);
    row.append(...texts.map((text) => {
      const made = make(cell, "visuals-dag-band-cell");
      made.textContent = text;
      return made;
    }));
    return row;
  }

  /** This function draws the spread of the finish of the chosen count: the bins, the quantiles and the table of the bands. */
  function drawSpread(now: DagFinish | undefined): number {
    const spread = now?.ends === undefined ? undefined : dagSpread(now.ends);
    set(spreadPicture, "data-state", spread === undefined ? "empty" : "ready");
    if (now === undefined || spread === undefined) {
      spreadHead.textContent = "";
      quantiles.textContent = "";
      spreadPicture.replaceChildren();
      bands.replaceChildren();
      return 0;
    }
    const low = spread.bins[0]?.from ?? 0;
    const length = (spread.bins.at(-1)?.to ?? low) - low;
    const at = (value: number): number => (length > 0 ? (value - low) / length : 0.5);
    const tallest = Math.max(1, ...spread.bins.map((bin) => bin.count));
    const [p10, p50, p90] = [spread.p10, spread.p50, spread.p90].map(words.time) as [string, string, string];
    spreadHead.textContent = words.spreadHead(words.workers(now.workers), spread.runs);
    quantiles.textContent = words.quantiles(p10, p50, p90);
    spreadPicture.setAttribute("aria-label", quantiles.textContent);
    const width = 1 / spread.bins.length;
    const marks: SVGElement[] = spread.bins.map((bin, index) => {
      const part = bin.count / tallest;
      const made = shape("rect", "visuals-dag-bin", { x: percent(length > 0 ? index * width : 0), y: percent(0.82 * (1 - part)), width: percent(length > 0 ? width : 1), height: percent(0.82 * part) });
      made.setAttribute("data-band", bin.band);
      return made;
    });
    for (const tick of length > 0 ? tightAxis(low, low + length).ticks : [low]) {
      const place = at(tick);
      marks.push(text(words.time(tick), { x: percent(place), y: "98%", "text-anchor": place < 0.05 ? "start" : place > 0.95 ? "end" : "middle" }));
    }
    spreadPicture.replaceChildren(...marks);
    bands.replaceChildren(bandRow("th", words.bandColumns), ...spread.bands.map((band) => bandRow("td", [words.band(band.band), words.time(band.from), words.time(band.to), String(band.count)], band.band)));
    return spread.bins.length;
  }

  /** This function marks the chosen count and draws the shares and the path of that count. */
  function show(focus: boolean): number {
    const now = chosen();
    buttons.forEach((button, at) => {
      const on = dag.finish[at] === now;
      set(button, "aria-checked", String(on));
      if (on) tabStop(buttons, button, focus);
    });
    const shares = now?.critical ?? {};
    path = now === undefined ? [] : criticalPath(dag.tasks, shares);
    const names = path.map((id) => dag.tasks.find((task) => task.id === id)?.name ?? id);
    chain.textContent = names.length === 0 ? "" : words.path(names);
    const ranked = now === undefined ? [] : [...dag.tasks].sort((a, b) => criticalShare(shares, b.id) - criticalShare(shares, a.id));
    tasks.replaceChildren(...ranked.map((task) => taskRow(task, criticalShare(shares, task.id))));
    return drawSpread(now);
  }

  function pick(at: number, focus: boolean): void {
    const next = dag.finish[at];
    if (next === undefined) return;
    const before = chosen()?.workers;
    workers = next.workers;
    show(focus);
    if (next.workers !== before) options.onWorkers?.(next.workers);
  }

  function draw(cause: ChartRenderCause): void {
    record(cause, () => {
      faults = checkDag(dag);
      const results = faults.length > 0 ? [] : dag.finish;
      const state = faults.length > 0 ? "fault" : results.length === 0 ? "empty" : "ready";
      set(element, "data-state", state);
      note.textContent = faults.length > 0 ? words.fault(faults[0]?.message ?? "") : results.length === 0 ? words.empty : "";
      finishHead.textContent = state === "ready" ? words.finish : "";
      criticalHead.textContent = state === "ready" ? words.critical : "";
      const longest = Math.max(0, ...results.map((result) => result.p90));
      const part = (value: number): number => (longest > 0 ? value / longest : 0);
      buttons = results.map((result, at) => {
        const button = make("button", "visuals-dag-row");
        button.setAttribute("type", "button");
        button.setAttribute("role", "radio");
        button.setAttribute("data-workers", String(result.workers));
        const picture = bar("visuals-dag-range-picture");
        const median = shape("line", "visuals-dag-median", { x1: percent(part(result.p50)), x2: percent(part(result.p50)), y1: 0, y2: "100%" });
        picture.append(shape("rect", "visuals-dag-track", { x: 0, y: "35%", width: "100%", height: "30%" }), shape("rect", "visuals-dag-range", { x: percent(part(result.p10)), y: "15%", width: percent(part(result.p90 - result.p10)), height: "70%" }), median);
        const value = words.spread(words.time(result.p10), words.time(result.p50), words.time(result.p90));
        button.append(span("visuals-dag-workers", words.workers(result.workers)), picture, span("visuals-dag-value", value));
        button.addEventListener("click", () => {
          pick(at, false);
        });
        button.addEventListener("keydown", (event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const next = choiceKey(event.key, at, results.length);
          if (next === undefined) return;
          event.preventDefault();
          pick(next, true);
        });
        return button;
      });
      rows.replaceChildren(...buttons);
      const after = dagKnee(results);
      knee.textContent = after === undefined ? "" : words.knee(after);
      workers = chosen()?.workers ?? workers;
      const bins = show(false);
      void log(options.label, faults);
      return { state, marks: state === "ready" ? dag.tasks.length + bins : 0 };
    });
  }

  container.append(element);
  draw("create");
  let on = true;

  return {
    element,
    workers: () => chosen()?.workers,
    setWorkers(next): void {
      if (!dag.finish.some((result) => result.workers === next)) return;
      workers = next;
      show(false);
    },
    path: () => path,
    faults: () => faults,
    setDag(next): void {
      dag = next;
      draw("data");
    },
    dispose(): void {
      if (!on) return;
      on = false;
      element.remove();
    },
  };
}

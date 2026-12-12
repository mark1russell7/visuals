import { h } from "@mark1russell7/site-pages/chrome";
import { createQueue, queueTable, type Queue } from "@mark1russell7/visuals/charts/queue";
import { QUEUE_CLOCK, QUEUE_SAMPLES, laterText, queueAt, type QueueSample } from "./queue-sample.ts";

/** The elements of the page that the queue demo uses. */
export interface QueueElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The slider of the time. A move adds minutes to the wait of each job. */
  readonly later: HTMLInputElement;
  /** The text of the time, next to its slider. */
  readonly laterText: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the jobs. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** This function makes the table of a queue: one row for each job. The first cell of a row is its head. */
function tableOf(sample: QueueSample, queue: Queue): { readonly table: HTMLTableElement; readonly rows: readonly HTMLTableRowElement[] } {
  const { head, rows } = queueTable(queue, sample.format);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  return { table, rows: lines };
}

/**
 * This function starts the queue demo: a chart of the jobs that wait, and a button for each sample.
 * The demo also has a slider of the time and the table of the jobs.
 * A button gives new data to the same chart. The slider adds minutes to each wait, so the aging bars fill and a job goes up a level.
 * The row of the table under the pointer sets the job of the chart.
 */
export function startQueue(elements: QueueElements): void {
  const first = QUEUE_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  let later = QUEUE_CLOCK.from;
  let queue = queueAt(first, later);
  let rows: readonly HTMLTableRowElement[] = [];
  /** This function marks the row of the chosen job. */
  const mark = (index: number | undefined): void => {
    rows.forEach((row, at) => row.classList.toggle("is-step", at === index));
  };
  const chart = createQueue(elements.picture, { label: first.title, queue, format: first.format, onItem: mark });

  elements.later.min = String(QUEUE_CLOCK.from);
  elements.later.max = String(QUEUE_CLOCK.to);
  elements.later.step = String(QUEUE_CLOCK.step);
  elements.later.value = String(later);

  const buttons = QUEUE_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the sample at the time of the slider: its title, its text and its table. `fresh` is false for the data that the chart has from its start. */
  const show = (fresh: boolean): void => {
    if (fresh) {
      queue = queueAt(sample, later);
      chart.setQueue(queue, { label: sample.title, format: sample.format });
    }
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    elements.laterText.textContent = laterText(later);
    elements.later.setAttribute("aria-valuetext", laterText(later));
    const made = tableOf(sample, queue);
    rows = made.rows;
    elements.table.replaceChildren(made.table);
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
    mark(chart.item());
  };
  show(false);

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = QUEUE_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    elements.table.scrollLeft = 0;
    show(true);
  });

  elements.later.addEventListener("input", () => {
    later = Number(elements.later.value);
    show(true);
  });

  // The row under the pointer is the job of the chart. The function `setItem` does not start `onItem`, so the demo marks the row.
  const choose = (index: number | undefined): void => {
    chart.setItem(index);
    mark(chart.item());
  };
  elements.table.addEventListener("pointerover", (event) => {
    const row = (event.target as Element | null)?.closest("tr");
    const index = row instanceof HTMLTableRowElement ? rows.indexOf(row) : -1;
    if (index >= 0) choose(index);
  });
  elements.table.addEventListener("pointerleave", (event) => {
    // A touch has no pointer that stays, so its job stays.
    if (event.pointerType === "mouse") choose(undefined);
  });
}

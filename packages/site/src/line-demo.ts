import { h } from "@mark1russell7/site-pages/chrome";
import { createLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { LINE_SAMPLES, type LineSample } from "./line-sample.ts";

/** The elements of the page that the demo of the line chart uses. */
export interface LineElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample and its time. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the values. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** The table of a sample in the page, with the time of each row. */
interface SampleTable {
  readonly table: HTMLTableElement;
  readonly rows: readonly HTMLTableRowElement[];
  readonly times: readonly number[];
}

/** This function makes the table of a sample: one row for each time. The first cell of a row is its head. */
function tableOf(sample: LineSample): SampleTable {
  const set = lineSet(sample.data, sample);
  const { head, rows } = lineTable(set, sample.format);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  return { table, rows: lines, times: set.times };
}

/**
 * This function starts the demo of the line chart: a chart of a sample, a button for each sample and the table of the values.
 * A button gives new data to the same chart. The row of the table under the pointer sets the time of the chart.
 */
export function startLine(elements: LineElements): void {
  const first = LINE_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  let made = tableOf(first);
  /** This function marks the row of the chosen time. */
  const mark = (time: number | undefined): void => {
    made.rows.forEach((row, at) => row.classList.toggle("is-step", made.times[at] === time));
  };
  const chart = createLine(elements.picture, { label: first.title, data: first.data, difference: first.difference, format: first.format, onTime: mark });

  const buttons = LINE_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the title, the text and the table of the sample. */
  const show = (): void => {
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    elements.table.replaceChildren(made.table);
    elements.table.scrollLeft = 0;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
    mark(chart.time());
  };
  show();

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = LINE_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    made = tableOf(next);
    chart.setData(next.data, { label: next.title, difference: next.difference, format: next.format });
    show();
  });

  // The row under the pointer is the time of the chart. The function `setTime` does not start `onTime`, so the demo marks the row.
  const choose = (time: number | undefined): void => {
    chart.setTime(time);
    mark(chart.time());
  };
  elements.table.addEventListener("pointerover", (event) => {
    const row = (event.target as Element | null)?.closest("tr");
    const index = row instanceof HTMLTableRowElement ? made.rows.indexOf(row) : -1;
    if (index >= 0) choose(made.times[index]);
  });
  elements.table.addEventListener("pointerleave", (event) => {
    // A touch has no pointer that stays, so its time stays.
    if (event.pointerType === "mouse") choose(undefined);
  });
}

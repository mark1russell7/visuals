import { h } from "@mark1russell7/site-pages/chrome";
import { barsTable, createBars, type BarsPick } from "@mark1russell7/visuals/charts/bars";
import { BARS_SAMPLES, type BarsSample } from "./bars-sample.ts";

/** The elements of the page that the demo of the bar chart uses. */
export interface BarsElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the values. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** The table of a sample in the page, with the bar of each row. */
interface SampleTable {
  readonly table: HTMLTableElement;
  readonly rows: readonly HTMLTableRowElement[];
  /** The first bar of the name of each row. */
  readonly bars: readonly BarsPick[];
}

/** This function makes the table of a sample: one row for each name, also for the names of the last bar. The first cell of a row is its head. */
function tableOf(sample: BarsSample): SampleTable {
  const { head, rows } = barsTable(sample.data, sample.format);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  const bars = rows.map(([name = ""]) => ({ names: [name], series: sample.data.items.find((item) => item.name === name)?.series ?? null }));
  return { table, rows: lines, bars };
}

/**
 * This function starts the demo of the bar chart: a chart of a sample, a button for each sample and the table of the values.
 * A button gives new data to the same chart. The row of the table under the pointer sets the bar of the chart.
 */
export function startBars(elements: BarsElements): void {
  const first = BARS_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  let made = tableOf(first);
  /** This function marks the row of each name of the chosen bar. */
  const mark = (bar: BarsPick | undefined): void => {
    made.rows.forEach((row, at) => row.classList.toggle("is-step", bar?.names.includes(made.bars[at]?.names[0] ?? "") === true));
  };
  const chart = createBars(elements.picture, { ...first, label: first.title, onBar: mark });

  const buttons = BARS_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the title, the text and the table of the sample. */
  const show = (): void => {
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    elements.table.replaceChildren(made.table);
    elements.table.scrollLeft = 0;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
    mark(chart.bar());
  };
  show();

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = BARS_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    made = tableOf(next);
    const { data, stacked, limit, sort, whole, format } = next;
    chart.setData(data, { label: next.title, stacked, limit, sort, whole, format });
    show();
  });

  // The row under the pointer is the bar of the chart. The function `setBar` does not start `onBar`, so the demo marks the row.
  const choose = (bar: BarsPick | undefined): void => {
    chart.setBar(bar);
    mark(chart.bar());
  };
  elements.table.addEventListener("pointerover", (event) => {
    const row = (event.target as Element | null)?.closest("tr");
    const index = row instanceof HTMLTableRowElement ? made.rows.indexOf(row) : -1;
    if (index >= 0) choose(made.bars[index]);
  });
  elements.table.addEventListener("pointerleave", (event) => {
    // A touch has no pointer that stays, so its bar stays.
    if (event.pointerType === "mouse") choose(undefined);
  });
}
